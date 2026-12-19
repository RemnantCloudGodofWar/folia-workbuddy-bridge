// client.mjs
// Settings UI for the WorkBuddy loopback gateway. The mod never reads or writes Folia's native AI
// settings, never touches the host page DOM and never stores a user-provided API key.

const TEXT = {
    'zh-CN': {
        section: 'WorkBuddy 本机网关',
        sectionDesc: '登录 WorkBuddy 后，在 Folia 的 AI 服务中手动填写本机地址和网关密钥。',
        server: '本机网关',
        serverHint: '只监听 127.0.0.1，不会修改 Folia 的任何设置。',
        running: '运行中',
        stopped: '未运行',
        endpoint: '兼容接口地址',
        endpointHint: '在 Folia 的“AI 服务 → OpenAI 兼容”中填写这个地址。',
        gatewayKey: '网关密钥',
        gatewayKeyHint: '在 Folia 的 AI 服务中作为 API Key 填写；本机网关只接受这个密钥。',
        copy: '复制',
        rotate: '重新生成',
        copied: '已复制',
        manualTitle: '手动接入 Folia',
        manualDetail: '打开 Folia 的“AI 服务 → OpenAI 兼容”，填写上面的接口地址和网关密钥。模型、温度、流式传输和系统代理均在 Folia 原页面设置。',
        config: 'WorkBuddy 连接方式',
        site: '站点',
        cn: 'WorkBuddy 中国版',
        ai: 'WorkBuddy 国际版',
        authMode: '认证方式',
        accountMode: '浏览器账号',
        apiMode: 'WorkBuddy API Key',
        openMode: '登录设备',
        pcMode: '电脑端：自动打开系统浏览器',
        mobileMode: '手机端：复制链接后用本机浏览器打开',
        port: '本机端口',
        portHint: '修改端口并应用后会重启本机网关；仅监听本机地址。',
        reasoning: '思考强度',
        reasoningHint: '关闭＝不做推理，首字最快（等同直连 API，默认）。调高会明显变慢。',
        effortOff: '关闭（最快）',
        effortAuto: '跟随模型默认',
        effortLow: '低',
        effortHigh: '高',
        effortMax: '最大',
        apply: '应用设置',
        applied: '设置已应用',
        account: 'WorkBuddy 账号',
        banRisk: '可能导致账号封禁风险，后果由使用者自行承担。',
        mobileCompat: '手机端仅保证兼容 whycfawa-folia-android，其他移动版兼容性未知。',
        loggedIn: '已登录',
        notLoggedIn: '未登录',
        login: '浏览器登录',
        loginOpening: '正在创建登录会话…',
        loginPending: '等待浏览器完成登录…',
        openLogin: '用系统浏览器打开',
        copyLogin: '复制登录链接',
        loginCopied: '登录链接已复制，请粘贴到本机浏览器打开。',
        externalOpened: '已交给系统浏览器打开。',
        externalFailed: '系统浏览器未打开，请复制登录链接手动打开。',
        cancelLogin: '取消登录',
        logout: '退出登录',
        loginDone: '登录成功',
        loginFailed: '登录失败',
        apiTitle: 'WorkBuddy API Key',
        apiKeyLabel: 'API Key',
        apiHint: '仅保存在本次运行的内存中，重启 Folia 或停用模组后需重新填写；不会写入模组存储。',
        apiPlaceholder: '粘贴 WorkBuddy API Key',
        saveKey: '保存到本次运行',
        clearKey: '清除',
        keyPage: '打开 WorkBuddy 密钥页面',
        test: '测试 WorkBuddy 连接',
        testing: '正在请求 WorkBuddy…',
        testHint: '会发送一条极短消息并消耗极少量额度。',
        testOk: '连接成功',
        runtime: '运行环境',
        lastRequest: '上次请求',
        upstream: '上游',
        body: '正文',
        total: '总计',
        applyFailed: '操作失败',
        loginWindowBlocked: '系统浏览器未打开，请点击“用系统浏览器打开”或复制链接。',
        androidOpen: '请复制链接，在本机浏览器打开完成登录。',
    },
    en: {
        section: 'WorkBuddy local gateway',
        sectionDesc: 'Sign in to WorkBuddy, then enter the local endpoint and gateway key in Folia AI settings.',
        server: 'Local gateway',
        serverHint: 'Listens on 127.0.0.1 only and never changes Folia settings.',
        running: 'Running',
        stopped: 'Stopped',
        endpoint: 'Compatible endpoint',
        endpointHint: 'Enter this address under Folia AI settings → OpenAI compatible.',
        gatewayKey: 'Gateway key',
        gatewayKeyHint: 'Use this as the API key in Folia AI settings. The local gateway accepts only this key.',
        copy: 'Copy',
        rotate: 'Regenerate',
        copied: 'Copied',
        manualTitle: 'Connect Folia manually',
        manualDetail: 'Open Folia AI settings → OpenAI compatible and enter the endpoint and gateway key above. Set the model, temperature, streaming and system proxy on Folia’s own page.',
        config: 'WorkBuddy connection',
        site: 'Site',
        cn: 'WorkBuddy China',
        ai: 'WorkBuddy International',
        authMode: 'Authentication',
        accountMode: 'Browser account',
        apiMode: 'WorkBuddy API key',
        openMode: 'Sign-in device',
        pcMode: 'PC: open the system browser automatically',
        mobileMode: 'Mobile: copy the link and open it in the local browser',
        port: 'Local port',
        portHint: 'Applying a new port restarts the local gateway. It still listens on the local address only.',
        reasoning: 'Thinking effort',
        reasoningHint: 'Off = no reasoning, fastest first token (same as a raw API call; default). Higher values can be much slower.',
        effortOff: 'Off (fastest)',
        effortAuto: 'Model default',
        effortLow: 'Low',
        effortHigh: 'High',
        effortMax: 'Max',
        apply: 'Apply settings',
        applied: 'Settings applied',
        account: 'WorkBuddy account',
        banRisk: 'Possible risk of account ban — proceed at your own risk.',
        mobileCompat: 'Mobile is only guaranteed compatible with whycfawa-folia-android; other mobile builds are untested.',
        loggedIn: 'Signed in',
        notLoggedIn: 'Not signed in',
        login: 'Sign in with browser',
        loginOpening: 'Creating sign-in session…',
        loginPending: 'Waiting for the browser to finish sign-in…',
        openLogin: 'Open in system browser',
        copyLogin: 'Copy sign-in link',
        loginCopied: 'Sign-in link copied. Paste it into the local browser.',
        externalOpened: 'Opened in the system browser.',
        externalFailed: 'The system browser did not open. Copy the link and open it manually.',
        cancelLogin: 'Cancel sign-in',
        logout: 'Sign out',
        loginDone: 'Signed in',
        loginFailed: 'Sign-in failed',
        apiTitle: 'WorkBuddy API key',
        apiKeyLabel: 'API key',
        apiHint: 'Kept in memory for this run only. It is cleared when Folia restarts or the mod is disabled and is never written to mod storage.',
        apiPlaceholder: 'Paste a WorkBuddy API key',
        saveKey: 'Use for this run',
        clearKey: 'Clear',
        keyPage: 'Open WorkBuddy key page',
        test: 'Test WorkBuddy connection',
        testing: 'Contacting WorkBuddy…',
        testHint: 'Sends one very short message and consumes a small amount of quota.',
        testOk: 'Connection succeeded',
        runtime: 'Runtime',
        lastRequest: 'Last request',
        upstream: 'upstream',
        body: 'body',
        total: 'total',
        applyFailed: 'Operation failed',
        loginWindowBlocked: 'The system browser did not open. Use “Open in system browser” or copy the link.',
        androidOpen: 'Copy the link and open it in the local browser to finish signing in.',
    },
};

const STYLE = `
[data-wb-panel] {
    --wb-card: var(--st-card, var(--folium-card, transparent));
    --wb-t1: var(--st-t1, inherit);
    --wb-t2: var(--st-t2, color-mix(in srgb, currentColor 62%, transparent));
    --wb-t3: var(--st-t3, color-mix(in srgb, currentColor 42%, transparent));
    --wb-line: var(--st-line, color-mix(in srgb, currentColor 8%, transparent));
    --wb-fill: var(--st-fill, color-mix(in srgb, currentColor 7%, transparent));
    --wb-fill2: var(--st-fill2, color-mix(in srgb, currentColor 12%, transparent));
    --wb-accent: var(--st-accent, #f97316);
    --wb-on-accent: var(--st-on-accent, #ffffff);
    --wb-ok: var(--st-ok, #1e9a5c);
    --wb-warn: var(--st-warn, #b97a10);
    --wb-err: var(--st-err, #d04444);
    display: flex;
    flex-direction: column;
    gap: 28px;
    color: var(--wb-t1);
    font-family: inherit;
    font-size: 13px;
    line-height: 20px;
}
[data-wb-panel] * { box-sizing: border-box; }
[data-wb-panel] .group { display: flex; flex-direction: column; min-width: 0; }
[data-wb-panel] .group-title {
    margin: 0 4px 8px;
    color: var(--wb-t2);
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
}
[data-wb-panel] .card {
    overflow: hidden;
    border-radius: 12px;
    background: var(--wb-card);
    box-shadow: 0 0 0 1px var(--wb-line);
}
[data-wb-panel] .row {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 24px;
    min-height: 56px;
    padding: 10px 16px;
}
[data-wb-panel] .row + .row { box-shadow: inset 0 1px var(--wb-line); }
[data-wb-panel] .row.actions { justify-content: flex-end; }
[data-wb-panel] .row-label { flex: 1 1 auto; min-width: 0; }
[data-wb-panel] .row-title { color: var(--wb-t1); font-weight: 500; }
[data-wb-panel] .row-hint {
    margin-top: 2px;
    color: var(--wb-t3);
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .controls {
    display: flex;
    flex: 0 0 auto;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
}
[data-wb-panel] input,
[data-wb-panel] select {
    min-width: 168px;
    height: 34px;
    padding: 0 10px;
    color: var(--wb-t1);
    background: var(--wb-fill);
    border: 1px solid var(--wb-line);
    border-radius: 8px;
    font: inherit;
    outline: none;
}
[data-wb-panel] input:focus,
[data-wb-panel] select:focus { border-color: var(--wb-accent); }
[data-wb-panel] input[readonly] { color: var(--wb-t2); }
[data-wb-panel] button {
    min-height: 34px;
    padding: 0 12px;
    color: var(--wb-t1);
    background: var(--wb-fill2);
    border: 0;
    border-radius: 8px;
    font: inherit;
    cursor: pointer;
}
[data-wb-panel] button:hover { background: var(--wb-fill); }
[data-wb-panel] button:disabled { opacity: .5; cursor: default; }
[data-wb-panel] button.primary {
    color: var(--wb-on-accent);
    background: var(--wb-accent);
}
[data-wb-panel] .status-value {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: var(--wb-t2);
}
[data-wb-panel] .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: var(--wb-t3);
}
[data-wb-panel] .status-dot.on { background: var(--wb-ok); }
[data-wb-panel] .notice {
    display: flex;
    flex-basis: 100%;
    align-items: flex-start;
    gap: 8px;
    color: var(--wb-t2);
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .notice-dot {
    flex: 0 0 auto;
    width: 6px;
    height: 6px;
    margin-top: 6px;
    border-radius: 999px;
    background: var(--wb-warn);
}
[data-wb-panel] .account-notice {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
[data-wb-panel] .account-notice .warn { color: var(--wb-warn); }
[data-wb-panel] .account-notice .muted { color: var(--wb-t2); }
[data-wb-panel] .feedback {
    flex-basis: 100%;
    color: var(--wb-t2);
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .feedback.ok { color: var(--wb-ok); }
[data-wb-panel] .feedback.bad { color: var(--wb-err); }
[data-wb-panel] .feedback.working { color: var(--wb-warn); }
[data-wb-panel] .runtime { color: var(--wb-t3); font-size: 12px; line-height: 18px; padding: 0 4px; }
[data-wb-panel] .hidden { display: none !important; }
`;

const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

function activate(folium) {
    const section = folium.registries.settingsSections.register({
        id: 'gateway',
        label: { 'zh-CN': TEXT['zh-CN'].section, en: TEXT.en.section },
        description: { 'zh-CN': TEXT['zh-CN'].sectionDesc, en: TEXT.en.sectionDesc },
        settings: [
            {
                key: 'site',
                type: 'select',
                label: { 'zh-CN': TEXT['zh-CN'].site, en: TEXT.en.site },
                options: [
                    { value: 'workbuddy', label: { 'zh-CN': TEXT['zh-CN'].cn, en: TEXT.en.cn } },
                    { value: 'workbuddy-ai', label: { 'zh-CN': TEXT['zh-CN'].ai, en: TEXT.en.ai } },
                ],
                defaultValue: 'workbuddy',
            },
            {
                key: 'authMode',
                type: 'select',
                label: { 'zh-CN': TEXT['zh-CN'].authMode, en: TEXT.en.authMode },
                options: [
                    { value: 'account', label: { 'zh-CN': TEXT['zh-CN'].accountMode, en: TEXT.en.accountMode } },
                    { value: 'apiKey', label: { 'zh-CN': TEXT['zh-CN'].apiMode, en: TEXT.en.apiMode } },
                ],
                defaultValue: 'account',
            },
            {
                key: 'reasoningEffort',
                type: 'select',
                label: { 'zh-CN': TEXT['zh-CN'].reasoning, en: TEXT.en.reasoning },
                options: [
                    { value: 'off', label: { 'zh-CN': TEXT['zh-CN'].effortOff, en: TEXT.en.effortOff } },
                    { value: 'auto', label: { 'zh-CN': TEXT['zh-CN'].effortAuto, en: TEXT.en.effortAuto } },
                    { value: 'low', label: { 'zh-CN': TEXT['zh-CN'].effortLow, en: TEXT.en.effortLow } },
                    { value: 'high', label: { 'zh-CN': TEXT['zh-CN'].effortHigh, en: TEXT.en.effortHigh } },
                    { value: 'max', label: { 'zh-CN': TEXT['zh-CN'].effortMax, en: TEXT.en.effortMax } },
                ],
                defaultValue: 'off',
            },
            {
                key: 'port',
                type: 'number',
                label: { 'zh-CN': TEXT['zh-CN'].port, en: TEXT.en.port },
                min: 1024,
                max: 65535,
                step: 1,
                defaultValue: 17891,
            },
            { key: 'sessionCn', type: 'secret', label: { 'zh-CN': '中国版登录会话', en: 'China login session' } },
            { key: 'sessionAi', type: 'secret', label: { 'zh-CN': '国际版登录会话', en: 'International login session' } },
        ],
        settingsPanel(container, panelCtx) {
            return mountPanel(container, panelCtx, folium);
        },
    });
    void section;
    return () => {};
}

function mountPanel(container, panelCtx, folium) {
    const language = String(panelCtx.locale || '').toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    const t = (key) => TEXT[language][key] || TEXT.en[key] || key;
    const state = {
        status: null,
        login: null,
        openMode: 'auto',
        apiKeyUrl: '',
        disposed: false,
    };

    const root = element('div');
    root.dataset.wbPanel = '1';
    const style = document.createElement('style');
    style.textContent = STYLE;
    root.append(style);

    const makeGroup = (title, rows) => {
        const group = element('div', 'group');
        group.append(element('h3', 'group-title', title));
        const card = element('div', 'card');
        card.append(...rows);
        group.append(card);
        return group;
    };
    const makeRow = ({ title, hint, controls = [], below = null, className = '' }) => {
        const row = element('div', className ? `row ${className}` : 'row');
        if (title !== undefined || hint) {
            const label = element('div', 'row-label');
            if (title !== undefined) label.append(element('div', 'row-title', title));
            if (hint) label.append(element('div', 'row-hint', hint));
            row.append(label);
        }
        if (controls.length) {
            const box = element('div', 'controls');
            box.append(...controls);
            row.append(box);
        }
        if (below) {
            row.classList.add('has-below');
            row.append(below);
        }
        return row;
    };

    const serverDot = element('span', 'status-dot');
    const serverStatusText = element('span');
    const serverStatusValue = element('div', 'status-value');
    serverStatusValue.append(serverDot, serverStatusText);

    const endpointInput = document.createElement('input');
    endpointInput.type = 'text';
    endpointInput.readOnly = true;
    endpointInput.setAttribute('aria-label', t('endpoint'));
    const endpointCopy = element('button', '', t('copy'));
    endpointCopy.type = 'button';

    const keyInput = document.createElement('input');
    keyInput.readOnly = true;
    keyInput.type = 'password';
    keyInput.setAttribute('aria-label', t('gatewayKey'));
    const keyCopy = element('button', '', t('copy'));
    keyCopy.type = 'button';
    const keyRotate = element('button', '', t('rotate'));
    keyRotate.type = 'button';

    const manual = element('div', 'notice');
    const manualDot = element('span', 'notice-dot');
    manualDot.setAttribute('aria-hidden', 'true');
    const manualText = element('div');
    manualText.append(
        element('div', 'row-title', t('manualTitle')),
        element('div', 'row-hint', t('manualDetail')),
    );
    manual.append(manualDot, manualText);

    const serverGroup = makeGroup(t('server'), [
        makeRow({ title: t('server'), hint: t('serverHint'), controls: [serverStatusValue] }),
        makeRow({ title: t('endpoint'), hint: t('endpointHint'), controls: [endpointInput, endpointCopy] }),
        makeRow({ title: t('gatewayKey'), hint: t('gatewayKeyHint'), controls: [keyInput, keyCopy, keyRotate] }),
        makeRow({ below: manual }),
    ]);

    const siteSelect = document.createElement('select');
    siteSelect.setAttribute('aria-label', t('site'));
    for (const [value, key] of [['workbuddy', 'cn'], ['workbuddy-ai', 'ai']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = t(key);
        siteSelect.append(option);
    }
    const authSelect = document.createElement('select');
    authSelect.setAttribute('aria-label', t('authMode'));
    for (const [value, key] of [['account', 'accountMode'], ['apiKey', 'apiMode']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = t(key);
        authSelect.append(option);
    }
    const portInput = document.createElement('input');
    portInput.type = 'number';
    portInput.min = '1024';
    portInput.max = '65535';
    portInput.step = '1';
    portInput.setAttribute('aria-label', t('port'));
    const applyButton = element('button', 'primary', t('apply'));
    applyButton.type = 'button';

    const configGroup = makeGroup(t('config'), [
        makeRow({ title: t('site'), controls: [siteSelect] }),
        makeRow({ title: t('authMode'), controls: [authSelect] }),
        makeRow({ title: t('port'), hint: t('portHint'), controls: [portInput, applyButton] }),
    ]);

    const accountDot = element('span', 'status-dot');
    const accountStatusText = element('span', '', t('notLoggedIn'));
    const accountStatusValue = element('div', 'status-value');
    accountStatusValue.append(accountDot, accountStatusText);

    const openModeSelect = document.createElement('select');
    openModeSelect.setAttribute('aria-label', t('openMode') || 'Sign-in device');
    for (const [value, key] of [['auto', 'pcMode'], ['copy', 'mobileMode']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = t(key);
        openModeSelect.append(option);
    }
    openModeSelect.value = state.openMode;

    const loginButton = element('button', 'primary', t('login'));
    loginButton.type = 'button';
    const cancelLoginButton = element('button', '', t('cancelLogin'));
    cancelLoginButton.type = 'button';
    const logoutButton = element('button', '', t('logout'));
    logoutButton.type = 'button';
    const openLoginButton = element('button', '', t('openLogin'));
    openLoginButton.type = 'button';
    openLoginButton.classList.add('hidden');
    const copyLoginButton = element('button', '', t('copyLogin'));
    copyLoginButton.type = 'button';
    copyLoginButton.classList.add('hidden');
    const loginMessage = element('div', 'feedback hidden');
    loginMessage.setAttribute('role', 'status');
    loginMessage.setAttribute('aria-live', 'polite');
    const accountNotice = element('div', 'account-notice');
    accountNotice.append(
        element('div', 'warn', t('banRisk')),
        element('div', 'muted', t('mobileCompat')),
    );
    const accountGroup = makeGroup(t('account'), [
        makeRow({ title: t('account'), controls: [accountStatusValue] }),
        makeRow({
            title: t('openMode') || 'Sign-in device',
            controls: [openModeSelect],
        }),
        makeRow({
            controls: [loginButton, openLoginButton, copyLoginButton, cancelLoginButton, logoutButton],
            below: loginMessage,
            className: 'actions',
        }),
        makeRow({ below: accountNotice }),
    ]);

    const apiKeyInput = document.createElement('input');
    apiKeyInput.type = 'password';
    apiKeyInput.autocomplete = 'off';
    apiKeyInput.placeholder = t('apiPlaceholder');
    apiKeyInput.setAttribute('aria-label', t('apiKeyLabel'));
    const saveKeyButton = element('button', 'primary', t('saveKey'));
    saveKeyButton.type = 'button';
    const clearKeyButton = element('button', '', t('clearKey'));
    clearKeyButton.type = 'button';
    const keyPageLink = element('button', '', t('keyPage'));
    keyPageLink.type = 'button';
    keyPageLink.disabled = true;
    const apiGroup = makeGroup(t('apiTitle'), [
        makeRow({
            title: t('apiKeyLabel'),
            hint: t('apiHint'),
            controls: [apiKeyInput, saveKeyButton, clearKeyButton],
        }),
        makeRow({ controls: [keyPageLink], className: 'actions' }),
    ]);

    const effortSelect = document.createElement('select');
    effortSelect.setAttribute('aria-label', t('reasoning'));
    for (const [value, key] of [['off', 'effortOff'], ['auto', 'effortAuto'], ['low', 'effortLow'], ['high', 'effortHigh'], ['max', 'effortMax']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = t(key);
        effortSelect.append(option);
    }
    const testButton = element('button', '', t('test'));
    testButton.type = 'button';
    const testResult = element('div', 'feedback hidden');
    testResult.setAttribute('role', 'status');
    testResult.setAttribute('aria-live', 'polite');
    const reasoningGroup = makeGroup(t('reasoning'), [
        makeRow({ title: t('reasoning'), hint: t('reasoningHint'), controls: [effortSelect] }),
        makeRow({
            title: t('test'),
            hint: t('testHint'),
            controls: [testButton],
            below: testResult,
        }),
    ]);

    const runtimeLine = element('div', 'runtime');
    const timingLine = element('div', 'runtime hidden');
    timingLine.setAttribute('role', 'status');
    root.append(serverGroup, configGroup, accountGroup, apiGroup, reasoningGroup, timingLine, runtimeLine);
    container.append(root);

    const setFeedback = (node, message, kind = '') => {
        node.textContent = message;
        node.classList.remove('ok', 'bad', 'working', 'hidden');
        if (kind) node.classList.add(kind);
        if (!message) node.classList.add('hidden');
    };
    const setResult = (node, message, ok = null) => {
        setFeedback(node, message, ok === true ? 'ok' : ok === false ? 'bad' : '');
    };

    const copyValue = async (value, button) => {
        let copied = false;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
                copied = true;
            }
        } catch {
            // Fall through to execCommand for older WebViews or restricted contexts.
        }
        if (!copied) {
            const area = document.createElement('textarea');
            area.value = value;
            area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            root.append(area);
            area.select();
            try {
                copied = document.execCommand('copy');
            } catch {
                copied = false;
            }
            area.remove();
        }
        folium.ui.toast(copied ? t('copied') : value, { type: copied ? 'success' : 'info', durationMs: 1800 });
        if (copied) {
            const old = button.textContent;
            button.textContent = t('copied');
            setTimeout(() => {
                if (!state.disposed) button.textContent = old;
            }, 1200);
        }
    };

    const renderAuthVisibility = () => {
        const apiKeyMode = authSelect.value === 'apiKey';
        accountGroup.classList.toggle('hidden', apiKeyMode);
        apiGroup.classList.toggle('hidden', !apiKeyMode);
    };

    const renderStatus = (status) => {
        state.status = status;
        serverDot.className = status.endpoint ? 'status-dot on' : 'status-dot';
        serverStatusText.textContent = status.endpoint ? t('running') : t('stopped');
        endpointInput.value = status.endpoint || '';
        keyInput.value = status.localKey || '';
        siteSelect.value = status.site;
        authSelect.value = status.authMode;
        effortSelect.value = status.reasoningEffort || 'off';
        portInput.value = String(status.port || status.requestedPort || 17891);
        state.apiKeyUrl = status.apiKeyUrl || '';
        keyPageLink.disabled = !state.apiKeyUrl;
        const configured = status.auth?.configured === true;
        accountStatusText.textContent = configured
            ? `${t('loggedIn')}${status.auth?.label ? ` · ${status.auth.label}` : ''}`
            : t('notLoggedIn');
        accountDot.className = configured ? 'status-dot on' : 'status-dot';
        const runtime = status.runtime || {};
        runtimeLine.textContent = `${t('runtime')}: ${runtime.platform || '?'} · Node ${runtime.node || '?'}`;
        const timing = status.lastChatTiming;
        if (timing) {
            timingLine.textContent = `${t('lastRequest')}: ${t('upstream')} ${timing.upstreamHeadersMs}ms · ${t('body')} ${timing.upstreamBodyMs}ms · ${t('total')} ${timing.gatewayMs}ms · ${timing.ok ? 'OK' : 'ERR'}`;
            timingLine.title = `${timing.model || ''} ${timing.status || ''} ${timing.error || ''}`.trim();
            timingLine.classList.remove('hidden');
        } else {
            timingLine.textContent = '';
            timingLine.title = '';
            timingLine.classList.add('hidden');
        }
        renderAuthVisibility();
    };

    const refreshStatus = async () => {
        try {
            renderStatus(await folium.rpc.call('status'));
        } catch (error) {
            setResult(testResult, `${t('applyFailed')}: ${error?.message || error}`, false);
        }
    };

    const setLoginMessage = (message, ok = null) => setResult(loginMessage, message, ok);
    const updateLoginUi = () => {
        const login = state.login;
        if (!login) {
            openLoginButton.classList.add('hidden');
            copyLoginButton.classList.add('hidden');
            cancelLoginButton.classList.add('hidden');
            loginButton.disabled = false;
            setFeedback(loginMessage, '');
            return;
        }
        const pending = login.status === 'pending';
        openLoginButton.disabled = !login.url;
        openLoginButton.classList.toggle('hidden', !pending || !login.url);
        cancelLoginButton.classList.toggle('hidden', !pending);
        copyLoginButton.classList.toggle('hidden', !pending || !login.url);
        loginButton.disabled = pending;
        if (pending) {
            setFeedback(loginMessage, t('loginPending'), 'working');
        } else if (login.status === 'success') {
            setLoginMessage(`${t('loginDone')}${login.accountId ? `：${login.accountId}` : ''}`, true);
        } else if (login.status === 'cancelled') {
            setLoginMessage(t('cancelLogin'));
        } else {
            setLoginMessage(`${t('loginFailed')}：${login.error || 'unknown'}`, false);
        }
    };

    const pollLogin = async ({ refresh = true } = {}) => {
        const login = state.login;
        if (!login || login.status !== 'pending') return;
        try {
            const next = await folium.rpc.call('login-status', login.loginId);
            if (!next || state.disposed) return;
            state.login = next;
            updateLoginUi();
            if (next.status === 'success' && refresh) await refreshStatus();
        } catch (error) {
            state.login.status = 'failed';
            state.login.error = error?.message || String(error);
            updateLoginUi();
        }
    };

    const restoreLogin = async () => {
        try {
            const current = await folium.rpc.call('current-login');
            if (!current || state.disposed) return;
            state.login = current;
            updateLoginUi();
            if (current.status === 'pending') await pollLogin({ refresh: false });
        } catch {
            // The regular status refresh still reconciles stored credentials.
        }
    };

    const copyText = async (value, fallback) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch {
            // Try the host clipboard below.
        }
        try {
            const result = await folium.rpc.call('copy-text', value);
            if (result?.ok) return true;
        } catch {
            // Fall back to the editable field below.
        }
        fallback(value);
        return false;
    };

    const openSystemBrowser = async (url) => {
        try {
            const result = await folium.rpc.call('open-external', url);
            if (result?.ok) return true;
        } catch {
            // Fall back to the copy-link flow.
        }
        return false;
    };

    endpointCopy.addEventListener('click', () => copyValue(endpointInput.value, endpointCopy));
    keyCopy.addEventListener('click', () => copyValue(keyInput.value, keyCopy));
    keyRotate.addEventListener('click', async () => {
        keyRotate.disabled = true;
        try {
            renderStatus(await folium.rpc.call('rotate-token'));
            folium.ui.toast(t('applied'), { type: 'success', durationMs: 1600 });
        } catch (error) {
            folium.ui.toast(`${t('applyFailed')}: ${error?.message || error}`, { type: 'error', durationMs: 3600 });
        } finally {
            keyRotate.disabled = false;
        }
    });
    siteSelect.addEventListener('change', renderAuthVisibility);
    authSelect.addEventListener('change', renderAuthVisibility);
    openModeSelect.addEventListener('change', () => {
        state.openMode = openModeSelect.value;
    });

    applyButton.addEventListener('click', async () => {
        applyButton.disabled = true;
        try {
            const status = await folium.rpc.call('update-config', {
                site: siteSelect.value,
                authMode: authSelect.value,
                reasoningEffort: effortSelect.value,
                port: Number(portInput.value),
            });
            panelCtx.settings.set({
                site: status.site,
                authMode: status.authMode,
                reasoningEffort: status.reasoningEffort,
                port: status.port,
            });
            renderStatus(status);
            folium.ui.toast(t('applied'), { type: 'success', durationMs: 1600 });
        } catch (error) {
            folium.ui.toast(`${t('applyFailed')}: ${error?.message || error}`, { type: 'error', durationMs: 3600 });
        } finally {
            applyButton.disabled = false;
        }
    });

    loginButton.addEventListener('click', async () => {
        loginButton.disabled = true;
        setLoginMessage(t('loginOpening'));
        try {
            const login = await folium.rpc.call('start-login');
            state.login = { ...login, status: 'pending' };
            updateLoginUi();
            if (state.openMode === 'copy') {
                await copyText(login.url, () => {});
                setLoginMessage(t('loginCopied'));
            } else if (await openSystemBrowser(login.url)) {
                setLoginMessage(t('externalOpened'), true);
            } else {
                setLoginMessage(t('externalFailed'), false);
            }
        } catch (error) {
            state.login = { status: 'failed', error: error?.message || String(error) };
            updateLoginUi();
        } finally {
            loginButton.disabled = state.login?.status === 'pending';
        }
    });

    copyLoginButton.addEventListener('click', async () => {
        if (!state.login?.url) return;
        await copyText(state.login.url, () => {});
        setLoginMessage(t('loginCopied'));
    });

    openLoginButton.addEventListener('click', async () => {
        if (!state.login?.url) return;
        const opened = await openSystemBrowser(state.login.url);
        setLoginMessage(opened ? t('externalOpened') : t('externalFailed'), opened);
    });

    cancelLoginButton.addEventListener('click', async () => {
        if (state.login?.loginId) await folium.rpc.call('cancel-login', state.login.loginId);
        if (state.login) state.login.status = 'cancelled';
        updateLoginUi();
    });

    logoutButton.addEventListener('click', async () => {
        logoutButton.disabled = true;
        try {
            state.login = null;
            renderStatus(await folium.rpc.call('logout'));
            updateLoginUi();
        } catch (error) {
            setLoginMessage(`${t('applyFailed')}: ${error?.message || error}`, false);
        } finally {
            logoutButton.disabled = false;
        }
    });

    saveKeyButton.addEventListener('click', async () => {
        saveKeyButton.disabled = true;
        try {
            renderStatus(await folium.rpc.call('save-api-key', apiKeyInput.value.trim()));
            apiKeyInput.value = '';
            folium.ui.toast(t('applied'), { type: 'success', durationMs: 1600 });
        } catch (error) {
            folium.ui.toast(`${t('applyFailed')}: ${error?.message || error}`, { type: 'error', durationMs: 3600 });
        } finally {
            saveKeyButton.disabled = false;
        }
    });
    clearKeyButton.addEventListener('click', async () => {
        try {
            apiKeyInput.value = '';
            renderStatus(await folium.rpc.call('save-api-key', ''));
        } catch (error) {
            folium.ui.toast(`${t('applyFailed')}: ${error?.message || error}`, { type: 'error', durationMs: 3600 });
        }
    });
    keyPageLink.addEventListener('click', async () => {
        if (!state.apiKeyUrl) return;
        if (!await openSystemBrowser(state.apiKeyUrl)) {
            folium.ui.toast(t('externalFailed'), { type: 'error', durationMs: 3600 });
        }
    });

    testButton.addEventListener('click', async () => {
        testButton.disabled = true;
        setFeedback(testResult, t('testing'), 'working');
        try {
            const result = await folium.rpc.call('test');
            const reply = result.content ? ` · ${result.content}` : '';
            setResult(testResult, `${t('testOk')}: ${result.model}${reply}`, true);
        } catch (error) {
            setResult(testResult, error?.message || String(error), false);
        } finally {
            testButton.disabled = false;
        }
    });

    const onVisibilityChange = () => {
        if (document.visibilityState !== 'hidden') {
            void restoreLogin();
            void refreshStatus();
        }
    };
    const onWindowFocus = () => {
        void restoreLogin();
        void refreshStatus();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    panelCtx.every(1200, () => { void pollLogin(); });
    void restoreLogin();
    void refreshStatus();

    return () => {
        state.disposed = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('focus', onWindowFocus);
    };
}

export default activate;
