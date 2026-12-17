// client.mjs
// Settings UI for the WorkBuddy loopback gateway. All requests and secret writes stay in the main
// entry; this module only renders controls and calls the mod's own rpc handlers.

const TEXT = {
    'zh-CN': {
        section: 'WorkBuddy 本机网关',
        sectionDesc: '登录 WorkBuddy 后，让 Folia 通过本机 OpenAI 兼容地址使用它。',
        server: '本机网关',
        serverHint: '只监听 127.0.0.1；兼容接口可供其他本机客户端手动接入。',
        running: '运行中',
        stopped: '未运行',
        endpoint: '兼容接口地址（其他客户端）',
        endpointHint: 'Folia 和其他兼容客户端都通过这个地址访问模组。',
        gatewayKey: '网关密钥（兼容接口/手动模式）',
        gatewayKeyHint: '用于手动接入和兼容客户端；自动接管使用独立的随机桥接令牌。',
        copy: '复制',
        rotate: '重新生成',
        copied: '已复制',
        managed: '自动接管',
        managedPending: '正在检查 Folia 原生 AI 设置…',
        managedOk: '已接管 Folia 的 AI 服务',
        managedReloading: '已写入 Folia 原生 AI 设置，正在重新载入以应用…',
        managedUnavailable: '原 AI 页面已锁定，但当前宿主没有提供可写入的原生设置接口；请更新 Folia 后重启。',
        managedFailed: '自动接管失败：{reason}。原 AI 页面仍保持锁定。',
        config: 'WorkBuddy 连接方式',
        site: '站点',
        cn: 'WorkBuddy 中国版',
        ai: 'WorkBuddy 国际版',
        authMode: '认证方式',
        accountMode: '浏览器账号',
        apiMode: 'WorkBuddy API Key',
        model: '默认模型',
        modelHint: '可用模型会合并到这个下拉框；当前已保存的模型即使不在列表里也会保留。',
        modelCurrent: '当前',
        modelPlaceholder: '请先获取可用模型',
        fetchModels: '获取可用模型',
        fetchingModels: '正在获取可用模型…',
        modelsFetched: '获取成功，共 {count} 个可用模型。',
        modelsFallback: '获取失败：{reason}；已保留 {count} 个内置模型。',
        modelsEmpty: '获取失败：没有返回可用模型。',
        modelFetchFailed: '获取失败：{reason}',
        openMode: '登录设备',
        pcMode: '电脑端：自动打开系统浏览器',
        mobileMode: '手机端：复制链接后用本机浏览器打开',
        port: '本机端口',
        portHint: '修改端口后会自动重启本机网关；仅监听本机地址。',
        request: '请求参数',
        temperature: '温度',
        temperatureHint: '范围 0–2；模组会以这里的值覆盖 Folia 和兼容客户端发来的温度。',
        streaming: '流式传输',
        streamingHint: '控制 Folia 从本机网关接收流式 SSE 还是普通 JSON；发往 WorkBuddy 的底层请求始终流式。',
        systemProxy: '系统代理',
        systemProxyHint: '由模组请求 WorkBuddy 时使用系统代理；Folia 到本机网关始终直连。安卓是否可用取决于宿主网络栈。',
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
        apiHint: 'API Key 由 WorkBuddy 自己的密钥页面生成，会作为 Folia 模组的 secret 保存。',
        apiPlaceholder: '粘贴 WorkBuddy API Key',
        saveKey: '保存 API Key',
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
        managedTitle: '此页已由 WorkBuddy 本机网关控制',
        managedDetail: 'AI 服务已切换到本机网关。模型、登录、温度、流式传输、系统代理和连接测试请在“设置 → 模组 → WorkBuddy 本机网关”中配置。',
        managedModel: '当前模型',
        managedNote: '此页仅保留为只读状态。停用模组会恢复接管前的模型和开关；原 API 密钥不会暴露给模组。',
    },
    en: {
        section: 'WorkBuddy local gateway',
        sectionDesc: 'Sign in to WorkBuddy and expose it to Folia through a local OpenAI-compatible endpoint.',
        server: 'Local gateway',
        serverHint: 'Listens on 127.0.0.1 only. The compatible endpoint is available for other local clients.',
        running: 'Running',
        stopped: 'Stopped',
        endpoint: 'Compatible endpoint (other clients)',
        endpointHint: 'Folia and other compatible clients use this address to reach the mod.',
        gatewayKey: 'Gateway key (compatible endpoint / manual mode)',
        gatewayKeyHint: 'Used for manual clients. Automatic takeover uses a separate random bridge token.',
        copy: 'Copy',
        rotate: 'Regenerate',
        copied: 'Copied',
        managed: 'Automatic takeover',
        managedPending: 'Checking Folia’s native AI settings…',
        managedOk: 'Folia AI is controlled by this mod',
        managedReloading: 'Native AI settings were written. Reloading Folia to apply them…',
        managedUnavailable: 'The native AI page is locked, but this host does not expose a writable native settings interface. Update Folia and restart.',
        managedFailed: 'Automatic takeover failed: {reason}. The native AI page remains locked.',
        config: 'WorkBuddy connection',
        site: 'Site',
        cn: 'WorkBuddy China',
        ai: 'WorkBuddy International',
        authMode: 'Authentication',
        accountMode: 'Browser account',
        apiMode: 'WorkBuddy API key',
        model: 'Default model',
        modelHint: 'Fetched models are merged into this list. The saved model stays available even when it is not returned.',
        modelCurrent: 'current',
        modelPlaceholder: 'Fetch available models first',
        fetchModels: 'Fetch models',
        fetchingModels: 'Fetching available models…',
        modelsFetched: 'Fetched {count} available models.',
        modelsFallback: 'Fetch failed: {reason}. Kept {count} built-in models.',
        modelsEmpty: 'Fetch failed: no models were returned.',
        modelFetchFailed: 'Fetch failed: {reason}',
        openMode: 'Sign-in device',
        pcMode: 'PC: open the system browser automatically',
        mobileMode: 'Mobile: copy the link and open it in the local browser',
        port: 'Local port',
        portHint: 'Changing the port restarts the local gateway. It still listens on the local address only.',
        request: 'Request options',
        temperature: 'Temperature',
        temperatureHint: 'Range 0–2. This value overrides the temperature sent by Folia and compatible clients.',
        streaming: 'Streaming',
        streamingHint: 'Chooses whether Folia receives SSE events or one JSON response from the local gateway. Requests to WorkBuddy are always streamed.',
        systemProxy: 'System proxy',
        systemProxyHint: 'Use the system proxy for requests from this mod to WorkBuddy. Folia still reaches the local gateway directly. Android support depends on the host network stack.',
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
        apiHint: 'Create a key on WorkBuddy’s own key page. It is stored as a Folium mod secret.',
        apiPlaceholder: 'Paste a WorkBuddy API key',
        saveKey: 'Save API key',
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
        managedTitle: 'This page is controlled by the WorkBuddy local gateway',
        managedDetail: 'AI is routed through the local gateway. Configure the model, sign-in, temperature, streaming, system proxy and connection test in Settings → Mods → WorkBuddy local gateway.',
        managedModel: 'Current model',
        managedNote: 'This page is read-only while the mod controls AI. Disabling the mod restores the previous model and switches. Original API keys are not exposed to the mod.',
    },
};

const DEFAULT_MODELS = {
    workbuddy: 'deepseek-v4.1-flash',
    'workbuddy-ai': 'default-model',
};

const STYLE = `
[data-wb-panel] {
    --wb-card: var(--st-card, var(--folium-card, transparent));
    --wb-menu: var(--st-menu, var(--wb-card));
    --wb-t1: var(--st-t1, inherit);
    --wb-t2: var(--st-t2, color-mix(in srgb, currentColor 62%, transparent));
    --wb-t3: var(--st-t3, color-mix(in srgb, currentColor 42%, transparent));
    --wb-line: var(--st-line, color-mix(in srgb, currentColor 8%, transparent));
    --wb-fill: var(--st-fill, color-mix(in srgb, currentColor 7%, transparent));
    --wb-fill2: var(--st-fill2, color-mix(in srgb, currentColor 12%, transparent));
    --wb-track: var(--st-track, color-mix(in srgb, currentColor 17%, transparent));
    --wb-accent: var(--st-accent, #f97316);
    --wb-on-accent: var(--st-on-accent, #ffffff);
    --wb-knob: var(--st-knob, #ffffff);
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
[data-wb-panel] .group {
    display: flex;
    flex-direction: column;
    min-width: 0;
}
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
    gap: 8px 24px;
    min-height: 56px;
    padding: 10px 16px;
}
[data-wb-panel] .row + .row::before,
[data-wb-panel] .row.below + .row::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    left: 16px;
    height: 1px;
    background: var(--wb-line);
}
[data-wb-panel] .row:first-child::before { display: none; }
[data-wb-panel] .row-label {
    flex: 1 1 140px;
    min-width: 0;
}
[data-wb-panel] .row-title {
    color: var(--wb-t1);
    font-size: 14px;
    line-height: 20px;
}
[data-wb-panel] .row-hint {
    margin-top: 2px;
    color: var(--wb-t2);
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .controls {
    display: flex;
    flex: 0 1 auto;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    max-width: 100%;
    margin-left: auto;
}
[data-wb-panel] .controls.wide { flex: 1 1 360px; }
[data-wb-panel] .below {
    flex-basis: 100%;
    min-width: 0;
    margin: -2px 0 4px;
}
[data-wb-panel] .actions {
    justify-content: flex-end;
    padding-top: 10px;
    padding-bottom: 10px;
}
[data-wb-panel] input[type='text'],
[data-wb-panel] input[type='password'],
[data-wb-panel] input[type='number'],
[data-wb-panel] select {
    height: 32px;
    max-width: 100%;
    min-width: 0;
    padding: 0 10px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: var(--wb-fill);
    color: var(--wb-t1);
    font: inherit;
    font-size: 13px;
    outline: none;
    transition: background-color 140ms ease, border-color 140ms ease;
}
[data-wb-panel] input[type='text'],
[data-wb-panel] input[type='password'] { width: 260px; }
[data-wb-panel] input[type='number'] { width: 96px; font-variant-numeric: tabular-nums; }
[data-wb-panel] select { width: 220px; }
[data-wb-panel] select.model-select { width: 280px; font-family: ui-monospace, monospace; font-size: 12px; }
[data-wb-panel] input:hover:not(:disabled),
[data-wb-panel] select:hover:not(:disabled) { background: var(--wb-fill2); }
[data-wb-panel] input:focus,
[data-wb-panel] select:focus { border-color: var(--wb-accent); }
[data-wb-panel] input[readonly] { color: var(--wb-t2); }
[data-wb-panel] option { background: var(--wb-menu); color: var(--wb-t1); }
[data-wb-panel] button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: 8px;
    background: var(--wb-fill);
    color: var(--wb-t1);
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    white-space: nowrap;
    transition: background-color 140ms ease, opacity 140ms ease;
}
[data-wb-panel] button:hover:not(:disabled) { background: var(--wb-fill2); }
[data-wb-panel] button.primary {
    background: var(--wb-accent);
    color: var(--wb-on-accent);
}
[data-wb-panel] button.primary:hover:not(:disabled) {
    background: var(--wb-accent);
    opacity: .9;
}
[data-wb-panel] button:disabled { cursor: not-allowed; opacity: .4; }
[data-wb-panel] button:focus-visible,
[data-wb-panel] .toggle-input:focus-visible + .toggle-track,
[data-wb-panel] select:focus-visible {
    outline: 2px solid var(--wb-accent);
    outline-offset: 2px;
}
[data-wb-panel] .toggle {
    position: relative;
    display: inline-flex;
    flex: 0 0 auto;
    width: 40px;
    height: 24px;
    cursor: pointer;
}
[data-wb-panel] .toggle-input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
}
[data-wb-panel] .toggle-track {
    position: relative;
    display: block;
    width: 40px;
    height: 24px;
    border-radius: 999px;
    background: var(--wb-track);
    transition: background-color 180ms ease;
}
[data-wb-panel] .toggle-thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 999px;
    background: var(--wb-knob);
    box-shadow: 0 1px 2px rgba(0, 0, 0, .3);
    transition: transform 180ms ease, background-color 180ms ease;
}
[data-wb-panel] .toggle-input:checked + .toggle-track { background: var(--wb-accent); }
[data-wb-panel] .toggle-input:checked + .toggle-track .toggle-thumb {
    transform: translateX(16px);
    background: var(--wb-on-accent);
}
[data-wb-panel] .status-value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    color: var(--wb-t2);
    font-size: 13px;
    line-height: 20px;
    text-align: right;
}
[data-wb-panel] .status-dot {
    display: inline-block;
    flex: 0 0 auto;
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--wb-t3);
}
[data-wb-panel] .status-dot.on { background: var(--wb-ok); }
[data-wb-panel] .status-dot.warn { background: var(--wb-warn); }
[data-wb-panel] .status-dot.bad { background: var(--wb-err); }
[data-wb-panel] .feedback {
    color: var(--wb-t2);
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .feedback.ok { color: var(--wb-ok); }
[data-wb-panel] .feedback.bad { color: var(--wb-err); }
[data-wb-panel] .feedback.working { color: var(--wb-warn); }
[data-wb-panel] .notice {
    display: flex;
    flex: 1 1 100%;
    align-items: flex-start;
    gap: 8px;
    color: var(--wb-t1);
    font-size: 13px;
    line-height: 20px;
}
[data-wb-panel] .notice-dot {
    flex: 0 0 auto;
    width: 6px;
    height: 6px;
    margin-top: 7px;
    border-radius: 999px;
    background: var(--wb-warn);
}
[data-wb-panel] .notice.ok .notice-dot { background: var(--wb-ok); }
[data-wb-panel] .notice.bad .notice-dot { background: var(--wb-err); }
[data-wb-panel] .notice.pending .notice-dot { background: var(--wb-t3); }
[data-wb-panel] .account-notice {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
    line-height: 18px;
}
[data-wb-panel] .account-notice .warn { color: var(--wb-warn); }
[data-wb-panel] .account-notice .muted { color: var(--wb-t2); }
[data-wb-panel] .runtime { color: var(--wb-t3); font-size: 12px; line-height: 18px; padding: 0 4px; }
[data-wb-panel] .hidden { display: none !important; }
`;

const DEFAULT_TEMPERATURE = 0.7;
const ANDROID_AI_SETTINGS_KEY = 'folia.aiClientSettings.v1';
const LEGACY_NATIVE_SNAPSHOT_KEY = 'native-ai-snapshot-v1';
const NATIVE_SNAPSHOT_KEY = 'native-ai-snapshot-v2';
const NATIVE_SETTING_KEYS = Object.freeze([
    'AI_PROVIDER_PRESET',
    'AI_PROVIDER',
    'OPENAI_API_URL',
    'OPENAI_API_MODEL',
    'OPENAI_API_TEMPERATURE',
    'OPENAI_API_STREAM',
    'USE_SYSTEM_PROXY_FOR_AI',
]);
const NATIVE_SETTING_DEFAULTS = Object.freeze({
    AI_PROVIDER_PRESET: '',
    AI_PROVIDER: 'gemini',
    OPENAI_API_URL: '',
    OPENAI_API_MODEL: '',
    OPENAI_API_TEMPERATURE: String(DEFAULT_TEMPERATURE),
    OPENAI_API_STREAM: false,
    USE_SYSTEM_PROXY_FOR_AI: false,
});
const AI_LOCK_STYLE = `
section[data-workbuddy-ai-takeover="true"] > [data-workbuddy-ai-disabled="true"] {
    filter: grayscale(1);
    opacity: .38;
    pointer-events: none;
    user-select: none;
}
[data-workbuddy-ai-lock] {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 12px;
    padding: 12px 16px;
    border-radius: 12px;
    background: var(--st-card, transparent);
    box-shadow: 0 0 0 1px var(--st-line, color-mix(in srgb, currentColor 8%, transparent));
    color: var(--st-t1, inherit);
    font-family: inherit;
}
[data-workbuddy-ai-lock] .wb-lock-dot {
    flex: 0 0 auto;
    width: 6px;
    height: 6px;
    margin-top: 7px;
    border-radius: 999px;
    background: var(--st-warn, #b97a10);
}
[data-workbuddy-ai-lock] .wb-lock-body {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
}
[data-workbuddy-ai-lock] .wb-lock-title {
    color: var(--st-t1, inherit);
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
}
[data-workbuddy-ai-lock] .wb-lock-detail {
    color: var(--st-t2, color-mix(in srgb, currentColor 62%, transparent));
    font-size: 13px;
    line-height: 20px;
}
[data-workbuddy-ai-lock] .wb-lock-model,
[data-workbuddy-ai-lock] .wb-lock-note {
    color: var(--st-t2, color-mix(in srgb, currentColor 62%, transparent));
    font-size: 12px;
    line-height: 18px;
}
[data-workbuddy-ai-lock] .wb-lock-note {
    color: var(--st-t3, color-mix(in srgb, currentColor 42%, transparent));
}
`;

export const snapshotNativeAiSettings = (settings) => ({
    version: 2,
    kind: 'electron',
    settings: Object.fromEntries(NATIVE_SETTING_KEYS.map((key) => [
        key,
        settings && Object.hasOwn(settings, key) && settings[key] !== undefined
            ? settings[key]
            : NATIVE_SETTING_DEFAULTS[key],
    ])),
});

const managedNativeAiSettings = (status) => [
    ['AI_PROVIDER_PRESET', 'custom'],
    ['AI_PROVIDER', 'openai'],
    ['OPENAI_API_URL', status.bridgeEndpoint],
    ['OPENAI_API_KEY', status.localKey],
    ['OPENAI_API_MODEL', status.model || ''],
    ['OPENAI_API_TEMPERATURE', String(status.temperature ?? DEFAULT_TEMPERATURE)],
    ['OPENAI_API_STREAM', status.stream === true],
    ['USE_SYSTEM_PROXY_FOR_AI', false],
];

export const managedAndroidAiSettings = (status) => ({
    provider: 'openai',
    geminiApiKey: '',
    openaiApiKey: status.localKey,
    openaiApiUrl: status.bridgeEndpoint,
    openaiApiModel: status.model || '',
    openaiTemperature: String(status.temperature ?? DEFAULT_TEMPERATURE),
    openaiStream: status.stream === true,
});

const isRpcNotFound = (error) => [
    error?.code,
    error?.message,
    typeof error === 'string' ? error : '',
].some((value) => typeof value === 'string' && value.includes('rpc-not-found'));

export async function callModelsRpc(folium) {
    let result;
    try {
        result = await folium.rpc.call('models-detailed');
    } catch (error) {
        if (!isRpcNotFound(error)) throw error;
        return folium.rpc.call('models');
    }
    if (result && typeof result === 'object'
        && result.ok === false
        && isRpcNotFound(result.error)) {
        return folium.rpc.call('models');
    }
    return result;
}

const nativeTakeoverText = (doc, status) => {
    const language = String(doc?.documentElement?.lang || doc?.defaultView?.navigator?.language || '')
        .toLowerCase()
        .startsWith('zh') ? 'zh-CN' : 'en';
    const t = (key) => TEXT[language]?.[key] || TEXT.en[key];
    const enabled = (value) => value ? (language === 'zh-CN' ? '开启' : 'on') : (language === 'zh-CN' ? '关闭' : 'off');
    return {
        title: t('managedTitle'),
        detail: t('managedDetail'),
        model: `${t('managedModel')}: ${status?.model || '—'} · ${t('temperature')} ${status?.temperature ?? DEFAULT_TEMPERATURE} · ${t('streaming')} ${enabled(status?.stream)} · ${t('systemProxy')} ${enabled(status?.systemProxy)}`,
        note: t('managedNote'),
    };
};

export function createNativeTakeover(folium, options = {}) {
    const doc = Object.hasOwn(options, 'document')
        ? options.document
        : (typeof document !== 'undefined' ? document : null);
    const hostWindow = Object.hasOwn(options, 'window')
        ? options.window
        : (doc?.defaultView || (typeof window !== 'undefined' ? window : null));
    let stopping = false;
    let queue = Promise.resolve();
    let latestStatus = null;
    let observer = null;
    let reloadScheduled = false;

    const electronBridge = () => {
        const bridge = Object.hasOwn(options, 'bridge')
            ? options.bridge
            : hostWindow?.electron;
        return typeof bridge?.getSettings === 'function'
            && typeof bridge?.saveSettings === 'function'
            ? bridge
            : null;
    };

    const androidStore = () => {
        if (options.androidStore) return options.androidStore;
        const capacitor = hostWindow?.Capacitor;
        const isAndroid = capacitor?.getPlatform?.() === 'android'
            || Boolean(hostWindow?.androidBridge);
        return isAndroid && hostWindow?.localStorage ? hostWindow.localStorage : null;
    };

    const nativeMode = () => {
        const bridge = electronBridge();
        if (bridge) return { kind: 'electron', bridge };
        const store = androidStore();
        if (store) return { kind: 'android-local', store };
        return null;
    };

    const requestReload = () => {
        if (reloadScheduled) return;
        reloadScheduled = true;
        if (typeof options.reload === 'function') {
            options.reload();
            reloadScheduled = false;
            return;
        }
        if (typeof hostWindow?.setTimeout !== 'function') return;
        hostWindow.setTimeout(() => hostWindow.location?.reload?.(), 80);
    };

    const enqueue = (work) => {
        const result = queue.then(work, work);
        queue = result.catch(() => undefined);
        return result;
    };

    const setTextIfChanged = (node, value) => {
        if (node && node.textContent !== value) node.textContent = value;
    };

    const setAttributeIfChanged = (node, name, value) => {
        if (node && node.getAttribute(name) !== value) node.setAttribute(name, value);
    };

    const updateLock = (lock) => {
        if (!lock || !doc) return;
        const copy = nativeTakeoverText(doc, latestStatus);
        setTextIfChanged(lock.querySelector('.wb-lock-title'), copy.title);
        setTextIfChanged(lock.querySelector('.wb-lock-detail'), copy.detail);
        setTextIfChanged(lock.querySelector('.wb-lock-model'), copy.model);
        setTextIfChanged(lock.querySelector('.wb-lock-note'), copy.note);
    };

    const installLock = () => {
        if (!doc?.head || !doc?.body) return;
        let style = doc.querySelector('style[data-workbuddy-ai-lock-style]');
        if (!style) {
            style = doc.createElement('style');
            style.setAttribute('data-workbuddy-ai-lock-style', '');
            style.textContent = AI_LOCK_STYLE;
            doc.head.append(style);
        }

        const section = doc.querySelector('section[data-settings-anchor="electronSettings"]');
        if (!section) return;
        let lock = Array.from(section.children).find((node) => node.hasAttribute?.('data-workbuddy-ai-lock'));
        if (!lock) {
            lock = doc.createElement('div');
            lock.setAttribute('data-workbuddy-ai-lock', '');
            lock.setAttribute('role', 'status');
            const dot = doc.createElement('span');
            dot.className = 'wb-lock-dot';
            dot.setAttribute('aria-hidden', 'true');
            const body = doc.createElement('div');
            body.className = 'wb-lock-body';
            for (const [className, copyKey] of [
                ['wb-lock-title', 'title'],
                ['wb-lock-detail', 'detail'],
                ['wb-lock-model', 'model'],
                ['wb-lock-note', 'note'],
            ]) {
                const line = doc.createElement('div');
                line.className = className;
                line.textContent = copyKey;
                body.append(line);
            }
            lock.append(dot, body);
            const card = Array.from(section.children).find((node) => node.classList?.contains('st-card'));
            if (card) section.insertBefore(lock, card);
            else section.append(lock);
        }
        for (const child of Array.from(section.children)) {
            if (child === lock) continue;
            setAttributeIfChanged(child, 'data-workbuddy-ai-disabled', 'true');
            if (!child.hasAttribute('inert')) child.setAttribute('inert', '');
        }
        setAttributeIfChanged(section, 'data-workbuddy-ai-takeover', 'true');
        updateLock(lock);
    };

    const observePage = () => {
        const root = doc?.documentElement || doc?.body;
        if (!observer || !root || stopping) return;
        observer.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: [
                'data-workbuddy-ai-disabled',
                'data-workbuddy-ai-takeover',
                'inert',
            ],
        });
    };

    const watchPage = () => {
        installLock();
        if (observer || !doc?.body) return;
        const Observer = doc.defaultView?.MutationObserver
            || (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
        if (!Observer) return;
        observer = new Observer(() => {
            if (!observer || stopping) return;
            observer.disconnect();
            try {
                installLock();
            } finally {
                observePage();
            }
        });
        observePage();
    };

    const removePageLock = () => {
        observer?.disconnect();
        observer = null;
        if (!doc) return;
        for (const node of doc.querySelectorAll('[data-workbuddy-ai-disabled]')) {
            node.removeAttribute('data-workbuddy-ai-disabled');
            node.removeAttribute('inert');
        }
        for (const node of doc.querySelectorAll('[data-workbuddy-ai-lock]')) node.remove();
        for (const node of doc.querySelectorAll('section[data-workbuddy-ai-takeover]')) {
            node.removeAttribute('data-workbuddy-ai-takeover');
        }
        for (const node of doc.querySelectorAll('style[data-workbuddy-ai-lock-style]')) node.remove();
    };

    const readSnapshot = async (kind, create) => {
        const stored = await folium.storage.get(NATIVE_SNAPSHOT_KEY);
        const valid = stored?.version === 2
            && stored?.kind === kind
            && (kind === 'android-local'
                ? Object.hasOwn(stored, 'raw') && (stored.raw === null || typeof stored.raw === 'string')
                : stored?.settings && typeof stored.settings === 'object');
        if (valid) return stored;
        if (kind === 'electron') {
            const legacy = await folium.storage.get(LEGACY_NATIVE_SNAPSHOT_KEY);
            if (legacy?.version === 1
                && legacy.settings
                && typeof legacy.settings === 'object') {
                const migrated = {
                    version: 2,
                    kind: 'electron',
                    settings: legacy.settings,
                };
                await folium.storage.set(NATIVE_SNAPSHOT_KEY, migrated);
                try {
                    await folium.storage.delete(LEGACY_NATIVE_SNAPSHOT_KEY);
                } catch {
                    // v2 is complete; cleanup is retried when the mod is disabled.
                }
                return migrated;
            }
        }
        const snapshot = await create();
        await folium.storage.set(NATIVE_SNAPSHOT_KEY, snapshot);
        return snapshot;
    };

    const applyElectron = async (bridge, status) => {
        for (const [key, value] of managedNativeAiSettings(status)) {
            await bridge.saveSettings(key, value);
        }
        return { reload: false };
    };

    const applyAndroid = async (store, status) => {
        const desired = JSON.stringify(managedAndroidAiSettings(status));
        if (store.getItem(ANDROID_AI_SETTINGS_KEY) === desired) return { reload: false };
        store.setItem(ANDROID_AI_SETTINGS_KEY, desired);
        return { reload: true };
    };

    const sync = (providedStatus) => enqueue(async () => {
        if (stopping) return { ok: false, error: 'stopped' };
        try {
            const status = providedStatus || await folium.rpc.call('status');
            latestStatus = status;
            watchPage();
            const mode = nativeMode();
            if (!mode) return { ok: false, unavailable: true, error: 'native-settings-unavailable' };
            if (!status?.bridgeEndpoint || !status?.localKey) {
                return { ok: false, error: 'bridge-endpoint-unavailable' };
            }
            if (mode.kind === 'electron') {
                await readSnapshot('electron', async () => snapshotNativeAiSettings(await mode.bridge.getSettings()));
            } else {
                await readSnapshot('android-local', async () => ({
                    version: 2,
                    kind: 'android-local',
                    raw: mode.store.getItem(ANDROID_AI_SETTINGS_KEY),
                }));
            }
            const applied = mode.kind === 'electron'
                ? await applyElectron(mode.bridge, status)
                : await applyAndroid(mode.store, status);
            latestStatus = status;
            watchPage();
            if (applied.reload) requestReload();
            return { ok: true, kind: mode.kind, reloading: applied.reload };
        } catch (error) {
            return { ok: false, error: error?.message || String(error) };
        }
    });

    const dispose = () => enqueue(async () => {
        if (stopping) return;
        stopping = true;
        removePageLock();
        try {
            const snapshot = await folium.storage.get(NATIVE_SNAPSHOT_KEY);
            if (snapshot?.version !== 2) return;
            if (snapshot.kind === 'electron') {
                const bridge = electronBridge();
                if (!bridge || !snapshot.settings || typeof snapshot.settings !== 'object') return;
                for (const key of NATIVE_SETTING_KEYS) {
                    await bridge.saveSettings(key, snapshot.settings[key] ?? NATIVE_SETTING_DEFAULTS[key]);
                }
            } else if (snapshot.kind === 'android-local') {
                const store = androidStore();
                if (!store || !Object.hasOwn(snapshot, 'raw')) return;
                const current = store.getItem(ANDROID_AI_SETTINGS_KEY);
                if (typeof snapshot.raw === 'string') store.setItem(ANDROID_AI_SETTINGS_KEY, snapshot.raw);
                else store.removeItem(ANDROID_AI_SETTINGS_KEY);
                if (current !== snapshot.raw) requestReload();
            } else {
                return;
            }
            if (snapshot.kind === 'electron') {
                await folium.storage.delete(LEGACY_NATIVE_SNAPSHOT_KEY);
            }
            await folium.storage.delete(NATIVE_SNAPSHOT_KEY);
        } catch {
            // A failed restore leaves the snapshot in place for the next activation.
        }
    });

    watchPage();
    return { sync, dispose };
}

const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

function activate(folium) {
    const takeover = createNativeTakeover(folium);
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
                key: 'model',
                type: 'text',
                label: { 'zh-CN': TEXT['zh-CN'].model, en: TEXT.en.model },
                defaultValue: DEFAULT_MODELS.workbuddy,
            },
            {
                key: 'temperature',
                type: 'number',
                label: { 'zh-CN': TEXT['zh-CN'].temperature, en: TEXT.en.temperature },
                min: 0,
                max: 2,
                step: 0.1,
                defaultValue: DEFAULT_TEMPERATURE,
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
                key: 'stream',
                type: 'boolean',
                label: { 'zh-CN': TEXT['zh-CN'].streaming, en: TEXT.en.streaming },
                defaultValue: false,
            },
            {
                key: 'systemProxy',
                type: 'boolean',
                label: { 'zh-CN': TEXT['zh-CN'].systemProxy, en: TEXT.en.systemProxy },
                defaultValue: false,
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
            { key: 'apiKeyCn', type: 'secret', label: { 'zh-CN': '中国版 API Key', en: 'China API key' } },
            { key: 'apiKeyAi', type: 'secret', label: { 'zh-CN': '国际版 API Key', en: 'International API key' } },
            { key: 'sessionCn', type: 'secret', label: { 'zh-CN': '中国版登录会话', en: 'China login session' } },
            { key: 'sessionAi', type: 'secret', label: { 'zh-CN': '国际版登录会话', en: 'International login session' } },
        ],
        settingsPanel(container, panelCtx) {
            return mountPanel(container, panelCtx, folium, takeover);
        },
    });
    void section;
    if (folium.env?.context === 'main') {
        void takeover.sync();
    }
    return () => takeover.dispose();
}

function mountPanel(container, panelCtx, folium, takeover) {
    const locale = String(panelCtx.locale || '').toLowerCase();
    const language = locale.startsWith('zh') ? 'zh-CN' : 'en';
    const t = (key) => TEXT[language][key] || TEXT.en[key] || key;
    const format = (key, values = {}) => String(t(key)).replace(/\{(\w+)\}/g, (match, name) => (
        Object.hasOwn(values, name) ? String(values[name]) : match
    ));
    const state = {
        status: null,
        models: [],
        login: null,
        openMode: 'auto',
        modelFetch: 'idle',
        modelMessage: '',
        modelFetching: false,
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
            below.classList.add('below');
            row.append(below);
        }
        return row;
    };
    const toggleControl = (input) => {
        input.className = 'toggle-input';
        const label = element('label', 'toggle');
        const track = element('span', 'toggle-track');
        track.append(element('span', 'toggle-thumb'));
        label.append(input, track);
        return label;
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

    const takeoverDot = element('span', 'notice-dot');
    takeoverDot.setAttribute('aria-hidden', 'true');
    const takeoverText = element('span', '', t('managedPending'));
    const takeoverStatus = element('div', 'notice pending');
    takeoverStatus.append(takeoverDot, takeoverText);
    const takeoverRow = element('div', 'row');
    takeoverRow.append(takeoverStatus);

    const serverGroup = makeGroup(t('server'), [
        makeRow({ title: t('server'), hint: t('serverHint'), controls: [serverStatusValue] }),
        makeRow({ title: t('endpoint'), hint: t('endpointHint'), controls: [endpointInput, endpointCopy] }),
        makeRow({
            title: t('gatewayKey'),
            hint: t('gatewayKeyHint'),
            controls: [keyInput, keyCopy, keyRotate],
        }),
        takeoverRow,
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
    const modelSelect = document.createElement('select');
    modelSelect.className = 'model-select';
    modelSelect.setAttribute('aria-label', t('model'));
    const fetchModelsButton = element('button', '', t('fetchModels'));
    fetchModelsButton.type = 'button';
    const modelFeedback = element('div', 'feedback hidden');
    modelFeedback.setAttribute('role', 'status');
    modelFeedback.setAttribute('aria-live', 'polite');
    const portInput = document.createElement('input');
    portInput.type = 'number';
    portInput.min = '1024';
    portInput.max = '65535';
    portInput.step = '1';
    portInput.setAttribute('aria-label', t('port'));

    const configGroup = makeGroup(t('config'), [
        makeRow({ title: t('site'), controls: [siteSelect] }),
        makeRow({ title: t('authMode'), controls: [authSelect] }),
        makeRow({
            title: t('model'),
            hint: t('modelHint'),
            controls: [modelSelect, fetchModelsButton],
            below: modelFeedback,
        }),
        makeRow({ title: t('port'), hint: t('portHint'), controls: [portInput] }),
    ]);

    const temperatureInput = document.createElement('input');
    temperatureInput.type = 'number';
    temperatureInput.min = '0';
    temperatureInput.max = '2';
    temperatureInput.step = '0.1';
    temperatureInput.setAttribute('aria-label', t('temperature'));
    const effortSelect = document.createElement('select');
    effortSelect.setAttribute('aria-label', t('reasoning'));
    for (const [value, key] of [['off', 'effortOff'], ['auto', 'effortAuto'], ['low', 'effortLow'], ['high', 'effortHigh'], ['max', 'effortMax']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = t(key);
        effortSelect.append(option);
    }
    const streamInput = document.createElement('input');
    streamInput.type = 'checkbox';
    const proxyInput = document.createElement('input');
    proxyInput.type = 'checkbox';
    const testButton = element('button', '', t('test'));
    testButton.type = 'button';
    const applyButton = element('button', 'primary', t('apply'));
    applyButton.type = 'button';
    const testResult = element('div', 'feedback hidden');
    testResult.setAttribute('role', 'status');
    testResult.setAttribute('aria-live', 'polite');

    const requestGroup = makeGroup(t('request'), [
        makeRow({ title: t('temperature'), hint: t('temperatureHint'), controls: [temperatureInput] }),
        makeRow({ title: t('reasoning'), hint: t('reasoningHint'), controls: [effortSelect] }),
        makeRow({ title: t('streaming'), hint: t('streamingHint'), controls: [toggleControl(streamInput)] }),
        makeRow({ title: t('systemProxy'), hint: t('systemProxyHint'), controls: [toggleControl(proxyInput)] }),
        makeRow({
            title: t('test'),
            hint: t('testHint'),
            controls: [testButton, applyButton],
            below: testResult,
        }),
    ]);

    const accountDot = element('span', 'status-dot');
    const accountStatusText = element('span', '', t('notLoggedIn'));
    const accountStatusValue = element('div', 'status-value');
    accountStatusValue.append(accountDot, accountStatusText);

    const openModeSelect = document.createElement('select');
    openModeSelect.setAttribute('aria-label', t('openMode'));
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
        makeRow({ title: t('openMode'), controls: [openModeSelect] }),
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

    const runtimeLine = element('div', 'runtime');
    const timingLine = element('div', 'runtime hidden');
    timingLine.setAttribute('role', 'status');
    root.append(serverGroup, configGroup, accountGroup, apiGroup, requestGroup, timingLine, runtimeLine);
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

    const normalizeModels = (rows) => {
        const models = [];
        const seen = new Set();
        if (!Array.isArray(rows)) return models;
        for (const row of rows) {
            const rawId = typeof row === 'string' ? row : row?.id;
            const id = typeof rawId === 'string' ? rawId.trim() : '';
            if (!id || id.length > 256 || seen.has(id)) continue;
            seen.add(id);
            models.push({
                id,
                name: typeof row?.name === 'string' ? row.name : id,
                free: row?.free === true,
            });
            if (models.length >= 2000) break;
        }
        return models;
    };

    const renderModelFeedback = () => {
        const kind = state.modelFetch === 'loading'
            ? 'working'
            : state.modelFetch === 'success'
                ? 'ok'
                : state.modelFetch === 'error' ? 'bad' : '';
        setFeedback(modelFeedback, state.modelMessage, kind);
    };

    const renderModels = (preferred = '') => {
        const current = String(
            preferred
            || modelSelect.value
            || state.status?.model
            || DEFAULT_MODELS[state.status?.site]
            || '',
        ).trim();
        modelSelect.replaceChildren();
        const ids = new Set();
        if (current) {
            const option = document.createElement('option');
            option.value = current;
            option.textContent = state.models.some((model) => model.id === current)
                ? current
                : `${current} · ${t('modelCurrent')}`;
            option.title = option.textContent;
            modelSelect.append(option);
            ids.add(current);
        }
        for (const model of state.models) {
            if (ids.has(model.id)) continue;
            const option = document.createElement('option');
            option.value = model.id;
            option.textContent = `${model.id}${model.free ? ' · free' : ''}`;
            option.title = model.name || model.id;
            modelSelect.append(option);
            ids.add(model.id);
        }
        if (ids.size === 0) {
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = t('modelPlaceholder');
            placeholder.disabled = true;
            placeholder.selected = true;
            modelSelect.append(placeholder);
            modelSelect.value = '';
        } else if (current && ids.has(current)) {
            modelSelect.value = current;
        } else {
            modelSelect.value = modelSelect.options?.[0]?.value || '';
        }
    };

    const selectedModel = () => (
        modelSelect.value
        || state.status?.model
        || DEFAULT_MODELS[state.status?.site]
        || ''
    ).trim();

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
        renderModels(status.model || DEFAULT_MODELS[status.site] || '');
        temperatureInput.value = String(status.temperature ?? DEFAULT_TEMPERATURE);
        effortSelect.value = status.reasoningEffort || 'off';
        streamInput.checked = status.stream === true;
        proxyInput.checked = status.systemProxy === true;
        portInput.value = String(status.port || status.requestedPort || 17891);
        state.apiKeyUrl = status.apiKeyUrl || '';
        keyPageLink.disabled = !state.apiKeyUrl;
        const configured = status.auth?.configured === true;
        const authLabel = configured
            ? `${t('loggedIn')}${status.auth?.label ? ` · ${status.auth.label}` : ''}`
            : t('notLoggedIn');
        accountStatusText.textContent = authLabel;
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

    const syncTakeover = async (status) => {
        const result = await takeover.sync(status);
        if (result?.ok) {
            takeoverStatus.className = 'notice ok';
            takeoverText.textContent = result.reloading ? t('managedReloading') : t('managedOk');
        } else if (result?.unavailable) {
            takeoverStatus.className = 'notice bad';
            takeoverText.textContent = t('managedUnavailable');
        } else {
            takeoverStatus.className = 'notice bad';
            takeoverText.textContent = format('managedFailed', { reason: result?.error || 'unknown' });
        }
        return result;
    };

    const refreshModels = async () => {
        if (state.modelFetching) return { ok: false, models: state.models, error: 'fetching' };
        state.modelFetching = true;
        state.modelFetch = 'loading';
        state.modelMessage = t('fetchingModels');
        fetchModelsButton.disabled = true;
        renderModelFeedback();
        const preferred = selectedModel();
        try {
            const raw = await callModelsRpc(folium);
            const result = Array.isArray(raw)
                ? { ok: raw.length > 0, models: raw, error: '' }
                : (raw && typeof raw === 'object' ? raw : { ok: false, models: [], error: 'invalid-response' });
            state.models = normalizeModels(result.models);
            if (!state.disposed) renderModels(preferred);
            if (result.ok === true && state.models.length > 0) {
                state.modelFetch = 'success';
                state.modelMessage = format('modelsFetched', { count: state.models.length });
            } else if (state.models.length > 0) {
                state.modelFetch = 'error';
                state.modelMessage = format('modelsFallback', {
                    reason: result.error || t('modelsEmpty'),
                    count: state.models.length,
                });
            } else {
                state.modelFetch = 'error';
                state.modelMessage = result.error
                    ? format('modelFetchFailed', { reason: result.error })
                    : t('modelsEmpty');
            }
        } catch (error) {
            state.models = [];
            if (!state.disposed) renderModels(preferred);
            state.modelFetch = 'error';
            state.modelMessage = format('modelFetchFailed', { reason: error?.message || String(error) });
            folium.log.warn('[workbuddy-bridge] 读取模型列表失败', error);
        } finally {
            state.modelFetching = false;
            fetchModelsButton.disabled = false;
            if (!state.disposed) renderModelFeedback();
        }
        return {
            ok: state.modelFetch === 'success',
            models: state.models,
            error: state.modelFetch === 'error' ? state.modelMessage : '',
        };
    };

    const refreshStatus = async ({ models = false } = {}) => {
        try {
            const status = await folium.rpc.call('status');
            renderStatus(status);
            const takeoverResult = await syncTakeover(status);
            if (models && !takeoverResult?.reloading) await refreshModels();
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
            if (next.status === 'success' && refresh) await refreshStatus({ models: true });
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
            // The regular status refresh below still reconciles stored credentials.
        }
    };

    let resumeInFlight = false;
    const reconcileAfterResume = async () => {
        if (state.disposed || resumeInFlight) return;
        resumeInFlight = true;
        try {
            await restoreLogin();
            await refreshStatus({ models: true });
        } finally {
            resumeInFlight = false;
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
            // Fall back to the link below.
        }
        return false;
    };

    endpointCopy.addEventListener('click', () => copyValue(endpointInput.value, endpointCopy));
    keyCopy.addEventListener('click', () => copyValue(keyInput.value, keyCopy));
    keyRotate.addEventListener('click', async () => {
        keyRotate.disabled = true;
        try {
            const status = await folium.rpc.call('rotate-token');
            renderStatus(status);
            await syncTakeover(status);
            folium.ui.toast(t('applied'), { type: 'success', durationMs: 1600 });
        } catch (error) {
            folium.ui.toast(`${t('applyFailed')}: ${error?.message || error}`, { type: 'error', durationMs: 3600 });
        } finally {
            keyRotate.disabled = false;
        }
    });
    fetchModelsButton.addEventListener('click', async () => {
        await refreshModels();
    });
    siteSelect.addEventListener('change', () => {
        state.models = [];
        state.modelFetch = 'idle';
        state.modelMessage = '';
        renderModels(DEFAULT_MODELS[siteSelect.value] || '');
        renderModelFeedback();
    });
    authSelect.addEventListener('change', renderAuthVisibility);
    openModeSelect.addEventListener('change', () => {
        state.openMode = openModeSelect.value;
    });

    applyButton.addEventListener('click', async () => {
        applyButton.disabled = true;
        try {
            const patch = {
                site: siteSelect.value,
                authMode: authSelect.value,
                model: selectedModel(),
                port: Number(portInput.value),
                temperature: Number(temperatureInput.value),
                reasoningEffort: effortSelect.value,
                stream: streamInput.checked,
                systemProxy: proxyInput.checked,
            };
            const status = await folium.rpc.call('update-config', patch);
            panelCtx.settings.set({
                site: status.site,
                authMode: status.authMode,
                model: status.model,
                temperature: status.temperature,
                reasoningEffort: status.reasoningEffort,
                stream: status.stream,
                systemProxy: status.systemProxy,
                port: status.port,
            });
            renderStatus(status);
            const takeoverResult = await syncTakeover(status);
            if (!takeoverResult?.reloading) await refreshModels();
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
            const status = await folium.rpc.call('save-api-key', apiKeyInput.value.trim());
            renderStatus(status);
            apiKeyInput.value = '';
            await syncTakeover(status);
            await refreshModels();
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
            const status = await folium.rpc.call('save-api-key', '');
            renderStatus(status);
            await syncTakeover(status);
            await refreshModels();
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
        if (document.visibilityState !== 'hidden') void reconcileAfterResume();
    };
    const onWindowFocus = () => {
        void reconcileAfterResume();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    panelCtx.every(1200, () => { void pollLogin(); });
    void reconcileAfterResume();

    return () => {
        state.disposed = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('focus', onWindowFocus);
    };
}

export default activate;
