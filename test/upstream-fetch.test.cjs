'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createUpstreamFetch } = require('../src/upstream-fetch.cjs');

test('system proxy toggle selects Electron networking and prepares system proxy once', async () => {
    const config = { systemProxy: false };
    const calls = [];
    const session = {
        async setProxy(value) {
            calls.push(['setProxy', value]);
        },
        async forceReloadProxyConfig() {
            calls.push(['reload']);
        },
        async closeAllConnections() {
            calls.push(['close']);
        },
        async fetch(input) {
            calls.push(['sessionFetch', String(input)]);
            return new Response('through electron');
        },
    };
    const fetchImpl = createUpstreamFetch({
        getElectron: () => ({
            session: { defaultSession: session },
            net: {
                async fetch(input) {
                    calls.push(['netFetch', String(input)]);
                    return new Response('through net');
                },
            },
        }),
        readConfig: () => config,
        baseFetch: async (input) => {
            calls.push(['baseFetch', String(input)]);
            return new Response('direct');
        },
    });

    assert.equal(await (await fetchImpl('https://example.test/one')).text(), 'direct');
    config.systemProxy = true;
    assert.equal(await (await fetchImpl('https://example.test/two')).text(), 'through electron');
    assert.equal(await (await fetchImpl('https://example.test/three')).text(), 'through electron');

    assert.deepEqual(calls, [
        ['baseFetch', 'https://example.test/one'],
        ['setProxy', { mode: 'system' }],
        ['reload'],
        ['close'],
        ['sessionFetch', 'https://example.test/two'],
        ['sessionFetch', 'https://example.test/three'],
    ]);
});

test('system proxy mode falls back to the direct fetch without an Electron bridge', async () => {
    const fetchImpl = createUpstreamFetch({
        getElectron: () => null,
        readConfig: () => ({ systemProxy: true }),
        baseFetch: async () => new Response('direct'),
    });
    assert.equal(await (await fetchImpl('https://example.test/')).text(), 'direct');
});
