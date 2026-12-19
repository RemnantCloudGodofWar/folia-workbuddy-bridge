'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const zlib = require('node:zlib');

const projectRoot = path.join(__dirname, '..');
const modRoot = path.join(projectRoot, 'mod');

const readZipEntries = (archive) => {
    const entries = new Map();
    let offset = 0;
    while (offset + 30 <= archive.length && archive.readUInt32LE(offset) === 0x04034b50) {
        const method = archive.readUInt16LE(offset + 8);
        const compressedSize = archive.readUInt32LE(offset + 18);
        const nameLength = archive.readUInt16LE(offset + 26);
        const extraLength = archive.readUInt16LE(offset + 28);
        const nameStart = offset + 30;
        const dataStart = nameStart + nameLength + extraLength;
        const name = archive.subarray(nameStart, nameStart + nameLength).toString('utf8');
        const payload = archive.subarray(dataStart, dataStart + compressedSize);
        entries.set(name, method === 8 ? zlib.inflateRawSync(payload) : Buffer.from(payload));
        offset = dataStart + compressedSize;
    }
    return entries;
};

test('manifest targets Folium 2 and the client declares every secret it uses', async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(modRoot, 'mod.json'), 'utf8'));
    assert.equal(manifest.folium, 2);
    assert.match(manifest.id, /^[a-z0-9][a-z0-9-]*$/);
    assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
    assert.equal(manifest.main, 'main.cjs');
    assert.equal(manifest.client, 'client.mjs');
    assert.deepEqual(manifest.permissions, ['filesystem.data']);
    assert.equal(manifest.folia, '>=0.8.4');
    assert.equal(manifest.repository, 'https://github.com/RemnantCloudGodofWar/folia-workbuddy-bridge');
    assert.equal(manifest.bugs, 'https://github.com/RemnantCloudGodofWar/folia-workbuddy-bridge/issues');
    assert.equal(fs.statSync(path.join(modRoot, manifest.main)).isFile(), true);
    assert.equal(fs.statSync(path.join(modRoot, manifest.client)).isFile(), true);

    let registered = null;
    const folium = {
        registries: {
            settingsSections: {
                register(section) {
                    registered = section;
                    return section;
                },
            },
        },
    };
    const client = await import(`${pathToFileURL(path.join(modRoot, manifest.client)).href}?test=manifest`);
    assert.equal(typeof client.default, 'function');
    client.default(folium);

    assert.ok(registered);
    assert.equal(registered.id, 'gateway');
    const settings = registered.settings;
    assert.deepEqual(
        settings.filter((setting) => setting.type === 'secret').map((setting) => setting.key).sort(),
        ['sessionAi', 'sessionCn'],
    );
    for (const key of ['site', 'authMode', 'reasoningEffort', 'port']) {
        assert.ok(settings.some((setting) => setting.key === key && setting.type !== 'secret'));
    }
    for (const key of ['model', 'temperature', 'stream', 'systemProxy']) {
        assert.equal(settings.some((setting) => setting.key === key), false);
    }
    assert.equal(typeof registered.settingsPanel, 'function');
});

test('pack uses versioned entries so a running host cannot keep an older client or main module', () => {
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
    const target = path.join(os.tmpdir(), `folia-workbuddy-bridge-pack-test-${process.pid}-${Date.now()}.zip`);
    try {
        execFileSync(process.execPath, [path.join(projectRoot, 'scripts', 'pack.mjs'), target], {
            cwd: projectRoot,
            stdio: 'pipe',
        });
        const entries = readZipEntries(fs.readFileSync(target));
        const manifest = JSON.parse(entries.get('mod.json').toString('utf8'));
        assert.equal(manifest.client, `client-${packageJson.version}.mjs`);
        assert.equal(manifest.main, `main-${packageJson.version}.cjs`);
        assert.equal(entries.has(`client-${packageJson.version}.mjs`), true);
        assert.equal(entries.has(`main-${packageJson.version}.cjs`), true);
        assert.equal(entries.has('client.mjs'), false);
        assert.equal(entries.has('main.cjs'), false);
    } finally {
        fs.rmSync(target, { force: true });
    }
});
