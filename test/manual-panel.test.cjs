'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
const modRoot = path.join(projectRoot, 'mod');
const clientSource = fs.readFileSync(path.join(modRoot, 'client.mjs'), 'utf8');
const mainSource = fs.readFileSync(path.join(modRoot, 'main.cjs'), 'utf8');
const serverSource = fs.readFileSync(path.join(modRoot, 'src', 'server.cjs'), 'utf8');

test('the panel only exposes manual endpoint, gateway key, login and thinking effort', () => {
    assert.match(clientSource, /manualTitle/);
    assert.match(clientSource, /Folia 的“AI 服务 → OpenAI 兼容”/);
    assert.match(clientSource, /endpointInput/);
    assert.match(clientSource, /keyInput/);
    assert.match(clientSource, /reasoningEffort/);
    assert.match(clientSource, /save-api-key/);
    assert.doesNotMatch(clientSource, /modelSelect|fetchModelsButton|models-detailed|callModelsRpc/);
    assert.doesNotMatch(clientSource, /temperatureInput|proxyInput|streamInput/);
    assert.doesNotMatch(clientSource, /systemProxy/);
});

test('the client never uses host-private settings, storage or page DOM', () => {
    assert.doesNotMatch(clientSource, /window\.electron/);
    assert.doesNotMatch(clientSource, /getSettings|saveSettings/);
    assert.doesNotMatch(clientSource, /aiClientSettings|localStorage/);
    assert.doesNotMatch(clientSource, /location\.reload/);
    assert.doesNotMatch(clientSource, /MutationObserver|data-workbuddy-ai/);
});

test('the main process never changes the default Electron session or a bridge route', () => {
    assert.doesNotMatch(mainSource, /createUpstreamFetch|readBridgeToken|bridgeEndpoint|bridgeToken/);
    assert.doesNotMatch(mainSource, /defaultSession|setProxy|closeAllConnections/);
    assert.doesNotMatch(serverSource, /readBridgeToken|\/bridge\//);
});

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

test('the mod panel uses Folia settings-card, row, field and accent tokens', () => {
    const style = clientSource.slice(clientSource.indexOf('const STYLE = `'), clientSource.indexOf('const element ='));
    assert.match(style, /\.group-title/);
    assert.match(style, /\.card \{[\s\S]*?border-radius: 12px;[\s\S]*?var\(--wb-card\)/);
    assert.match(style, /\.row \{[\s\S]*?min-height: 56px;/);
    assert.match(style, /button\.primary \{[\s\S]*?background: var\(--wb-accent\)/);
    assert.match(style, /\.status-dot/);
    assert.doesNotMatch(style, /background: #2563eb/);
});
