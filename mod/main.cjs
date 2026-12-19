'use strict';

// main.cjs
// Folium main entry shared by the official desktop app and the Android build with embedded Node.

const path = require('node:path');
const {
    ProviderError,
    SITE_DEFS,
    WorkBuddyProvider,
    normalizeConfig,
} = require('./src/provider.cjs');
const { startGatewayServer } = require('./src/server.cjs');

let electronModule = null;
try {
    electronModule = require('electron');
} catch {
    electronModule = null;
}

module.exports = async function activate(api) {
    globalThis.__workBuddyBridgeLog = api.log;
    const saved = await api.storage.get('config');
    let config = normalizeConfig(saved);
    await api.storage.set('config', config);
    let gateway = null;
    let disposing = false;

    const readConfig = () => ({ ...config });
    const provider = new WorkBuddyProvider({
        api,
        readConfig,
        vendorFile: path.join(__dirname, 'vendor', 'workbuddy.mjs'),
        onLoginState: (record) => api.rpc.send('login-state', record),
    });
    await provider.init();

    const startGateway = async () => {
        gateway = await startGatewayServer({
            provider,
            readConfig,
            readToken: () => config.token,
            preferredPort: config.port,
            onError: (error) => {
                api.log.warn('[workbuddy-bridge] 本机网关请求失败', {
                    code: error?.code,
                    message: error?.message,
                });
            },
        });
    };

    await startGateway();

    const status = async () => {
        const auth = await provider.accountStatus(config.site);
        const timing = provider.lastChatTiming ? { ...provider.lastChatTiming } : null;
        const testTiming = provider.lastTestTiming ? { ...provider.lastTestTiming } : null;
        return {
            version: api.manifest.version,
            site: config.site,
            siteName: SITE_DEFS[config.site].name,
            authMode: config.authMode,
            reasoningEffort: config.reasoningEffort,
            requestedPort: config.port,
            port: gateway?.port || 0,
            endpoint: gateway?.url || '',
            localKey: config.token,
            apiKeyUrl: SITE_DEFS[config.site].apiKeyUrl,
            auth,
            runtime: {
                platform: process.platform,
                node: process.version,
                folium: api.host?.folium || null,
                folia: api.host?.folia || '',
            },
            lastChatTiming: timing,
            lastTestTiming: testTiming,
        };
    };

    api.rpc.handle('status', status);
    api.rpc.handle('update-config', async (patch) => {
        const input = patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {};
        const candidate = { ...config };
        if (Object.hasOwn(input, 'site')) candidate.site = input.site;
        if (Object.hasOwn(input, 'authMode')) candidate.authMode = input.authMode;
        if (Object.hasOwn(input, 'reasoningEffort')) candidate.reasoningEffort = input.reasoningEffort;
        if (Object.hasOwn(input, 'port')) candidate.port = input.port;
        const next = normalizeConfig(candidate, config.token);
        const portChanged = next.port !== config.port;
        config = next;
        await api.storage.set('config', config);
        if (portChanged || !gateway) {
            const old = gateway;
            gateway = null;
            if (old) await old.close();
            await startGateway();
        }
        return status();
    });

    api.rpc.handle('save-api-key', async (key) => {
        await provider.saveApiKey(config.site, key);
        return status();
    });
    api.rpc.handle('copy-text', async (text) => {
        const value = typeof text === 'string' ? text : '';
        if (!value) return { ok: false, error: 'empty-text' };
        const clipboard = electronModule?.clipboard;
        if (!clipboard?.writeText) return { ok: false, error: 'clipboard-unavailable' };
        try {
            clipboard.writeText(value);
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error?.message || String(error) };
        }
    });
    api.rpc.handle('open-external', async (url) => {
        let parsed;
        try {
            parsed = new URL(String(url));
        } catch {
            return { ok: false, error: 'invalid-url' };
        }
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return { ok: false, error: 'unsupported-protocol' };
        }
        const opener = typeof api.shell?.openExternal === 'function'
            ? (target) => api.shell.openExternal(target)
            : electronModule?.shell?.openExternal
                ? (target) => electronModule.shell.openExternal(target)
                : null;
        if (!opener) return { ok: false, error: 'external-opener-unavailable' };
        try {
            await opener(parsed.href);
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error?.message || String(error) };
        }
    });
    api.rpc.handle('external-open-ready', async () => ({
        ready: typeof api.shell?.openExternal === 'function'
            || typeof electronModule?.shell?.openExternal === 'function',
    }));
    api.rpc.handle('logout', async () => {
        await provider.clearOAuth(config.site);
        return status();
    });
    api.rpc.handle('start-login', async () => provider.startLogin(config.site));
    api.rpc.handle('login-status', async (loginId) => provider.getLoginStatus(loginId));
    api.rpc.handle('current-login', async () => provider.getCurrentLogin(config.site));
    api.rpc.handle('cancel-login', async (loginId) => ({
        cancelled: provider.cancelLogin(loginId),
    }));
    api.rpc.handle('test', async () => provider.test(config.site));
    api.rpc.handle('rotate-token', async () => {
        config = normalizeConfig({
            ...config,
            token: '',
        }, '');
        await api.storage.set('config', config);
        return status();
    });

    const dispose = async () => {
        if (disposing) return;
        disposing = true;
        provider.dispose();
        const active = gateway;
        gateway = null;
        if (active) await active.close();
    };

    api.onBeforeUnload?.(dispose);
    return dispose;
};
