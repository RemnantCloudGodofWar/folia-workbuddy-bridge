'use strict';

// src/upstream-fetch.cjs
// Routes WorkBuddy requests through Electron's Chromium network stack when the mod asks for the
// system proxy. Without the toggle every request stays on Node's built-in fetch.

const createUpstreamFetch = ({
    getElectron,
    readConfig,
    baseFetch = (input, init) => globalThis.fetch(input, init),
}) => {
    let prepared = false;
    let preparing = null;

    const prepareSystemProxy = async (session) => {
        if (prepared || typeof session?.setProxy !== 'function') return;
        if (!preparing) {
            preparing = (async () => {
                await session.setProxy({ mode: 'system' });
                await session.forceReloadProxyConfig?.();
                await session.closeAllConnections?.();
                prepared = true;
            })().finally(() => {
                preparing = null;
            });
        }
        await preparing;
    };

    return async (input, init) => {
        const config = readConfig();
        if (!config?.systemProxy) {
            return baseFetch(input, init);
        }

        let electron;
        try {
            electron = getElectron?.();
        } catch {
            electron = null;
        }
        const session = electron?.session?.defaultSession;
        const net = electron?.net;
        if (!session?.fetch && typeof net?.fetch !== 'function') {
            return baseFetch(input, init);
        }

        await prepareSystemProxy(session);
        if (typeof session?.fetch === 'function') {
            return session.fetch(input, init);
        }
        return net.fetch(input, init);
    };
};

module.exports = { createUpstreamFetch };
