'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
const { WorkBuddyProvider, normalizeConfig } = require('../src/provider.cjs');
const { startGatewayServer } = require('../src/server.cjs');

const vendorFile = path.join(__dirname, '..', 'vendor', 'workbuddy.mjs');
const LOCAL_KEY = 'gateway-key-123456789012345678901234';
const BRIDGE_KEY = 'bridge-key-123456789012345678901234';

const freePort = () => new Promise((resolve, reject) => {
    const server = http.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        server.close(() => resolve(port));
    });
});

const sseBody = (text = 'OK') => [
    `data: ${JSON.stringify({
        id: 'chat-1',
        model: 'deepseek-v4.1-flash',
        choices: [{ index: 0, delta: { role: 'assistant', content: text }, finish_reason: null }],
    })}`,
    '',
    `data: ${JSON.stringify({
        id: 'chat-1',
        model: 'deepseek-v4.1-flash',
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
    })}`,
    '',
    'data: [DONE]',
    '',
    '',
].join('\n');

test('loopback gateway authenticates, lists models and forwards both response modes', async (t) => {
    const port = await freePort();
    const config = normalizeConfig({
        site: 'workbuddy',
        authMode: 'apiKey',
        model: 'deepseek-v4.1-flash',
        port,
        token: LOCAL_KEY,
        bridgeToken: BRIDGE_KEY,
    });
    const secrets = new Map([['apiKeyCn', 'sk-workbuddy-test-12345678']]);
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
    });
    await provider.init();
    const upstreamRequests = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input?.url;
        if (!/^https:\/\/copilot\.tencent\.com\//.test(url || '')) {
            return realFetch(input, init);
        }
        const headers = new Headers(init?.headers);
        const raw = Buffer.from(init?.body || '');
        const bodyText = headers.get('content-encoding') === 'gzip'
            ? zlib.gunzipSync(raw).toString('utf8')
            : raw.toString('utf8');
        upstreamRequests.push({
            url,
            headers: Object.fromEntries(headers.entries()),
            body: bodyText ? JSON.parse(bodyText) : null,
        });
        return new Response(sseBody(), {
            status: 200,
            headers: { 'content-type': 'text/event-stream; charset=utf-8' },
        });
    };
    const gateway = await startGatewayServer({
        provider,
        readConfig: () => config,
        readToken: () => config.token,
        readBridgeToken: () => config.bridgeToken,
        preferredPort: port,
    });
    t.after(async () => {
        globalThis.fetch = realFetch;
        provider.dispose();
        await gateway.close();
    });

    await t.test('health is public and API routes require the loopback key', async () => {
        const health = await realFetch(`${gateway.url.replace(/\/v1$/, '')}/health`);
        assert.equal(health.status, 200);
        assert.equal((await health.json()).ok, true);
        const denied = await realFetch(`${gateway.url}/models`);
        assert.equal(denied.status, 401);
        assert.equal((await denied.json()).error.code, 'invalid_gateway_token');
    });

    await t.test('models come from WorkBuddy defaults without speech or Messages-only entries', async () => {
        const response = await realFetch(`${gateway.url}/models`, {
            headers: { authorization: `Bearer ${LOCAL_KEY}` },
        });
        assert.equal(response.status, 200);
        const ids = (await response.json()).data.map((model) => model.id);
        assert.ok(ids.includes('deepseek-v4.1-flash'));
        assert.ok(!ids.includes('workbuddy-tts'));
        assert.ok(!ids.includes('workbuddy-transcribe'));
        assert.ok(!ids.some((id) => id.startsWith('claude-')));
    });

    await t.test('stream:false request is forced upstream to stream and folded back to JSON', async () => {
        const response = await realFetch(`${gateway.url}/chat/completions`, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${LOCAL_KEY}`,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                model: 'deepseek-v4.1-flash',
                stream: false,
                messages: [{ role: 'user', content: 'hello' }],
            }),
        });
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-type'), /application\/json/);
        const body = await response.json();
        assert.equal(body.choices[0].message.content, 'OK');

        const upstream = upstreamRequests.at(-1);
        assert.equal(upstream.url, 'https://copilot.tencent.com/v2/chat/completions');
        assert.equal(upstream.body.stream, true);
        assert.equal(upstream.body.temperature, 0.7);
        assert.equal(upstream.headers.authorization, 'Bearer sk-workbuddy-test-12345678');
        assert.equal(upstream.headers['x-api-key'], 'sk-workbuddy-test-12345678');
        assert.equal(upstream.headers['x-user-id'], 'anonymous_12345678');
        assert.equal(upstream.headers['content-encoding'], 'gzip');
    });

    await t.test('stream:true request stays SSE end to end', async () => {
        const response = await realFetch(`${gateway.url}/chat/completions`, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${LOCAL_KEY}`,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                model: 'deepseek-v4.1-flash',
                stream: true,
                messages: [{ role: 'user', content: 'hello' }],
            }),
        });
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-type'), /text\/event-stream/);
        const text = await response.text();
        assert.match(text, /"content":"OK"/);
        assert.match(text, /\[DONE\]/);
    });

    await t.test('bridge JSON mode ignores a client stream request', async () => {
        config.stream = false;
        const response = await realFetch(
            `${gateway.url.replace(/\/v1$/, `/bridge/${BRIDGE_KEY}/v1`)}/chat/completions`,
            {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    model: 'deepseek-v4.1-flash',
                    stream: true,
                    messages: [{ role: 'user', content: 'hello' }],
                }),
            },
        );
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-type'), /application\/json/);
        const body = await response.json();
        assert.equal(body.choices[0].message.content, 'OK');
    });

    await t.test('bridge SSE mode ignores a client JSON request', async () => {
        config.stream = true;
        const response = await realFetch(
            `${gateway.url.replace(/\/v1$/, `/bridge/${BRIDGE_KEY}/v1`)}/chat/completions`,
            {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    model: 'deepseek-v4.1-flash',
                    stream: false,
                    messages: [{ role: 'user', content: 'hello' }],
                }),
            },
        );
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-type'), /text\/event-stream/);
        const text = await response.text();
        assert.match(text, /"content":"OK"/);
        assert.match(text, /\[DONE\]/);
    });

    await t.test('records upstream body and gateway timings for a folded response', async () => {
        const response = await realFetch(`${gateway.url}/chat/completions`, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${LOCAL_KEY}`,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                model: 'deepseek-v4.1-flash',
                stream: false,
                messages: [{ role: 'user', content: 'hello' }],
            }),
        });
        assert.equal(response.status, 200);
        await response.json();
        const timing = provider.lastChatTiming;
        assert.ok(timing && typeof timing === 'object', 'lastChatTiming should exist after a request');
        assert.equal(timing.ok, true);
        assert.equal(timing.status, 200);
        assert.ok(timing.upstreamHeadersMs >= 0);
        assert.ok(timing.firstChunkMs >= 0);
        assert.ok(timing.firstTokenMs >= 0);
        assert.ok(timing.firstTokenMs >= timing.firstChunkMs);
        assert.ok(timing.upstreamBodyMs >= 0);
        assert.ok(timing.gatewayMs > 0, 'gatewayMs must reflect the real total, not the stale pre-request capture');
        assert.ok(timing.gatewayMs >= timing.upstreamHeadersMs);
    });
});
