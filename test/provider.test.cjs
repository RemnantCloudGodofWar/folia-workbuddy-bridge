'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
const {
    WorkBuddyProvider,
    normalizeConfig,
} = require('../src/provider.cjs');

const vendorFile = path.join(__dirname, '..', 'vendor', 'workbuddy.mjs');

const makeProvider = ({ config, secrets = new Map(), logins = [] }) => {
    const provider = new WorkBuddyProvider({
        api: {
            log: { info() {}, warn() {}, error() {} },
            secrets: {
                get: async (key) => secrets.get(key) ?? null,
                set: async (key, value) => {
                    if (value) secrets.set(key, value);
                    else secrets.delete(key);
                },
            },
        },
        readConfig: () => config,
        vendorFile,
        onLoginState: (record) => logins.push(record),
    });
    return { provider, secrets, logins };
};

test('normalizeConfig supplies stable localhost defaults', () => {
    const config = normalizeConfig({}, 'a'.repeat(32));
    assert.deepEqual({
        ...config,
        bridgeToken: '<generated>',
    }, {
        site: 'workbuddy',
        authMode: 'account',
        model: 'deepseek-v4.1-flash',
        temperature: 0.7,
        reasoningEffort: 'off',
        stream: false,
        systemProxy: false,
        port: 17891,
        token: 'a'.repeat(32),
        bridgeToken: '<generated>',
    });
    assert.match(config.bridgeToken, /^[A-Za-z0-9_-]{32,}$/);
    assert.notEqual(normalizeConfig({}).token, normalizeConfig({}).token);
});

test('browser sign-in stores the returned account session', async () => {
    const config = normalizeConfig({}, 'b'.repeat(32));
    const { provider, secrets, logins } = makeProvider({ config });
    await provider.init();
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input) => {
        const url = String(input);
        const json = (data) => new Response(JSON.stringify({ code: 0, data }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
        if (url.includes('/v2/plugin/auth/state')) {
            return json({ state: 'state-1', authUrl: 'https://login.example.test/start' });
        }
        if (url.includes('/v2/plugin/auth/token')) {
            return json({
                accessToken: 'access-1',
                refreshToken: 'refresh-1',
                expiresIn: 3600,
                refreshExpiresIn: 86400,
            });
        }
        if (url.includes('/v2/plugin/login/account')) {
            return json({ uid: 'uid-1', nickname: '测试账号', type: 'personal' });
        }
        throw new Error(`unexpected URL ${url}`);
    };
    try {
        const login = await provider.startLogin('workbuddy');
        assert.match(login.url, /^https:\/\/login\.example\.test\//);
        assert.equal(provider.getCurrentLogin('workbuddy').loginId, login.loginId);
        for (let index = 0; index < 30; index += 1) {
            const record = provider.getLoginStatus(login.loginId);
            if (record?.status === 'success') break;
            await new Promise((resolve) => setTimeout(resolve, 20));
        }
        const record = provider.getLoginStatus(login.loginId);
        assert.equal(record.status, 'success');
        assert.equal(record.accountId, '测试账号');
        const stored = JSON.parse(secrets.get('sessionCn'));
        assert.equal(stored.access, 'access-1');
        assert.equal(stored.refresh, 'refresh-1');
        assert.equal(stored.uid, 'uid-1');
        assert.ok(logins.some((item) => item.status === 'success'));
        const status = await provider.accountStatus('workbuddy');
        assert.equal(status.configured, true);
        assert.equal(status.label, '测试账号');
        assert.equal(provider.getCurrentLogin('workbuddy').status, 'success');
    } finally {
        globalThis.fetch = realFetch;
        provider.dispose();
    }
});

test('missing authentication and Messages-only models fail clearly', async () => {
    const config = normalizeConfig({}, 'c'.repeat(32));
    const { provider } = makeProvider({ config });
    await provider.init();
    try {
        await assert.rejects(
            provider.forwardChat('workbuddy', {
                model: 'deepseek-v4.1-flash',
                messages: [{ role: 'user', content: 'hi' }],
            }),
            (error) => error.code === 'workbuddy_not_signed_in' && error.status === 401,
        );

        const secrets = new Map([['apiKeyCn', 'sk-test-12345678']]);
        config.authMode = 'apiKey';
        const second = makeProvider({ config, secrets }).provider;
        await second.init();
        try {
            await assert.rejects(
                second.forwardChat('workbuddy', {
                    model: 'claude-sonnet-5.5',
                    messages: [{ role: 'user', content: 'hi' }],
                }),
                (error) => error.code === 'messages_only_model' && error.status === 400,
            );
        } finally {
            second.dispose();
        }
    } finally {
        provider.dispose();
    }
});

test('vendor network calls stay inside the provider fetch router', async () => {
    const config = normalizeConfig({
        authMode: 'apiKey',
        temperature: 0.3,
    }, 'd'.repeat(32));
    const secrets = new Map([['apiKeyCn', 'sk-direct-router-test-1234']]);
    const calls = [];
    const provider = new WorkBuddyProvider({
        api: {
            log: { info() {}, warn() {}, error() {} },
            secrets: {
                get: async (key) => secrets.get(key) ?? null,
                set: async (key, value) => {
                    if (value) secrets.set(key, value);
                    else secrets.delete(key);
                },
            },
        },
        readConfig: () => config,
        vendorFile,
        fetchImpl: async (input, init) => {
            const headers = new Headers(init?.headers);
            const raw = Buffer.from(init?.body || '');
            const bodyText = headers.get('content-encoding') === 'gzip'
                ? zlib.gunzipSync(raw).toString('utf8')
                : raw.toString('utf8');
            calls.push({
                url: String(input),
                body: bodyText ? JSON.parse(bodyText) : null,
            });
            return new Response('data: [DONE]\n\n', {
                status: 200,
                headers: { 'content-type': 'text/event-stream' },
            });
        },
    });
    await provider.init();
    try {
        await provider.forwardChat('workbuddy', {
            model: 'deepseek-v4.1-flash',
            messages: [{ role: 'user', content: 'hi' }],
            stream: false,
            temperature: 1.9,
        });
        assert.equal(calls.length, 1);
        assert.equal(calls[0].url, 'https://copilot.tencent.com/v2/chat/completions');
        assert.equal(calls[0].body.stream, true);
        assert.equal(calls[0].body.temperature, 0.3);
    } finally {
        provider.dispose();
    }
});

test('model listing reports remote failure while keeping built-in models as fallback', async () => {
    const config = normalizeConfig({ authMode: 'apiKey' }, 'e'.repeat(32));
    const secrets = new Map([['apiKeyCn', 'ck_test_model_listing']]);
    const { provider } = makeProvider({ config, secrets });
    await provider.init();
    try {
        let remoteStatus = 200;
        let remoteBody = JSON.stringify({
            data: { models: [{ id: 'remote' }] },
        });
        const providerHook = {
            models: async () => {
                await fetch('https://www.workbuddy.cn/v3/config');
                return remoteStatus === 200
                    ? { remote: { name: 'Remote model', free: true } }
                    : { fallback: { name: 'Built-in model', free: true } };
            },
        };
        provider.fetchImpl = async () => new Response(remoteBody, {
            status: remoteStatus,
            headers: { 'content-type': 'application/json' },
        });
        provider.runWithFetch = async (fetchImpl, run) => {
            const realFetch = globalThis.fetch;
            globalThis.fetch = fetchImpl;
            try {
                return await run();
            } finally {
                globalThis.fetch = realFetch;
            }
        };
        provider.hooks.set('workbuddy', {
            config: async (draft) => {
                draft.provider = {
                    workbuddy: {
                        models: {
                            fallback: { name: 'Built-in model', free: true },
                        },
                    },
                };
            },
            provider: providerHook,
        });

        const success = await provider.listModelsDetailed('workbuddy');
        assert.equal(success.ok, true);
        assert.equal(success.error, '');
        assert.deepEqual(success.models.map((model) => model.id), ['remote']);

        remoteStatus = 503;
        const failed = await provider.listModelsDetailed('workbuddy');
        assert.equal(failed.ok, false);
        assert.match(failed.error, /HTTP 503/);
        assert.deepEqual(failed.models.map((model) => model.id), ['fallback']);

        remoteStatus = 200;
        remoteBody = JSON.stringify({ code: 10085, msg: 'token refused' });
        providerHook.models = async () => {
            await fetch('https://www.workbuddy.cn/v3/config');
            return { fallback: { name: 'Built-in model', free: true } };
        };
        const coded = await provider.listModelsDetailed('workbuddy');
        assert.equal(coded.ok, false);
        assert.match(coded.error, /token refused/);
        assert.deepEqual(coded.models.map((model) => model.id), ['fallback']);

        providerHook.models = async () => {
            throw new Error('network down');
        };
        const thrown = await provider.listModelsDetailed('workbuddy');
        assert.equal(thrown.ok, false);
        assert.match(thrown.error, /network down/);
        assert.deepEqual(thrown.models.map((model) => model.id), ['fallback']);

        providerHook.models = async () => ({
            fallback: { name: 'Built-in model', free: true },
        });
        const builtIn = await provider.listModelsDetailed('workbuddy');
        assert.equal(builtIn.ok, true);
        assert.equal(builtIn.error, '');
        assert.deepEqual(builtIn.models.map((model) => model.id), ['fallback']);
    } finally {
        provider.dispose();
    }
});

test('detailed model listing reads the real WorkBuddy config response', async () => {
    const config = normalizeConfig({ authMode: 'apiKey' }, 'f'.repeat(32));
    const secrets = new Map([['apiKeyCn', 'ck_real_config_test']]);
    const { provider } = makeProvider({ config, secrets });
    const calls = [];
    provider.fetchImpl = async (input) => {
        const url = String(input);
        calls.push(url);
        if (!url.endsWith('/v3/config')) throw new Error(`unexpected URL ${url}`);
        return new Response(JSON.stringify({
            data: {
                models: [{ id: 'remote-config-model', name: 'Remote config model' }],
                agents: [{ name: 'cli', models: ['remote-config-model'] }],
            },
        }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };
    await provider.init();
    try {
        const result = await provider.listModelsDetailed('workbuddy');
        assert.equal(result.ok, true);
        assert.equal(result.error, '');
        assert.deepEqual(result.models.map((model) => model.id), ['remote-config-model']);
        assert.equal(calls.length, 1);
    } finally {
        provider.dispose();
    }
});

test('records first-chunk and first-content-token timing across split SSE chunks', async () => {
    const config = normalizeConfig({ authMode: 'apiKey' }, 'f'.repeat(32));
    const secrets = new Map([['apiKeyCn', 'sk-timing-test-12345678']]);
    const { provider } = makeProvider({ config, secrets });
    await provider.init();
    const realFetch = globalThis.fetch;
    const encoder = new TextEncoder();
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    globalThis.fetch = async () => {
        const stream = new ReadableStream({
            async start(controller) {
                // 先来一个只有 role、没有 content 的 delta：不能算作“首个内容 token”。
                controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n'));
                await sleep(70);
                // 内容再被拆成两块到达，验证跨块也能识别首个内容 token。
                controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"O'));
                await sleep(10);
                controller.enqueue(encoder.encode('K"}}]}\n\n'));
                controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                controller.close();
            },
        });
        return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    };
    try {
        const response = await provider.forwardChat('workbuddy', {
            model: 'deepseek-v4.1-flash',
            messages: [{ role: 'user', content: 'hi' }],
        });
        const text = await response.text();
        assert.match(text, /"content":"OK/);
        const timing = provider.lastChatTiming;
        assert.ok(timing && typeof timing === 'object');
        assert.ok(timing.firstChunkMs >= 0);
        assert.ok(
            timing.firstTokenMs >= 60,
            `firstTokenMs should reflect the pre-content delay, got ${timing.firstTokenMs}`,
        );
        assert.ok(timing.firstTokenMs >= timing.firstChunkMs);
    } finally {
        globalThis.fetch = realFetch;
        provider.dispose();
    }
});

test('connection test keeps chat timing separate instead of clobbering it to zero', async () => {
    const config = normalizeConfig({ authMode: 'apiKey' }, 'g'.repeat(32));
    const secrets = new Map([['apiKeyCn', 'sk-timing-sep-12345678']]);
    const { provider } = makeProvider({ config, secrets });
    await provider.init();
    const realFetch = globalThis.fetch;
    const sse = 'data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n';
    globalThis.fetch = async () => new Response(sse, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
    });
    try {
        const chat = await provider.forwardChat('workbuddy', {
            model: 'deepseek-v4.1-flash',
            messages: [{ role: 'user', content: 'hi' }],
        });
        await chat.text();
        const chatTiming = provider.lastChatTiming;
        assert.ok(chatTiming && typeof chatTiming === 'object');
        assert.equal(chatTiming.kind, 'chat');
        assert.ok(chatTiming.upstreamBodyMs >= 0);

        const result = await provider.test('workbuddy', 'deepseek-v4.1-flash');
        assert.equal(result.ok, true);

        // 测试连接必须走独立的 lastTestTiming，不能把聊天计时覆盖成 null/0。
        assert.equal(provider.lastChatTiming, chatTiming);
        assert.ok(provider.lastChatTiming.upstreamBodyMs >= 0);
        assert.ok(provider.lastTestTiming && typeof provider.lastTestTiming === 'object');
        assert.equal(provider.lastTestTiming.kind, 'test');
    } finally {
        globalThis.fetch = realFetch;
        provider.dispose();
    }
});

test('forwardChat controls the vendor skip-default-effort flag', async () => {
    const parseBody = (init) => {
        const headers = new Headers(init?.headers);
        const raw = Buffer.from(init?.body || '');
        const text = headers.get('content-encoding') === 'gzip'
            ? zlib.gunzipSync(raw).toString('utf8')
            : raw.toString('utf8');
        try {
            return text ? JSON.parse(text) : null;
        } catch {
            return null;
        }
    };
    const chatBodyFor = async (reasoningEffort) => {
        const config = normalizeConfig({ authMode: 'apiKey' }, 'i'.repeat(32));
        config.reasoningEffort = reasoningEffort;
        const secrets = new Map([['apiKeyCn', 'sk-guard-test-12345678']]);
        const calls = [];
        const provider = new WorkBuddyProvider({
            api: {
                log: { info() {}, warn() {}, error() {} },
                secrets: {
                    get: async (key) => secrets.get(key) ?? null,
                    set: async (key, value) => { if (value) secrets.set(key, value); else secrets.delete(key); },
                },
            },
            readConfig: () => config,
            vendorFile,
            fetchImpl: async (input, init) => {
                const url = String(input);
                calls.push({ url, body: parseBody(init) });
                if (/\/v3\/config/.test(url)) {
                    return new Response(JSON.stringify({
                        code: 0,
                        data: {
                            models: [{
                                id: 'hy4flash-free',
                                name: 'Hy4 Flash Free',
                                maxInputTokens: 1000000,
                                maxOutputTokens: 32000,
                                supportsImages: false,
                                reasoning: { supportedEfforts: ['high'], defaultEffort: 'high', canDisableThinking: true },
                            }],
                            modelPromotions: [],
                        },
                    }), { status: 200, headers: { 'content-type': 'application/json' } });
                }
                return new Response('data: [DONE]\n\n', { status: 200, headers: { 'content-type': 'text/event-stream' } });
            },
        });
        await provider.init();
        try {
            await provider.forwardChat('workbuddy', {
                model: 'hy4flash-free',
                messages: [{ role: 'user', content: 'hi' }],
                max_tokens: 8192,
            });
        } finally {
            provider.dispose();
        }
        return calls.find((call) => /chat\/completions/.test(call.url));
    };

    const off = await chatBodyFor('off');
    assert.ok(off, 'chat call captured for off');
    assert.equal(off.body.reasoning_effort, 'none');
    assert.equal(globalThis.__workbuddySkipDefaultEffort, true);

    const auto = await chatBodyFor('auto');
    assert.ok(auto, 'chat call captured for auto');
    assert.equal(auto.body.reasoning_effort, undefined);
    assert.equal(globalThis.__workbuddySkipDefaultEffort, false);
});

test('forwardChat sends no reasoning_effort when thinking is off, and the chosen effort otherwise', async () => {
    const parseBody = (init) => {
        const headers = new Headers(init?.headers);
        const raw = Buffer.from(init?.body || '');
        const text = headers.get('content-encoding') === 'gzip'
            ? zlib.gunzipSync(raw).toString('utf8')
            : raw.toString('utf8');
        try {
            return text ? JSON.parse(text) : null;
        } catch {
            return null;
        }
    };
    const run = async (reasoningEffort) => {
        const config = normalizeConfig({ authMode: 'apiKey' }, 'h'.repeat(32));
        config.reasoningEffort = reasoningEffort;
        const secrets = new Map([['apiKeyCn', 'sk-effort-test-12345678']]);
        const calls = [];
        const provider = new WorkBuddyProvider({
            api: {
                log: { info() {}, warn() {}, error() {} },
                secrets: {
                    get: async (key) => secrets.get(key) ?? null,
                    set: async (key, value) => { if (value) secrets.set(key, value); else secrets.delete(key); },
                },
            },
            readConfig: () => config,
            vendorFile,
            fetchImpl: async (input, init) => {
                calls.push({ url: String(input), body: parseBody(init) });
                return new Response('data: [DONE]\n\n', {
                    status: 200,
                    headers: { 'content-type': 'text/event-stream' },
                });
            },
        });
        await provider.init();
        try {
            await provider.forwardChat('workbuddy', {
                model: 'hy4flash-free',
                messages: [{ role: 'user', content: 'hi' }],
                max_tokens: 8192,
            });
            return calls.find((call) => /chat\/completions/.test(call.url));
        } finally {
            provider.dispose();
        }
    };

    const off = await run('off');
    assert.ok(off, 'chat call captured for off');
    assert.equal(off.body.reasoning_effort, 'none');

    const high = await run('high');
    assert.ok(high, 'chat call captured for high');
    assert.equal(high.body.reasoning_effort, 'high');
});
