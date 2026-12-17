'use strict';

// src/server.cjs
// Loopback-only OpenAI-compatible HTTP endpoint. It works in Electron's Node main process and in
// Folia Android's embedded Node because it only depends on node:http plus standard fetch classes.

const crypto = require('node:crypto');
const http = require('node:http');
const { once } = require('node:events');
const { collectOpenAIChatResponse } = require('./sse.cjs');

const MAX_BODY_BYTES = 16 * 1024 * 1024;

class HttpError extends Error {
    constructor(status, message, code = 'bad_request', type = 'invalid_request_error') {
        super(message);
        this.status = status;
        this.code = code;
        this.type = type;
    }
}

const baseHeaders = () => ({
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type, x-api-key',
    'cache-control': 'no-store',
});

const sendJson = (res, status, value) => {
    if (res.headersSent) {
        res.end();
        return;
    }
    const body = JSON.stringify(value);
    res.writeHead(status, {
        ...baseHeaders(),
        'content-type': 'application/json; charset=utf-8',
        'content-length': Buffer.byteLength(body),
    });
    res.end(body);
};

const sendError = (res, error) => {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    const code = typeof error?.code === 'string' ? error.code : 'gateway_error';
    const type = typeof error?.type === 'string' ? error.type : status >= 500 ? 'server_error' : 'invalid_request_error';
    const message = error?.name === 'AbortError'
        ? '请求已取消'
        : error?.message || String(error || '未知错误');
    sendJson(res, status, { error: { message, type, code } });
};

const constantTimeEqual = (left, right) => {
    const a = Buffer.from(String(left || ''));
    const b = Buffer.from(String(right || ''));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const requestToken = (req) => {
    const authorization = req.headers.authorization;
    if (typeof authorization === 'string' && /^Bearer\s+/i.test(authorization)) {
        return authorization.replace(/^Bearer\s+/i, '').trim();
    }
    return typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
};

const readJsonBody = (req) => new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
            reject(new HttpError(413, '请求体超过 16 MiB 上限', 'payload_too_large'));
            req.destroy();
            return;
        }
        chunks.push(chunk);
    });
    req.on('end', () => {
        try {
            const text = Buffer.concat(chunks).toString('utf8');
            const value = text ? JSON.parse(text) : null;
            if (!value || typeof value !== 'object' || Array.isArray(value)) {
                throw new Error('JSON body must be an object');
            }
            resolve(value);
        } catch {
            reject(new HttpError(400, '请求体不是有效的 JSON 对象', 'invalid_json'));
        }
    });
    req.on('error', reject);
    req.on('aborted', () => reject(new HttpError(499, '客户端取消了请求', 'client_closed')));
});

const fetchHeaders = (response) => {
    const headers = {};
    for (const [name, value] of response.headers.entries()) {
        if ([
            'connection',
            'content-encoding',
            'content-length',
            'keep-alive',
            'proxy-authenticate',
            'proxy-authorization',
            'te',
            'trailer',
            'transfer-encoding',
            'upgrade',
        ].includes(name.toLowerCase())) continue;
        headers[name] = value;
    }
    return { ...baseHeaders(), ...headers };
};

const pipeFetchResponse = async (response, res) => {
    res.writeHead(response.status, response.statusText || undefined, fetchHeaders(response));
    if (!response.body) {
        res.end();
        return;
    }
    const reader = response.body.getReader();
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!res.write(Buffer.from(value))) await once(res, 'drain');
        }
        res.end();
    } catch (error) {
        try {
            await reader.cancel(error);
        } catch {
            // The connection is already gone.
        }
        if (!res.writableEnded) res.destroy(error);
    }
};

const listen = (server, port) => new Promise((resolve, reject) => {
    const onError = (error) => {
        server.off('listening', onListening);
        reject(error);
    };
    const onListening = () => {
        server.off('error', onError);
        const address = server.address();
        resolve(address && typeof address === 'object' ? address.port : port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
});

async function listenWithFallback(server, preferredPort) {
    let lastError = null;
    for (const port of [...Array.from({ length: 12 }, (_, index) => preferredPort + index), 0]) {
        if (port > 65535) continue;
        try {
            return await listen(server, port);
        } catch (error) {
            lastError = error;
            if (error?.code !== 'EADDRINUSE') throw error;
        }
    }
    throw lastError || new Error('没有可用的本地端口');
}

async function startGatewayServer({ provider, readConfig, readToken, readBridgeToken, preferredPort, onError }) {
    const log = typeof globalThis.__workBuddyBridgeLog === 'object'
        && globalThis.__workBuddyBridgeLog
        ? globalThis.__workBuddyBridgeLog
        : null;
    const server = http.createServer(async (req, res) => {
        const controller = new AbortController();
        const startedAt = Date.now();
        const phase = [];
        const mark = (name) => {
            phase.push(`${name}:${Date.now() - startedAt}ms`);
        };
        res.on('close', () => {
            if (!res.writableEnded) controller.abort();
        });
        try {
            const rawUrl = req.url || '/';
            const url = new URL(rawUrl, 'http://127.0.0.1');
            let path = url.pathname.replace(/\/+$/, '') || '/';
            let bridgeRequest = false;
            if (req.method === 'OPTIONS') {
                res.writeHead(204, baseHeaders());
                res.end();
                return;
            }
            if (req.method === 'GET' && path === '/health') {
                sendJson(res, 200, { ok: true, service: 'folia-workbuddy-bridge' });
                return;
            }
            const bridge = /^\/bridge\/([^/]+)\/v1(?:\/(.*))?$/.exec(path);
            if (bridge) {
                if (!constantTimeEqual(bridge[1], readBridgeToken?.() || '')) {
                    throw new HttpError(404, '本机网关没有这个接口', 'not_found');
                }
                bridgeRequest = true;
                path = bridge[2] ? `/v1/${bridge[2]}` : '/v1';
            } else if (!constantTimeEqual(requestToken(req), readToken())) {
                throw new HttpError(401, '本机网关密钥不正确', 'invalid_gateway_token', 'authentication_error');
            }
            const config = readConfig();
            if (req.method === 'GET' && path === '/v1/models') {
                const models = await provider.listModels(config.site);
                sendJson(res, 200, {
                    object: 'list',
                    data: models.map((model) => ({
                        id: model.id,
                        object: 'model',
                        created: 0,
                        owned_by: config.site,
                        name: model.name,
                        context_length: model.context || undefined,
                    })),
                });
                return;
            }
            if (req.method === 'POST' && (path === '/v1/chat/completions' || path === '/chat/completions')) {
                const body = await readJsonBody(req);
                mark('body');
                const wantsStream = bridgeRequest ? config.stream === true : body.stream === true;
                const response = await provider.forwardChat(config.site, body, {
                    signal: controller.signal,
                });
                mark('upstream-headers');
                const timing = provider.lastChatTiming;
                const output = wantsStream ? response : await collectOpenAIChatResponse(response);
                mark(wantsStream ? 'upstream-ready' : 'upstream-body');
                await pipeFetchResponse(output, res);
                mark('client-done');
                const totalMs = Date.now() - startedAt;
                if (timing) {
                    const bodyReadMs = phase[0] ? Number.parseInt(phase[0].replace(/[^\d]/g, ''), 10) || 0 : 0;
                    timing.upstreamBodyMs = Math.max(0, totalMs - timing.upstreamHeadersMs - bodyReadMs);
                    timing.gatewayMs = totalMs;
                }
                return;
            }
            throw new HttpError(404, '本机网关没有这个接口', 'not_found');
        } catch (error) {
            mark('error');
            if (res.headersSent) {
                if (!res.writableEnded) res.end();
                return;
            }
            const normalized = error?.name === 'TypeError' && /fetch failed/i.test(error.message || '')
                ? new HttpError(502, `连接 WorkBuddy 失败：${error.cause?.code || error.message}`, 'workbuddy_network_error', 'upstream_error')
                : error;
            if (normalized?.status >= 500 || normalized?.name === 'ProviderError') {
                onError?.(normalized);
            }
            log?.warn?.('[WB] gateway-fail', {
                model: '',
                phases: phase.join(' '),
                message: normalized?.message || String(normalized || ''),
            });
            sendError(res, normalized);
            return;
        }
        if (phase.length > 0) {
            log?.info?.('[WB] gateway-done', {
                route: path,
                phases: phase.join(' '),
            });
        }
    });
    server.keepAliveTimeout = 120_000;
    server.headersTimeout = 125_000;
    server.requestTimeout = 0;

    const port = await listenWithFallback(server, preferredPort);
    return {
        server,
        port,
        origin: `http://127.0.0.1:${port}`,
        url: `http://127.0.0.1:${port}/v1`,
        async close() {
            server.closeAllConnections?.();
            await new Promise((resolve) => server.close(() => resolve()));
        },
    };
}

module.exports = {
    HttpError,
    startGatewayServer,
};
