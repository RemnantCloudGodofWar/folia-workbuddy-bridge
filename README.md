# WorkBuddy 本机网关（Folium 模组）

这是一个不修改 Folia 核心代码的模组。它在 `127.0.0.1` 上启动一个仅供本机访问的 OpenAI 兼容接口，把 Folia 的 AI 请求转交给 WorkBuddy 中国版或国际版。

模组不会自动接管 Folia 的 AI 服务，不会读取或改写 Folia 的原生设置，也不会向 Folia 的 AI 设置页面注入样式或遮罩。用户需要在 Folia 的“AI 服务 → OpenAI 兼容”中手动填写本机地址和网关密钥。

## 来源与改造说明

本项目基于 [Magpie 社区插件仓库](https://github.com/magpie-community/plugins) 中的 WorkBuddy 插件改造而来，原插件目录为 [`packages/workbuddy`](https://github.com/magpie-community/plugins/tree/29812460fe11b9988ee32d4d8d744907ab271f2d/packages/workbuddy)。上游来源固定为提交 `29812460fe11b9988ee32d4d8d744907ab271f2d`，原实现按 MIT 许可证分发。本项目增加了本机网关、WorkBuddy 登录、PC 与安卓适配以及设置界面；第三方来源与许可证全文见 `vendor/NOTICE.md` 和 `vendor/LICENSE.magpie-plugins`。

## 工作方式

```text
Folia 内置 AI
    ↓ OpenAI Chat Completions（127.0.0.1 + 模组生成的网关密钥）
Folium 模组 main 入口
    ↓ WorkBuddy 登录续期、请求头、流式协议处理
WorkBuddy 中国版 / 国际版
```

模组只负责提供本机兼容接口和 WorkBuddy 认证。Folia 侧的模型、温度、流式传输和系统代理都由用户在原 AI 服务设置里自行配置。

## 安装与手动接入

1. 在 Folia 的“设置 → 模组”中本地安装 `folia-workbuddy-bridge-0.5.1.zip`（需要 Folia 0.8.4 及以上）。
2. 启用模组并展开它的设置区域。
3. 选择 WorkBuddy 中国版或国际版，再选择浏览器账号或 WorkBuddy API Key。
4. 在模组面板复制“兼容接口地址”和“网关密钥”。
5. 打开 Folia 的“AI 服务 → OpenAI 兼容”，手动填写：

| Folia 设置 | 填写内容 |
| --- | --- |
| API 地址 / Base URL | 模组面板中的 `http://127.0.0.1:17891/v1`；端口冲突时以面板实际地址为准 |
| API Key | 模组面板中的“网关密钥” |
| 模型 | 在 Folia 中选择或填写 WorkBuddy 提供的模型 ID；也可以让支持模型列表的客户端读取 `/v1/models` |
| 温度、流式传输、系统代理 | 全部在 Folia 原 AI 服务页面设置 |

模组设置页只保留 WorkBuddy 登录、网关地址与密钥、端口和“思考强度”。“思考强度”是模组特有的请求选项，关闭时首字最快。

## 账号认证

- **浏览器账号**：电脑端可以自动打开系统浏览器；手机端可以复制登录链接，在本机浏览器完成登录后返回 Folia。登录会话使用 Folium 的 secret 字段保存，以便续期。
- **WorkBuddy API Key**：仅保存在本次运行的模组主进程内存中，用于当前会话的请求；Folia 重启或模组停用后会清除，不写入模组配置或 secret 存储。

## 测试连接

模组面板的“测试 WorkBuddy 连接”会选择当前账号可用的模型发送一条极短消息，消耗少量 WorkBuddy 额度。该测试只验证模组到 WorkBuddy 的链路；Folia 到本机网关的链路可在 Folia 的 AI 服务页自行测试。

## 安全边界

- 服务只监听 `127.0.0.1`，不监听局域网地址。
- 所有 `/v1/*` 请求必须携带模组生成的随机 Bearer 网关密钥，比较使用常量时间。
- 模组不会调用 `window.electron.getSettings()` / `saveSettings()`，不会读取 Folia 的 AI 密钥，也不会保存 Folia 原生设置快照。
- 模组不会改写 Electron 默认会话或调用 `setProxy`、`closeAllConnections`；系统代理完全由 Folia 的 AI 服务设置决定。
- 模组不会修改 Folia 的 AI 设置页 DOM，不会插入样式、遮罩或禁用控件。
- 默认端口被占用时，网关会自动改用后面的可用端口，因此修改端口后应重新从模组面板复制地址。

## 支持范围

- OpenAI Chat Completions 流式请求。
- WorkBuddy 中国版和国际版的浏览器登录、令牌续期和临时 API Key。
- 本机兼容接口的模型列表 `GET /v1/models`。
- 思考强度选项；温度、流式传输和系统代理由 Folia 原设置控制。

暂不支持：

- Anthropic Messages 协议；中国版的 Claude 模型因此不会列入可用模型。
- WorkBuddy 的语音、视频、图片生成、签到和额度卡片。
- 在同一模组实例中同时登录多个 WorkBuddy 账号。

## 来源与风险

WorkBuddy 协议适配来自 Magpie 社区插件的 `packages/workbuddy`，按 MIT 许可证随本项目分发；来源提交和许可证见 `vendor/NOTICE.md` 与 `vendor/LICENSE.magpie-plugins`。

这不是 WorkBuddy 官方提供的 API 网关。使用订阅账号接入第三方客户端可能受 WorkBuddy 服务条款、账号风控或上游协议变化影响；请自行判断账号风险。

## 开发与打包

```powershell
npm test
npm run pack
```

`npm run pack` 会生成可本地安装的模组 zip。安装包只包含运行所需文件；命令会同时输出文件数与 SHA-256。

打包时会把 `client.mjs` 与 `main.cjs` 都写成带版本号的入口（例如 `client-0.5.1.mjs`、`main-0.5.1.cjs`），避免宿主继续复用旧模块。
