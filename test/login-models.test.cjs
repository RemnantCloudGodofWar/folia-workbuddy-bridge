'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const clientSource = fs.readFileSync(path.join(__dirname, '..', 'client.mjs'), 'utf8');
const mainSource = fs.readFileSync(path.join(__dirname, '..', 'main.cjs'), 'utf8');

test('browser sign-in offers PC system-browser and mobile copy-link modes', () => {
    assert.match(clientSource, /openMode: 'auto'/);
    assert.match(clientSource, /\[\['auto', 'pcMode'\], \['copy', 'mobileMode'\]\]/);
    assert.match(clientSource, /folium\.rpc\.call\('open-external', url\)/);
    assert.match(clientSource, /folium\.rpc\.call\('copy-text', value\)/);
    assert.doesNotMatch(clientSource, /window\.open\(/);
    assert.match(mainSource, /api\.rpc\.handle\('open-external'/);
    assert.match(mainSource, /api\.rpc\.handle\('copy-text'/);
    assert.match(mainSource, /api\.shell\?\.openExternal/);
    assert.match(clientSource, /folium\.rpc\.call\('current-login'\)/);
    assert.match(clientSource, /addEventListener\('visibilitychange'/);
    assert.match(clientSource, /addEventListener\('focus'/);
    assert.match(mainSource, /api\.rpc\.handle\('current-login'/);
});

test('the default-model row is the only model picker and exposes fetch feedback', () => {
    const connectionSection = clientSource.slice(
        clientSource.indexOf('const configGroup = makeGroup'),
        clientSource.indexOf('const temperatureInput'),
    );
    assert.match(connectionSection, /title: t\('model'\)/);
    assert.match(connectionSection, /controls: \[modelSelect, fetchModelsButton\]/);
    assert.match(connectionSection, /below: modelFeedback/);
    assert.match(clientSource, /modelFeedback\.setAttribute\('role', 'status'\)/);
    assert.match(clientSource, /folium\.rpc\.call\('models-detailed'\)/);
    assert.match(clientSource, /fetchingModels/);
    assert.match(clientSource, /modelsFetched/);
    assert.match(clientSource, /modelsFallback/);
    assert.match(clientSource, /modelFetchFailed/);
    assert.match(clientSource, /const raw = await callModelsRpc\(folium\)/);
    assert.doesNotMatch(clientSource, /modelInput/);
    assert.doesNotMatch(clientSource, /<datalist|createElement\('datalist'\)/);
    assert.doesNotMatch(clientSource, /const modelList/);
    assert.doesNotMatch(clientSource, /const modelCustomRow/);
    assert.doesNotMatch(clientSource, /可用模型（点击填入）/);
    assert.doesNotMatch(clientSource, /modelButtons/);
    assert.doesNotMatch(clientSource, /chip\.addEventListener/);
});

test('model fetch falls back to the legacy RPC when the main process has not reloaded', async () => {
    const clientUrl = `${pathToFileURL(path.join(__dirname, '..', 'client.mjs')).href}?test=models-fallback`;
    const { callModelsRpc } = await import(clientUrl);
    const calls = [];
    const legacyModels = [{ id: 'legacy-model', name: 'Legacy model' }];
    const result = await callModelsRpc({
        rpc: {
            call: async (name) => {
                calls.push(name);
                if (name === 'models-detailed') throw new Error('rpc-not-found:models-detailed');
                if (name === 'models') return legacyModels;
                throw new Error(`unexpected RPC ${name}`);
            },
        },
    });
    assert.deepEqual(calls, ['models-detailed', 'models']);
    assert.deepEqual(result, legacyModels);

    calls.length = 0;
    const returned = await callModelsRpc({
        rpc: {
            call: async (name) => {
                calls.push(name);
                if (name === 'models-detailed') {
                    return { ok: false, error: 'rpc-not-found:models-detailed' };
                }
                if (name === 'models') return legacyModels;
                throw new Error(`unexpected RPC ${name}`);
            },
        },
    });
    assert.deepEqual(calls, ['models-detailed', 'models']);
    assert.deepEqual(returned, legacyModels);

    calls.length = 0;
    await assert.rejects(
        callModelsRpc({
            rpc: {
                call: async (name) => {
                    calls.push(name);
                    throw new Error('network down');
                },
            },
        }),
        /network down/,
    );
    assert.deepEqual(calls, ['models-detailed']);
});

test('the mod panel uses Folia settings-card, row, field and accent tokens', () => {
    const style = clientSource.slice(clientSource.indexOf('const STYLE = `'), clientSource.indexOf('const DEFAULT_TEMPERATURE'));
    assert.match(style, /\.group-title/);
    assert.match(style, /\.card \{[\s\S]*?border-radius: 12px;[\s\S]*?var\(--wb-card\)/);
    assert.match(style, /\.row \{[\s\S]*?min-height: 56px;/);
    assert.match(style, /button\.primary \{[\s\S]*?background: var\(--wb-accent\)/);
    assert.match(style, /\.toggle-track/);
    assert.doesNotMatch(style, /background: #2563eb/);
});
