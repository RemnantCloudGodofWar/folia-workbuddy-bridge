'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const activate = require('../main.cjs');

const freePort = () => new Promise((resolve, reject) => {
    const server = http.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        server.close(() => resolve(port));
    });
});

const request = (url, key) => fetch(url, {
    headers: key ? { authorization: `Bearer ${key}` } : undefined,
    signal: AbortSignal.timeout(3000),
});

test('main entry persists config, applies changes, rotates its key and closes the gateway', async (t) => {
    const firstPort = await freePort();
    const secondPort = await freePort();
    const values = new Map([[
        'config',
        {
            site: 'workbuddy',
            authMode: 'account',
            model: 'deepseek-v4.1-flash',
            port: firstPort,
        },
    ]]);
    const secrets = new Map();
    const handlers = new Map();
    const sent = [];
    const api = {
        manifest: { version: '0.1.0' },
        host: {
            folia: '0.8.4',
            folium: { major: 1, minor: 7 },
        },
        storage: {
            get: async (key) => values.get(key),
            set: async (key, value) => {
                values.set(key, structuredClone(value));
            },
        },
        secrets: {
            get: async (key) => secrets.get(key) ?? null,
            has: async (key) => secrets.has(key),
            set: async (key, value) => {
                if (value == null || value === '') secrets.delete(key);
                else secrets.set(key, value);
            },
            subscribe: () => () => {},
        },
        log: {
            info() {},
            warn() {},
            error() {},
        },
        rpc: {
            handle: (name, handler) => {
                assert.equal(handlers.has(name), false, `重复 RPC：${name}`);
                handlers.set(name, handler);
            },
            send: (name, payload) => {
                sent.push({ name, payload });
            },
        },
    };

    const dispose = await activate(api);
    assert.equal(typeof dispose, 'function');
    t.after(async () => {
        await dispose();
    });

    const initialConfig = values.get('config');
    assert.equal(initialConfig.port, firstPort);
    assert.match(initialConfig.token, /^[A-Za-z0-9_-]{32,}$/);
    assert.match(initialConfig.bridgeToken, /^[A-Za-z0-9_-]{32,}$/);

    const initial = await handlers.get('status')();
    assert.equal(initial.endpoint, `http://127.0.0.1:${firstPort}/v1`);
    assert.match(
        initial.bridgeEndpoint,
        new RegExp(`^http://127\\.0\\.0\\.1:${firstPort}/bridge/[A-Za-z0-9_-]+/v1$`),
    );
    assert.equal(initial.localKey, initialConfig.token);
    assert.equal(initial.auth.configured, false);
    assert.equal(await handlers.get('current-login')(), null);

    const initialHealth = initial.endpoint.replace(/\/v1$/, '/health');
    assert.equal((await request(initialHealth)).status, 200);
    assert.equal((await request(`${initial.endpoint}/models`, initial.localKey)).status, 200);
    assert.equal((await request(`${initial.bridgeEndpoint}/models`)).status, 200);

    const changed = await handlers.get('update-config')({
        site: 'workbuddy-ai',
        authMode: 'apiKey',
        temperature: 0.2,
        stream: true,
        systemProxy: true,
        port: secondPort,
    });
    assert.equal(changed.site, 'workbuddy-ai');
    assert.equal(changed.authMode, 'apiKey');
    assert.equal(changed.model, 'default-model');
    assert.equal(changed.temperature, 0.2);
    assert.equal(changed.stream, true);
    assert.equal(changed.systemProxy, true);
    assert.equal(changed.endpoint, `http://127.0.0.1:${secondPort}/v1`);
    assert.notEqual(changed.bridgeEndpoint, initial.bridgeEndpoint);
    assert.equal((await request(`${changed.bridgeEndpoint}/models`)).status, 200);
    assert.equal(values.get('config').port, secondPort);

    await assert.rejects(request(initialHealth));
    const nextHealth = changed.endpoint.replace(/\/v1$/, '/health');
    assert.equal((await request(nextHealth)).status, 200);

    const oldGatewayKey = changed.localKey;
    const oldBridgeEndpoint = changed.bridgeEndpoint;
    const rotated = await handlers.get('rotate-token')();
    assert.notEqual(rotated.localKey, oldGatewayKey);
    assert.notEqual(rotated.bridgeEndpoint, oldBridgeEndpoint);
    assert.match(rotated.localKey, /^[A-Za-z0-9_-]{32,}$/);
    assert.equal(values.get('config').token, rotated.localKey);
    assert.equal((await request(`${rotated.endpoint}/models`, oldGatewayKey)).status, 401);
    assert.equal((await request(`${rotated.endpoint}/models`, rotated.localKey)).status, 200);
    assert.equal((await request(`${oldBridgeEndpoint}/models`)).status, 404);
    assert.equal((await request(`${rotated.bridgeEndpoint}/models`)).status, 200);

    const copied = await handlers.get('copy-text')('copy-me');
    assert.deepEqual(copied, { ok: false, error: 'clipboard-unavailable' });
    const rejectedUrl = await handlers.get('open-external')('file:///etc/passwd');
    assert.deepEqual(rejectedUrl, { ok: false, error: 'unsupported-protocol' });
    const unavailableOpener = await handlers.get('open-external')('https://example.test/login');
    assert.deepEqual(unavailableOpener, { ok: false, error: 'external-opener-unavailable' });
    assert.deepEqual(await handlers.get('external-open-ready')(), { ready: false });

    await dispose();
    await assert.rejects(request(nextHealth));
    assert.deepEqual(sent, []);
});
