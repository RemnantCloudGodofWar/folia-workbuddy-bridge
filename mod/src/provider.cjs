'use strict';

// src/provider.cjs
// Adapts the MIT-licensed Magpie WorkBuddy provider to a small standalone service. The vendor
// module owns WorkBuddy's sign-in, request headers, renewal and protocol-specific rewrites.

const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { collectOpenAIChatResponse, asText } = require('./sse.cjs');

const SITE_DEFS = Object.freeze({
    workbuddy: Object.freeze({
        id: 'workbuddy',
        name: 'WorkBuddy 中国版',
        endpoint: 'https://copilot.tencent.com',
        defaultModel: 'deepseek-v4.1-flash',
        apiKeyUrl: 'https://www.workbuddy.cn/profile/keys',
    }),
    'workbuddy-ai': Object.freeze({
        id: 'workbuddy-ai',
        name: 'WorkBuddy 国际版',
        endpoint: 'https://www.workbuddy.ai',
        defaultModel: 'default-model',
        apiKeyUrl: 'https://www.workbuddy.ai/profile/keys',
    }),
});

const AUTH_MODES = new Set(['account', 'apiKey']);
const REASONING_EFFORTS = new Set(['off', 'auto', 'none', 'minimal', 'low', 'medium', 'high', 'max']);
const SECRET_NAMES = Object.freeze({
    session: Object.freeze({ workbuddy: 'sessionCn', 'workbuddy-ai': 'sessionAi' }),
});
const LEGACY_API_KEY_SECRETS = Object.freeze({
    workbuddy: 'apiKeyCn',
    'workbuddy-ai': 'apiKeyAi',
});

class ProviderError extends Error {
    constructor(message, { code = 'gateway_error', status = 400, type = 'invalid_request_error' } = {}) {
        super(message);
        this.name = 'ProviderError';
        this.code = code;
        this.status = status;
        this.type = type;
    }
}

const normalizeModel = (value, siteId) => {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (!trimmed) return SITE_DEFS[siteId].defaultModel;
    if (trimmed.length > 200 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
        throw new ProviderError('模型 ID 无效', { code: 'invalid_model' });
    }
    return trimmed;
};

const normalizeToken = (value, fallback = '') => (
    typeof value === 'string' && value.length >= 24
        ? value
        : fallback || crypto.randomBytes(24).toString('base64url')
);

// 思考强度：off=不做推理（等同直连 API，最快）；auto=沿用 WorkBuddy 客户端默认（会思考）；
// 其它值作为显式 reasoning_effort 透传。
const normalizeReasoning = (value) => (
    typeof value === 'string' && REASONING_EFFORTS.has(value) ? value : 'off'
);

const normalizeConfig = (raw, fallbackToken = '') => {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const site = Object.hasOwn(SITE_DEFS, source.site) ? source.site : 'workbuddy';
    const authMode = AUTH_MODES.has(source.authMode) ? source.authMode : 'account';
    const portNumber = Number(source.port);
    const port = Number.isInteger(portNumber) && portNumber >= 1024 && portNumber <= 65535
        ? portNumber
        : 17891;
    return {
        site,
        authMode,
        reasoningEffort: normalizeReasoning(source.reasoningEffort),
        port,
        token: normalizeToken(source.token, fallbackToken),
    };
};

const cleanOAuthSession = (input) => {
    const source = input && typeof input === 'object' ? input : {};
    const session = { type: 'oauth' };
    for (const key of [
        'access',
        'refresh',
        'domain',
        'tokenType',
        'uid',
        'enterpriseId',
        'accountId',
        'name',
        'source',
    ]) {
        if (typeof source[key] === 'string' && source[key]) session[key] = source[key];
    }
    for (const key of ['expires', 'refreshExpiresAt']) {
        const value = Number(source[key]);
        if (Number.isFinite(value) && value > 0) session[key] = value;
    }
    if (source.source === 'desktop') {
        session.access = '';
        session.refresh = '';
    }
    return session;
};

const errorResponse = (status, message, code, type) => new Response(JSON.stringify({
    error: { message, type, code },
}), {
    status,
    statusText: status === 401 ? 'Unauthorized' : status === 502 ? 'Bad Gateway' : 'Bad Request',
    headers: { 'content-type': 'application/json; charset=utf-8' },
});

// ---------------------------------------------------------------------------
// 响应正文计时：把「首个数据块」与「首个内容 token」的时间点记进 lastChatTiming，
// 用来区分「模型思考/排队太久」还是「输出速率慢/输出太长」。
// 只读不改流本身：每个 chunk 原样 enqueue 给下游，流式与非流式（response.text()）两条
// 路径都会经过这里，因此一处即可覆盖。
// ---------------------------------------------------------------------------

const SSE_SCAN_KEEP = 64 * 1024;

/** 判断一个完整 SSE 事件块里是否已经出现真正的回答内容（不计推理 token）。 */
const sseBlockHasContent = (block) => {
    for (const line of block.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let chunk;
        try {
            chunk = JSON.parse(payload);
        } catch {
            continue;
        }
        const choice = Array.isArray(chunk?.choices) ? chunk.choices[0] : null;
        const delta = choice?.delta || choice?.message;
        if (!delta || typeof delta !== 'object') continue;
        const content = delta.content;
        if (typeof content === 'string' && content.length > 0) return true;
        if (Array.isArray(content) && content.some((part) => part && typeof part.text === 'string' && part.text.length > 0)) {
            return true;
        }
    }
    return false;
};

const wrapResponseBodyForTiming = (response, timing, startedAt) => {
    if (!response || !response.body || typeof response.body.getReader !== 'function') return response;
    const contentType = response.headers?.get?.('content-type') || '';
    const isSse = /text\/event-stream/i.test(contentType);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    let sawChunk = false;
    let sawContent = false;
    const body = new ReadableStream({
        async pull(controller) {
            let step;
            try {
                step = await reader.read();
            } catch (error) {
                controller.error(error);
                return;
            }
            if (step.done) {
                if (!(timing.upstreamBodyMs > 0)) {
                    timing.upstreamBodyMs = Math.max(0, (Date.now() - startedAt) - timing.upstreamHeadersMs);
                }
                if (!(timing.gatewayMs > 0)) {
                    timing.gatewayMs = Date.now() - startedAt;
                }
                controller.close();
                return;
            }
            if (!sawChunk) {
                sawChunk = true;
                timing.firstChunkMs = Date.now() - startedAt;
            }
            if (!sawContent && isSse) {
                pending += decoder.decode(step.value, { stream: true });
                const blocks = pending.replace(/\r\n?/g, '\n').split('\n\n');
                pending = blocks.pop() || '';
                for (const block of blocks) {
                    if (sseBlockHasContent(block)) {
                        sawContent = true;
                        timing.firstTokenMs = Date.now() - startedAt;
                        break;
                    }
                }
                if (sawContent) pending = '';
                else if (pending.length > SSE_SCAN_KEEP) pending = pending.slice(-8192);
            }
            controller.enqueue(step.value);
        },
        cancel(reason) {
            return reader.cancel(reason);
        },
    });
    return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
    });
};

class WorkBuddyProvider {
    constructor({ api, readConfig, vendorFile, fetchImpl, onLoginState = () => {} }) {
        this.api = api;
        this.readConfig = readConfig;
        this.vendorFile = vendorFile;
        this.fetchImpl = fetchImpl || ((input, init) => globalThis.fetch(input, init));
        this.runWithFetch = (_fetchImpl, fn) => fn();
        this.onLoginState = onLoginState;
        this.hooks = new Map();
        this.lockChains = new Map();
        this.logins = new Map();
        this.latestLoginId = null;
        this.apiKeys = new Map();
    }

    async init() {
        const vendor = await import(pathToFileURL(this.vendorFile).href);
        for (const siteId of Object.keys(SITE_DEFS)) {
            const legacyName = LEGACY_API_KEY_SECRETS[siteId];
            const legacyKey = (await this.readSecret(legacyName)).trim();
            if (!legacyKey) continue;
            this.apiKeys.set(siteId, legacyKey);
            await this.writeSecret(legacyName, '');
        }
        for (const siteId of Object.keys(SITE_DEFS)) {
            const plugin = siteId === 'workbuddy'
                ? vendor.WorkBuddyAuthPlugin
                : vendor.WorkBuddyAIAuthPlugin;
            if (typeof plugin !== 'function') {
                throw new Error(`WorkBuddy 插件未导出 ${siteId} 工厂`);
            }
            this.hooks.set(siteId, await plugin({
                client: this.createFakeClient(siteId),
                magpie: { option: () => undefined },
            }));
        }
        if (typeof vendor.withWorkBuddyFetch === 'function') {
            this.runWithFetch = vendor.withWorkBuddyFetch;
        }
    }

    createFakeClient(siteId) {
        return {
            auth: {
                lock: async (_input, fn) => {
                    let value;
                    const previous = this.lockChains.get(siteId) || Promise.resolve();
                    const run = previous.then(async () => {
                        value = await fn(await this.readOAuth(siteId));
                    });
                    this.lockChains.set(siteId, run.catch(() => undefined));
                    await run;
                    return value;
                },
                set: async ({ body }) => {
                    await this.writeOAuth(siteId, body);
                },
            },
            app: {
                log: async ({ body }) => {
                    const level = body?.level === 'error' ? 'error' : body?.level === 'warn' ? 'warn' : 'info';
                    this.api.log[level](String(body?.message || 'WorkBuddy 插件日志'));
                },
            },
        };
    }

    async readSecret(name) {
        try {
            const value = await this.api.secrets.get(name);
            return typeof value === 'string' ? value : '';
        } catch {
            return '';
        }
    }

    async writeSecret(name, value) {
        await this.api.secrets.set(name, value || null);
    }

    async readOAuth(siteId) {
        const text = await this.readSecret(SECRET_NAMES.session[siteId]);
        if (!text) return null;
        try {
            const value = JSON.parse(text);
            return value && typeof value === 'object' ? cleanOAuthSession(value) : null;
        } catch {
            return null;
        }
    }

    async writeOAuth(siteId, value) {
        const session = cleanOAuthSession(value);
        const text = JSON.stringify(session);
        if (Buffer.byteLength(text, 'utf8') > 8192) {
            throw new Error('WorkBuddy 登录凭据超过 Folium 单个密钥 8 KiB 上限');
        }
        await this.writeSecret(SECRET_NAMES.session[siteId], text);
    }

    async getAuth(siteId) {
        const config = await this.readConfig();
        if (config.authMode === 'apiKey') {
            const key = String(this.apiKeys.get(siteId) || '').trim();
            return key ? { type: 'api', key } : null;
        }
        const session = await this.readOAuth(siteId);
        return session && (session.access || session.source === 'desktop')
            ? { ...session, type: 'oauth' }
            : null;
    }

    async saveApiKey(siteId, key) {
        const value = typeof key === 'string' ? key.trim() : '';
        if (value.length > 4096) {
            throw new ProviderError('WorkBuddy API Key 过长', { code: 'api_key_too_long' });
        }
        if (value) this.apiKeys.set(siteId, value);
        else this.apiKeys.delete(siteId);
    }

    async clearOAuth(siteId) {
        for (const [loginId, pending] of this.logins) {
            if (pending.record.siteId !== siteId) continue;
            pending.controller.abort();
            this.logins.delete(loginId);
            if (this.latestLoginId === loginId) this.latestLoginId = null;
        }
        await this.writeSecret(SECRET_NAMES.session[siteId], '');
    }

    async accountStatus(siteId) {
        const config = await this.readConfig();
        if (config.authMode === 'apiKey') {
            const key = String(this.apiKeys.get(siteId) || '').trim();
            return {
                mode: 'apiKey',
                configured: Boolean(key),
                label: key ? 'WorkBuddy API Key（仅本次运行）' : '',
            };
        }
        const session = await this.readOAuth(siteId);
        return {
            mode: 'account',
            configured: Boolean(session?.access || session?.source === 'desktop'),
            label: session?.accountId || session?.name || session?.uid || '',
            expiresAt: session?.expires || 0,
            enterprise: Boolean(session?.enterpriseId),
        };
    }

    async listModelsDetailed(siteId) {
        const hooks = this.hooks.get(siteId);
        let models = {};
        let fetched = false;
        let failure = '';
        const baseFetch = this.fetchImpl;
        const observesRemote = typeof baseFetch === 'function';
        let configRequests = 0;
        let configSuccesses = 0;
        let configFailure = '';
        const trackedFetch = observesRemote
            ? async (...args) => {
                const url = typeof args[0] === 'string'
                    ? args[0]
                    : args[0] instanceof URL
                        ? args[0].href
                        : args[0]?.url || '';
                const isConfig = /\/v3\/config(?:[?#]|$)/.test(url);
                if (isConfig) configRequests += 1;
                try {
                    const response = await baseFetch(...args);
                    if (isConfig) {
                        if (!response?.ok) {
                            configFailure = `WorkBuddy 模型配置：HTTP ${response?.status || 'unknown'}`;
                        } else if (typeof response.clone !== 'function') {
                            configSuccesses += 1;
                        } else {
                            try {
                                const payload = await response.clone().json();
                                if (payload?.code) {
                                    configFailure = `WorkBuddy 模型配置：${payload.msg || payload.code}`;
                                } else if (!Array.isArray(payload?.data?.models) || payload.data.models.length === 0) {
                                    configFailure = 'WorkBuddy 模型配置未返回模型';
                                } else {
                                    configSuccesses += 1;
                                }
                            } catch {
                                configFailure = 'WorkBuddy 模型配置返回了无效数据';
                            }
                        }
                    }
                    return response;
                } catch (error) {
                    if (isConfig) configFailure = error?.message || String(error);
                    throw error;
                }
            }
            : null;
        try {
            await this.runWithFetch(trackedFetch || baseFetch, async () => {
                const config = {};
                await hooks.config(config);
                const provider = { id: siteId, models: config.provider?.[siteId]?.models || {} };
                models = provider.models;
                try {
                    const auth = await this.getAuth(siteId);
                    if (observesRemote && !auth) {
                        failure = '请先登录 WorkBuddy 或保存 API Key';
                        return;
                    }
                    const visible = await hooks.provider.models(provider, { auth });
                    if (visible && typeof visible === 'object') {
                        models = visible;
                        if (observesRemote && configRequests > 0) {
                            fetched = configSuccesses > 0;
                            if (!fetched) {
                                failure = configFailure || '未能读取 WorkBuddy 模型配置';
                            }
                        } else {
                            fetched = true;
                        }
                    }
                } catch (error) {
                    failure = error?.message || String(error);
                    this.api.log.warn('[workbuddy-bridge] 读取账号模型列表失败，改用内置列表', {
                        message: failure,
                    });
                }
            });
        } catch (error) {
            failure = error?.message || String(error);
            this.api.log.warn('[workbuddy-bridge] 读取账号模型列表失败，改用内置列表', {
                message: failure,
            });
        }
        const normalized = Object.entries(models || {})
            .map(([id, model]) => ({
                id,
                name: model?.name || id,
                context: Number(model?.limit?.context) || 0,
                free: model?.free === true,
                apiUrl: model?.api?.url || model?.provider?.api || '',
            }))
            .filter((model) => !/\/messages\/?$/.test(model.apiUrl))
            .filter((model) => !(siteId === 'workbuddy' && /^claude/i.test(model.id)))
            .filter((model) => !/(?:^|-)tts$|transcribe/i.test(model.id))
            .map(({ apiUrl: _apiUrl, ...model }) => model);
        if (fetched) {
            if (normalized.length === 0) {
                return { ok: false, models: [], error: 'WorkBuddy 未返回可用模型' };
            }
            return { ok: true, models: normalized, error: '' };
        }
        return {
            ok: false,
            models: normalized,
            error: failure || '未能读取 WorkBuddy 模型列表',
        };
    }

    async listModels(siteId) {
        return (await this.listModelsDetailed(siteId)).models;
    }

    async startLogin(siteId) {
        const hooks = this.hooks.get(siteId);
        const method = hooks?.auth?.methods?.find((item) => item.type === 'oauth' && /browser/i.test(item.label));
        if (!method || typeof method.authorize !== 'function') {
            throw new ProviderError('当前 WorkBuddy 插件没有浏览器登录方法', {
                code: 'login_method_missing',
            });
        }
        const flow = await this.runWithFetch(this.fetchImpl, () => method.authorize());
        if (!flow?.url) {
            throw new ProviderError('WorkBuddy 没有返回登录地址', { code: 'login_url_missing', status: 502 });
        }
        for (const pending of this.logins.values()) {
            if (pending.record.siteId !== siteId || pending.record.status !== 'pending') continue;
            pending.controller.abort();
            pending.record.status = 'cancelled';
            pending.record.error = '';
            this.onLoginState({ ...pending.record });
        }
        const loginId = crypto.randomUUID();
        const controller = new AbortController();
        const record = {
            loginId,
            siteId,
            url: flow.url,
            status: 'pending',
            error: '',
            accountId: '',
        };
        this.logins.set(loginId, { record, controller });
        this.latestLoginId = loginId;
        this.onLoginState({ ...record });
        void this.finishLogin(siteId, loginId, flow, controller.signal);
        return { loginId, url: flow.url };
    }

    async finishLogin(siteId, loginId, flow, signal) {
        const pending = this.logins.get(loginId);
        if (!pending) return;
        try {
            const result = await this.runWithFetch(this.fetchImpl, () => flow.callback(null, { signal }));
            if (signal.aborted || !this.logins.has(loginId)) return;
            if (result?.type !== 'success') {
                pending.record.status = 'failed';
                pending.record.error = result?.error || 'WorkBuddy 登录失败';
            } else {
                await this.writeOAuth(siteId, {
                    ...result,
                    type: 'oauth',
                    accountId: result.accountId || '',
                    name: result.accountId || '',
                });
                pending.record.status = 'success';
                pending.record.accountId = result.accountId || result.uid || '';
                pending.record.error = '';
            }
        } catch (error) {
            if (signal.aborted || !this.logins.has(loginId)) return;
            pending.record.status = 'failed';
            pending.record.error = error?.message || String(error);
        }
        this.onLoginState({ ...pending.record });
    }

    getLoginStatus(loginId) {
        const pending = this.logins.get(String(loginId || ''));
        return pending ? { ...pending.record } : null;
    }

    getCurrentLogin(siteId) {
        const pending = this.logins.get(this.latestLoginId);
        if (!pending || pending.record.siteId !== siteId || pending.record.status === 'cancelled') return null;
        return { ...pending.record };
    }

    cancelLogin(loginId) {
        const pending = this.logins.get(String(loginId || ''));
        if (!pending) return false;
        pending.controller.abort();
        pending.record.status = 'cancelled';
        pending.record.error = '';
        this.onLoginState({ ...pending.record });
        return true;
    }

    async forwardChat(siteId, inputBody, { signal, kind = 'chat' } = {}) {
        if (!Object.hasOwn(SITE_DEFS, siteId)) {
            throw new ProviderError('未知的 WorkBuddy 站点', { code: 'invalid_site' });
        }
        if (!inputBody || typeof inputBody !== 'object' || Array.isArray(inputBody)) {
            throw new ProviderError('请求体必须是 JSON 对象', { code: 'invalid_body' });
        }
        const auth = await this.getAuth(siteId);
        if (!auth) {
            throw new ProviderError(
                '请先在 Folia 的 WorkBuddy 本机网关设置中登录账号或填写 API Key',
                { code: 'workbuddy_not_signed_in', status: 401, type: 'authentication_error' },
            );
        }
        const body = {
            ...inputBody,
            model: normalizeModel(inputBody.model, siteId),
            stream: true,
        };
        const config = await this.readConfig();
        const effort = config.reasoningEffort || 'off';
        // 思考强度由模组统一掌控，先清掉客户端自带的任何推理字段，避免冲突。
        // 注意：有的模型（如 hy4flash-free）即使不带 reasoning_effort 也会自己思考，
        // 实测只有显式 reasoning_effort:'none' 才真正关闭思考（none → 0 reasoning tokens；
        // 不带则该模型照样思考，且 max_tokens 越大想得越多）。所以：
        //   off  → 显式 'none'（真正不思考，最快）
        //   auto → 不写，交给 WorkBuddy 客户端默认（会思考）
        //   其它 → 显式写入选定的 effort
        delete body.reasoning;
        delete body.thinking;
        delete body.chat_template_kwargs;
        if (effort === 'off') {
            body.reasoning_effort = 'none';
            globalThis.__workbuddySkipDefaultEffort = true;
        } else if (effort === 'auto') {
            delete body.reasoning_effort;
            globalThis.__workbuddySkipDefaultEffort = false;
        } else {
            body.reasoning_effort = effort;
            globalThis.__workbuddySkipDefaultEffort = true;
        }
        if (siteId === 'workbuddy' && /^claude/i.test(body.model)) {
            throw new ProviderError(
                '该 Claude 模型在 WorkBuddy 中国版只通过 Anthropic Messages 提供；Folia 网关使用 Chat Completions，请改选其他模型。',
                { code: 'messages_only_model' },
            );
        }
        const hooks = this.hooks.get(siteId);
        const startedAt = Date.now();
        // 「测试连接」与「聊天/主题生成」分开存计时，避免测试把聊天计时覆盖成 0。
        const assignTiming = (value) => {
            if (kind === 'test') this.lastTestTiming = value;
            else this.lastChatTiming = value;
        };
        assignTiming(null);
        this.api.log.info('[WB] upstream-start', {
            site: siteId,
            model: body.model,
            messages: Array.isArray(body.messages) ? body.messages.length : 0,
        });
        try {
            const response = await this.runWithFetch(this.fetchImpl, async () => {
                const loader = await hooks.auth.loader(() => this.getAuth(siteId));
                if (!loader || typeof loader.fetch !== 'function') {
                    throw new ProviderError('WorkBuddy 登录状态无效', {
                        code: 'workbuddy_not_signed_in',
                        status: 401,
                        type: 'authentication_error',
                    });
                }
                const url = `${SITE_DEFS[siteId].endpoint}/v2/chat/completions`;
                return loader.fetch(url, {
                    method: 'POST',
                    headers: {
                        'content-type': 'application/json',
                        accept: 'text/event-stream',
                    },
                    body: JSON.stringify(body),
                    signal,
                });
            });
            this.api.log.info('[WB] upstream-headers', {
                durationMs: Date.now() - startedAt,
                status: response?.status || 0,
            });
            const timing = {
                at: startedAt,
                model: body.model,
                kind,
                upstreamHeadersMs: Date.now() - startedAt,
                firstChunkMs: 0,
                firstTokenMs: 0,
                upstreamBodyMs: 0,
                gatewayMs: 0,
                status: response?.status || 0,
                ok: true,
            };
            assignTiming(timing);
            return wrapResponseBodyForTiming(response, timing, startedAt);
        } catch (error) {
            this.api.log.warn('[WB] upstream-fail', {
                durationMs: Date.now() - startedAt,
                message: error?.message || String(error),
            });
            assignTiming({
                at: startedAt,
                model: body.model,
                kind,
                upstreamHeadersMs: Date.now() - startedAt,
                firstChunkMs: 0,
                firstTokenMs: 0,
                upstreamBodyMs: 0,
                gatewayMs: 0,
                status: 0,
                ok: false,
                error: error?.message || String(error),
            });
            throw error;
        }
    }

    async test(siteId, model) {
        let testModel = typeof model === 'string' ? model.trim() : '';
        if (!testModel) {
            const models = await this.listModels(siteId).catch(() => []);
            testModel = models[0]?.id || SITE_DEFS[siteId].defaultModel;
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 120_000);
        timeout.unref?.();
        try {
            const raw = await this.forwardChat(siteId, {
                model: normalizeModel(testModel, siteId),
                messages: [{ role: 'user', content: 'Reply with exactly OK.' }],
                max_tokens: 16,
                stream: true,
            }, { signal: controller.signal, kind: 'test' });
            const response = await collectOpenAIChatResponse(raw);
            const text = await response.text();
            if (!response.ok) {
                throw new ProviderError(`WorkBuddy 返回 HTTP ${response.status}: ${text.slice(0, 500)}`, {
                    code: 'workbuddy_test_failed',
                    status: 502,
                    type: 'upstream_error',
                });
            }
            let data;
            try {
                data = JSON.parse(text);
            } catch {
                throw new ProviderError('WorkBuddy 测试响应不是 JSON', {
                    code: 'invalid_upstream_response',
                    status: 502,
                    type: 'upstream_error',
                });
            }
            const content = asText(data?.choices?.[0]?.message?.content);
            return {
                ok: true,
                model: data?.model || model,
                content: content.slice(0, 200),
                usage: data?.usage || null,
            };
        } catch (error) {
            if (error?.name === 'AbortError') {
                throw new ProviderError('连接 WorkBuddy 超时（120 秒）', {
                    code: 'workbuddy_timeout',
                    status: 504,
                    type: 'upstream_error',
                });
            }
            throw error;
        } finally {
            clearTimeout(timeout);
        }
    }

    dispose() {
        for (const { controller } of this.logins.values()) controller.abort();
        this.logins.clear();
        this.apiKeys.clear();
    }
}

module.exports = {
    ProviderError,
    SECRET_NAMES,
    SITE_DEFS,
    WorkBuddyProvider,
    cleanOAuthSession,
    errorResponse,
    normalizeConfig,
};
