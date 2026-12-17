'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const clientUrl = `${pathToFileURL(path.join(__dirname, '..', 'client.mjs')).href}?test=takeover`;

test('native takeover snapshots, points Folia at the private bridge and restores non-secret settings', async () => {
    const { createNativeTakeover } = await import(clientUrl);
    const settings = {
        AI_PROVIDER_PRESET: 'google',
        AI_PROVIDER: 'gemini',
        OPENAI_API_URL: 'https://old.example.test/v1',
        OPENAI_API_MODEL: 'old-model',
        OPENAI_API_TEMPERATURE: '0.9',
        OPENAI_API_STREAM: true,
        USE_SYSTEM_PROXY_FOR_AI: true,
        OPENAI_API_KEY: 'original-secret-not-readable-by-mods',
    };
    const writes = [];
    const bridge = {
        async getSettings() {
            return { ...settings };
        },
        async saveSettings(key, value) {
            writes.push([key, value]);
            settings[key] = value;
        },
    };
    const stored = new Map();
    const storage = {
        async get(key) {
            return stored.get(key);
        },
        async set(key, value) {
            stored.set(key, structuredClone(value));
        },
        async delete(key) {
            stored.delete(key);
        },
    };
    const status = {
        bridgeEndpoint: 'http://127.0.0.1:17891/bridge/private-token-12345678901234567890/v1',
        localKey: 'gateway-token-12345678901234567890',
        model: 'deepseek-v4.1-flash',
        temperature: 0.2,
        stream: false,
        systemProxy: true,
    };
    const takeover = createNativeTakeover(
        { storage, rpc: { call: async () => status } },
        { bridge, document: null },
    );

    assert.deepEqual(await takeover.sync(), { ok: true, kind: 'electron', reloading: false });
    assert.equal(settings.AI_PROVIDER_PRESET, 'custom');
    assert.equal(settings.AI_PROVIDER, 'openai');
    assert.equal(settings.OPENAI_API_URL, status.bridgeEndpoint);
    assert.equal(settings.OPENAI_API_KEY, status.localKey);
    assert.equal(settings.OPENAI_API_MODEL, 'deepseek-v4.1-flash');
    assert.equal(settings.OPENAI_API_TEMPERATURE, '0.2');
    assert.equal(settings.OPENAI_API_STREAM, false);
    assert.equal(settings.USE_SYSTEM_PROXY_FOR_AI, false);
    assert.ok(
        writes.findIndex(([key]) => key === 'OPENAI_API_URL')
        < writes.findIndex(([key]) => key === 'OPENAI_API_KEY'),
        '密钥必须保存在新的本机地址之后，才能通过 Folia 的端点绑定校验',
    );
    assert.equal(stored.size, 1);

    await takeover.dispose();
    assert.equal(settings.AI_PROVIDER_PRESET, 'google');
    assert.equal(settings.AI_PROVIDER, 'gemini');
    assert.equal(settings.OPENAI_API_URL, 'https://old.example.test/v1');
    assert.equal(settings.OPENAI_API_MODEL, 'old-model');
    assert.equal(settings.OPENAI_API_TEMPERATURE, '0.9');
    assert.equal(settings.OPENAI_API_STREAM, true);
    assert.equal(settings.USE_SYSTEM_PROXY_FOR_AI, true);
    assert.equal(settings.OPENAI_API_KEY, status.localKey);
    assert.equal(stored.size, 0);
});

test('native takeover leaves Folia untouched when the host bridge is unavailable', async () => {
    const { createNativeTakeover } = await import(`${clientUrl}-unavailable`);
    const stored = new Map();
    const takeover = createNativeTakeover(
        {
            storage: {
                get: async (key) => stored.get(key),
                set: async (key, value) => stored.set(key, value),
                delete: async (key) => stored.delete(key),
            },
            rpc: { call: async () => ({}) },
        },
        { bridge: null, document: null },
    );
    const result = await takeover.sync();
    assert.equal(result.ok, false);
    assert.equal(result.unavailable, true);
    assert.equal(stored.size, 0);
    await takeover.dispose();
});

test('native takeover migrates the previous snapshot before replacing managed settings', async () => {
    const { createNativeTakeover } = await import(`${clientUrl}-migration`);
    const settings = {
        AI_PROVIDER_PRESET: 'custom',
        AI_PROVIDER: 'openai',
        OPENAI_API_URL: 'http://127.0.0.1:17891/bridge/old/v1',
        OPENAI_API_MODEL: 'old-managed-model',
        OPENAI_API_TEMPERATURE: '0.2',
        OPENAI_API_STREAM: false,
        USE_SYSTEM_PROXY_FOR_AI: false,
    };
    let reads = 0;
    const bridge = {
        async getSettings() {
            reads += 1;
            return { ...settings };
        },
        async saveSettings(key, value) {
            settings[key] = value;
        },
    };
    const stored = new Map([
        ['native-ai-snapshot-v1', {
            version: 1,
            settings: {
                AI_PROVIDER_PRESET: 'google',
                AI_PROVIDER: 'gemini',
                OPENAI_API_URL: 'https://original.example.test/v1',
                OPENAI_API_MODEL: 'original-model',
                OPENAI_API_TEMPERATURE: '1.1',
                OPENAI_API_STREAM: true,
                USE_SYSTEM_PROXY_FOR_AI: true,
            },
        }],
    ]);
    const storage = {
        get: async (key) => stored.get(key),
        set: async (key, value) => stored.set(key, structuredClone(value)),
        delete: async (key) => stored.delete(key),
    };
    const status = {
        bridgeEndpoint: 'http://127.0.0.1:17891/bridge/private-token-12345678901234567890/v1',
        localKey: 'gateway-token-12345678901234567890',
        model: 'deepseek-v4.1-flash',
        temperature: 0.4,
        stream: true,
    };
    const takeover = createNativeTakeover(
        { storage, rpc: { call: async () => status } },
        { bridge, document: null },
    );

    assert.equal((await takeover.sync(status)).ok, true);
    assert.equal(reads, 0, '升级后不应把已接管的设置误当成原始设置');
    assert.equal(settings.OPENAI_API_MODEL, 'deepseek-v4.1-flash');
    assert.equal(stored.has('native-ai-snapshot-v1'), false);
    assert.equal(stored.get('native-ai-snapshot-v2').settings.OPENAI_API_MODEL, 'original-model');

    await takeover.dispose();
    assert.equal(settings.AI_PROVIDER_PRESET, 'google');
    assert.equal(settings.OPENAI_API_URL, 'https://original.example.test/v1');
    assert.equal(settings.OPENAI_API_MODEL, 'original-model');
    assert.equal(settings.OPENAI_API_TEMPERATURE, '1.1');
    assert.equal(settings.OPENAI_API_STREAM, true);
    assert.equal(settings.USE_SYSTEM_PROXY_FOR_AI, true);
    assert.equal(stored.size, 0);
});

test('Android takeover writes Folia local AI settings, reloads once, and restores the original data', async () => {
    const { createNativeTakeover } = await import(`${clientUrl}-android`);
    const original = JSON.stringify({
        provider: 'gemini',
        geminiApiKey: 'old-gemini-key',
        openaiApiKey: '',
        openaiApiUrl: '',
        openaiApiModel: 'old-model',
        openaiTemperature: '0.9',
        openaiStream: true,
    });
    const local = new Map([['folia.aiClientSettings.v1', original]]);
    const androidStore = {
        getItem: (key) => local.has(key) ? local.get(key) : null,
        setItem: (key, value) => local.set(key, String(value)),
        removeItem: (key) => local.delete(key),
    };
    const stored = new Map();
    const storage = {
        get: async (key) => stored.get(key),
        set: async (key, value) => stored.set(key, structuredClone(value)),
        delete: async (key) => stored.delete(key),
    };
    const status = {
        bridgeEndpoint: 'http://127.0.0.1:17891/bridge/private-token-12345678901234567890/v1',
        localKey: 'gateway-token-12345678901234567890',
        model: 'deepseek-v4.1-flash',
        temperature: 0.2,
        stream: false,
    };
    let reloads = 0;
    const takeover = createNativeTakeover(
        { storage, rpc: { call: async () => status } },
        {
            bridge: null,
            document: null,
            androidStore,
            reload: () => {
                reloads += 1;
            },
        },
    );

    assert.deepEqual(await takeover.sync(status), {
        ok: true,
        kind: 'android-local',
        reloading: true,
    });
    assert.deepEqual(JSON.parse(local.get('folia.aiClientSettings.v1')), {
        provider: 'openai',
        geminiApiKey: '',
        openaiApiKey: status.localKey,
        openaiApiUrl: status.bridgeEndpoint,
        openaiApiModel: status.model,
        openaiTemperature: '0.2',
        openaiStream: false,
    });
    assert.equal(reloads, 1);

    assert.deepEqual(await takeover.sync(status), {
        ok: true,
        kind: 'android-local',
        reloading: false,
    });
    assert.equal(reloads, 1, '同一配置不应重复刷新页面');

    await takeover.dispose();
    assert.equal(local.get('folia.aiClientSettings.v1'), original);
    assert.equal(reloads, 2, '停用模组后需要刷新页面才能恢复内存中的 AI store');
    assert.equal(stored.size, 0);
});

test('Android takeover detects the host from androidBridge when Capacitor is not exposed', async () => {
    const { createNativeTakeover } = await import(`${clientUrl}-android-bridge`);
    const original = JSON.stringify({ provider: 'gemini', geminiApiKey: 'old-key' });
    const local = new Map([['folia.aiClientSettings.v1', original]]);
    const localStorage = {
        getItem: (key) => local.has(key) ? local.get(key) : null,
        setItem: (key, value) => local.set(key, String(value)),
        removeItem: (key) => local.delete(key),
    };
    const stored = new Map();
    const storage = {
        get: async (key) => stored.get(key),
        set: async (key, value) => stored.set(key, structuredClone(value)),
        delete: async (key) => stored.delete(key),
    };
    const status = {
        bridgeEndpoint: 'http://127.0.0.1:17891/bridge/private-token-12345678901234567890/v1',
        localKey: 'gateway-token-12345678901234567890',
        model: 'deepseek-v4.1-flash',
        temperature: 0.2,
        stream: false,
    };
    let reloads = 0;
    const takeover = createNativeTakeover(
        { storage, rpc: { call: async () => status } },
        {
            bridge: null,
            document: null,
            window: { androidBridge: {}, localStorage },
            reload: () => {
                reloads += 1;
            },
        },
    );

    assert.deepEqual(await takeover.sync(status), {
        ok: true,
        kind: 'android-local',
        reloading: true,
    });
    assert.equal(JSON.parse(local.get('folia.aiClientSettings.v1')).openaiApiModel, status.model);
    assert.equal(reloads, 1);
    await takeover.dispose();
    assert.equal(local.get('folia.aiClientSettings.v1'), original);
});

test('native takeover locks the AI page without retriggering its own mutations', async () => {
    const { createNativeTakeover } = await import(`${clientUrl}-dom`);
    const observers = new Set();
    let mutationCount = 0;
    const notifyMutation = () => {
        mutationCount += 1;
        if (mutationCount > 5000) throw new Error('DOM 锁定发生自触发循环');
        for (const observer of [...observers]) observer.callback([]);
    };

    class FakeMutationObserver {
        constructor(callback) {
            this.callback = callback;
            this.root = null;
        }

        observe(root) {
            this.root = root;
            observers.add(this);
        }

        disconnect() {
            this.root = null;
            observers.delete(this);
        }
    }

    class FakeElement {
        constructor(tagName, document) {
            this.tagName = tagName.toUpperCase();
            this.ownerDocument = document;
            this.children = [];
            this.parentElement = null;
            this.attributes = new Map();
            this.className = '';
            this._textContent = '';
        }

        get textContent() {
            return this._textContent;
        }

        set textContent(value) {
            const text = String(value);
            if (this._textContent === text) return;
            this._textContent = text;
            notifyMutation();
        }

        get classList() {
            const names = () => this.className.split(/\s+/).filter(Boolean);
            return { contains: (name) => names().includes(name) };
        }

        setAttribute(name, value) {
            const text = String(value);
            if (this.attributes.get(name) === text) return;
            this.attributes.set(name, text);
            notifyMutation();
        }

        getAttribute(name) {
            return this.attributes.has(name) ? this.attributes.get(name) : null;
        }

        hasAttribute(name) {
            return this.attributes.has(name);
        }

        removeAttribute(name) {
            if (!this.attributes.delete(name)) return;
            notifyMutation();
        }

        append(...nodes) {
            for (const node of nodes) {
                node.parentElement = this;
                this.children.push(node);
            }
            if (nodes.length) notifyMutation();
        }

        insertBefore(node, reference) {
            const index = this.children.indexOf(reference);
            node.parentElement = this;
            if (index < 0) this.children.push(node);
            else this.children.splice(index, 0, node);
            notifyMutation();
        }

        remove() {
            if (!this.parentElement) return;
            const index = this.parentElement.children.indexOf(this);
            if (index >= 0) this.parentElement.children.splice(index, 1);
            this.parentElement = null;
            notifyMutation();
        }

        querySelector(selector) {
            if (!selector.startsWith('.')) return null;
            const className = selector.slice(1);
            return descendants(this).find((node) => node.classList.contains(className)) || null;
        }
    }

    const descendants = (root) => {
        const result = [];
        const visit = (node) => {
            for (const child of node.children) {
                result.push(child);
                visit(child);
            }
        };
        visit(root);
        return result;
    };

    class FakeDocument {
        constructor() {
            this.documentElement = new FakeElement('html', this);
            this.head = new FakeElement('head', this);
            this.body = new FakeElement('body', this);
            this.documentElement.children.push(this.head, this.body);
            this.head.parentElement = this.documentElement;
            this.body.parentElement = this.documentElement;
            this.documentElement.lang = 'zh-CN';
            this.defaultView = {
                navigator: { language: 'zh-CN' },
                MutationObserver: FakeMutationObserver,
            };
        }

        createElement(tagName) {
            return new FakeElement(tagName, this);
        }

        querySelector(selector) {
            return this.querySelectorAll(selector)[0] || null;
        }

        querySelectorAll(selector) {
            const nodes = [this.documentElement, ...descendants(this.documentElement)];
            if (selector === 'style[data-workbuddy-ai-lock-style]') {
                return nodes.filter((node) => node.tagName === 'STYLE'
                    && node.hasAttribute('data-workbuddy-ai-lock-style'));
            }
            if (selector === 'section[data-settings-anchor="electronSettings"]') {
                return nodes.filter((node) => node.tagName === 'SECTION'
                    && node.getAttribute('data-settings-anchor') === 'electronSettings');
            }
            if (selector === '[data-workbuddy-ai-disabled]') {
                return nodes.filter((node) => node.hasAttribute('data-workbuddy-ai-disabled'));
            }
            if (selector === '[data-workbuddy-ai-lock]') {
                return nodes.filter((node) => node.hasAttribute('data-workbuddy-ai-lock'));
            }
            if (selector === 'section[data-workbuddy-ai-takeover]') {
                return nodes.filter((node) => node.tagName === 'SECTION'
                    && node.hasAttribute('data-workbuddy-ai-takeover'));
            }
            return [];
        }
    }

    const doc = new FakeDocument();
    const section = doc.createElement('section');
    section.setAttribute('data-settings-anchor', 'electronSettings');
    const card = doc.createElement('div');
    card.className = 'st-card';
    section.append(card);
    doc.body.append(section);

    const bridge = {
        getSettings: async () => ({ OPENAI_API_URL: 'https://old.example.test/v1' }),
        saveSettings: async () => undefined,
    };
    const stored = new Map();
    const storage = {
        get: async (key) => stored.get(key),
        set: async (key, value) => stored.set(key, structuredClone(value)),
        delete: async (key) => stored.delete(key),
    };
    const status = {
        bridgeEndpoint: 'http://127.0.0.1:17891/bridge/private-token-12345678901234567890/v1',
        localKey: 'gateway-token-12345678901234567890',
        model: 'deepseek-v4.1-flash',
        temperature: 0.2,
        stream: false,
        systemProxy: true,
    };
    const takeover = createNativeTakeover(
        { storage, rpc: { call: async () => status } },
        { bridge, document: doc },
    );

    assert.deepEqual(await takeover.sync(), { ok: true, kind: 'electron', reloading: false });
    const lock = section.querySelector('.wb-lock-title');
    assert.equal(lock.textContent, '此页已由 WorkBuddy 本机网关控制');
    assert.equal(card.getAttribute('data-workbuddy-ai-disabled'), 'true');
    assert.equal(card.hasAttribute('inert'), true);
    assert.ok(doc.querySelector('style[data-workbuddy-ai-lock-style]'));

    const beforeRepair = mutationCount;
    card.removeAttribute('inert');
    assert.equal(card.hasAttribute('inert'), true);
    assert.ok(mutationCount - beforeRepair <= 3);

    await takeover.dispose();
    assert.equal(doc.querySelector('[data-workbuddy-ai-lock]'), null);
    assert.equal(doc.querySelector('style[data-workbuddy-ai-lock-style]'), null);
    assert.equal(card.hasAttribute('data-workbuddy-ai-disabled'), false);
    assert.equal(card.hasAttribute('inert'), false);
    assert.equal(section.hasAttribute('data-workbuddy-ai-takeover'), false);

    const local = new Map([['folia.aiClientSettings.v1', JSON.stringify({ provider: 'gemini', geminiApiKey: 'old' })]]);
    const androidStore = {
        getItem: (key) => local.has(key) ? local.get(key) : null,
        setItem: (key, value) => local.set(key, String(value)),
        removeItem: (key) => local.delete(key),
    };
    const androidStored = new Map();
    let androidReloads = 0;
    const androidTakeover = createNativeTakeover(
        {
            storage: {
                get: async (key) => androidStored.get(key),
                set: async (key, value) => androidStored.set(key, structuredClone(value)),
                delete: async (key) => androidStored.delete(key),
            },
            rpc: { call: async () => status },
        },
        {
            bridge: null,
            document: doc,
            androidStore,
            reload: () => {
                androidReloads += 1;
            },
        },
    );
    assert.equal((await androidTakeover.sync(status)).ok, true);
    assert.equal(card.getAttribute('data-workbuddy-ai-disabled'), 'true');
    assert.equal(card.hasAttribute('inert'), true);
    assert.equal(section.querySelector('.wb-lock-title').textContent, '此页已由 WorkBuddy 本机网关控制');
    assert.equal(androidReloads, 1);

    await androidTakeover.dispose();
    assert.equal(doc.querySelector('[data-workbuddy-ai-lock]'), null);
    assert.equal(card.hasAttribute('data-workbuddy-ai-disabled'), false);
    assert.equal(card.hasAttribute('inert'), false);
    assert.equal(androidReloads, 2);
});
