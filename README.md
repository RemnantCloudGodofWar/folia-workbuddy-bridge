# WorkBuddy 本机网关（Folium 模组）

这是一个不修改 Folia 核心代码的模组。它在 `127.0.0.1` 上启动一个仅供本机访问的 OpenAI 兼容接口，把 Folia 的 AI 请求转交给 WorkBuddy 中国版或国际版，并自动接管 Folia 原生的 AI 服务设置。

## 来源与改造说明

本项目基于 [Magpie 社区插件仓库](https://github.com/magpie-community/plugins) 中的 WorkBuddy 插件改造而来，原插件目录为 [`packages/workbuddy`](https://github.com/magpie-community/plugins/tree/29812460fe11b9988ee32d4d8d744907ab271f2d/packages/workbuddy)。上游来源固定为提交 `29812460fe11b9988ee32d4d8d744907ab271f2d`，原实现按 MIT 许可证分发。本项目在其基础上增加了本机网关、Folia AI 设置接管、PC 与安卓适配以及模组设置界面；第三方来源与许可证全文见 `vendor/NOTICE.md` 和 `vendor/LICENSE.magpie-plugins`。

## 为什么是“本机网关”

Folia 当前没有把内置 AI 请求直接交给模组的公开钩子；但“OpenAI 兼容/自定义”设置允许填写自定义 API 地址和密钥。因此模组采用下面的结构：

```text
Folia 内置 AI
    ↓ OpenAI Chat Completions（127.0.0.1 + 本机随机密钥）
Folium 模组 main 入口
    ↓ WorkBuddy 登录续期、请求头、流式协议处理
WorkBuddy 中国版 / 国际版
```

模组启用后会保存原 AI 设置，并把 Folia 指向一个带随机路径令牌的私有桥接地址。原“AI 服务”页面会立即变灰、不可操作，并显示“此页已由 WorkBuddy 本机网关控制”。模型、登录、温度、流式传输、系统代理和连接测试全部移到本模组的设置区域。

接管完成后不需要手动填写地址或密钥。兼容接口地址和网关密钥仍会在模组面板显示，供其他客户端使用。原 AI 页面不会因为配置写入失败而重新开放编辑；如果 Folia 改动内部设置接口，面板会直接显示失败原因，并保持页面锁定。

## 桌面版与安卓版共用

当前同一份模组包面向两套宿主：

- 官方 PC 版：模组 main 入口运行在 Electron 主进程的 Node 中。
- 安卓移植版：使用其内置 Node 运行时，仍加载同一个 `main.cjs` 和 `client.mjs`。

PC 端通过 Folia 的 `getSettings` / `saveSettings` 写入原生 AI 设置。安卓端没有 Electron 桥，模组写入安卓版官方的 `folia.aiClientSettings.v1` 本地设置，再受控刷新一次 Folia，让内存里的 AI 设置 store 读取新值。只有配置实际变化或停用模组恢复快照时才会刷新，不会循环重载。

网关只依赖 `node:http` 和 Node 24 自带的标准 `fetch`、`Headers`、`Response`、`ReadableStream`。系统代理开启时才会调用 Electron 与安卓兼容层都提供的 `session.fetch` / `net.fetch`。当前安卓源码的嵌入式 Node 为 24.20.0，并已允许明文回环流量，因此不需要再维护一份桌面/安卓分叉代码。

PC 上的系统代理通过 Electron 的 Chromium 网络栈使用操作系统代理。当前安卓移植版的宿主把 `resolveProxy` 固定为 `DIRECT`，模组已调用同一网络栈接口，但无法读取安卓系统的 HTTP 代理设置；VPN/TUN 透明代理仍可正常工作。本次验证在 Windows Node 上完成；没有连接真实 WorkBuddy 账号，也没有在安卓真机上做最终验收。

## 安装

1. 在 Folia 的“设置 → 模组”中本地安装 `folia-workbuddy-bridge-0.3.4.zip`。
2. 启用模组并展开它的设置区域。
3. 选择 WorkBuddy 中国版或国际版。
4. 账号登录支持两种方案，同一份模组包都可使用：
   - 电脑端：保持“电脑端：自动打开系统浏览器”，点击“浏览器登录”后由 Folia 宿主打开系统浏览器。
   - 手机端：选择“手机端：复制链接后用本机浏览器打开”，点击“复制登录链接”，再粘贴到本机浏览器完成登录。
   也可以改选“WorkBuddy API Key”并粘贴密钥。
5. “默认模型”只有一组控件：从同一个下拉框选择模型，或点击旁边的“获取可用模型”刷新列表。该行会显示正在获取、成功数量或失败原因；失败时仍保留当前模型和可用的内置模型。升级后如果宿主仍在运行旧版主进程，会自动回退到旧模型接口，不会因缺少新接口而报 `rpc-not-found`。
6. 在同一页设置温度、流式传输和系统代理，再点击“应用设置”。

手机端完成浏览器登录后可直接返回 Folia，不需要关闭浏览器或手动抓取 Cookie。模组面板在回到前台时会重新读取主进程中的登录会话并刷新账号和模型状态；即使面板在后台被重建，也会从主进程恢复最近一次登录记录。WorkBuddy 首次登录状态轮询窗口为 5 分钟，超时后重新发起登录即可。

启用后返回 Folia 的“AI 服务”页面，原表单应呈灰色只读状态并显示接管提示。

## 自动接管与手动回退

模组会同步设置下列 Folia 原生选项：

- 提供商：OpenAI 兼容 / 自定义
- 接口地址：模组生成的私有桥接地址
- API Key：模组随机生成的网关密钥
- 模型、温度、流式传输
- 系统代理：Folia 到本机网关保持关闭，改由模组请求 WorkBuddy 时使用

兼容接口仍可给其他本机客户端手动使用：

| 客户端设置 | 应填内容 |
| --- | --- |
| API 地址 / Base URL | 模组面板中的 `http://127.0.0.1:17891/v1`；端口冲突时以面板实际地址为准 |
| API Key | 模组生成的“网关密钥” |
| 模型 | 从面板的“默认模型”下拉框选择，例如中国版的 `deepseek-v4.1-flash`，或国际版的 `default-model` |

模组自己的“测试 WorkBuddy 连接”会使用当前保存的模型、温度和认证设置发送一条极短消息，消耗少量 WorkBuddy 额度。

如果 AI 主题生成较慢，模组面板底部会显示“上次请求”的耗时：等待 WorkBuddy 响应头、读取完整正文、本机网关总计。安卓“最近日志”不转发模组主进程日志，因此以面板中的这一行作为主要诊断入口。

## 安全边界

- 服务只监听 `127.0.0.1`，不监听局域网地址。
- 所有 `/v1/*` 请求必须携带模组生成的随机 Bearer 密钥。
- 自动接管使用带随机路径令牌的 `/bridge/<token>/v1`；普通浏览器网页不知道这个令牌。
- WorkBuddy 账号会话和 API Key 使用 Folium 的 `secret` 字段保存；模组不会把值写进普通设置、视觉配置导出或日志。
- 安卓当前内置 Node 宿主会把模组 secret 写在本应用私有目录中；其安全强度取决于安卓移植版的宿主实现。
- 默认端口被占用时，网关自动改用后面的可用端口，因此升级或重启后应确认 Folia 中填写的地址仍与模组面板一致。
- PC 端停用模组时会恢复接管前的地址、模型、温度、流式传输和代理开关。PC 版 Folia 不会向模组提供已保存的 API 密钥，因此原 OpenAI 兼容密钥无法备份；如果此前填写过自定义密钥，停用后需要重新填写。安卓端保存完整原始本地设置，停用后可一并恢复。
- 页面锁定依赖当前 Folia 的设置页 DOM；安卓接管依赖其 `folia.aiClientSettings.v1` 设置结构。两者都不属于稳定的模组公开 API，Folia 后续若改动这些内部结构，需要更新模组适配。

## 当前支持范围

- OpenAI Chat Completions 流式请求。
- 自动接管 Folia AI 服务，并把原设置页锁定为只读提示。
- 模组内统一设置默认模型、可用模型查询、登录设备方案、温度、流式传输、系统代理和连接测试。
- 流式关闭时，模组会把 WorkBuddy 的流式回复收集成普通 JSON。
- 中国版和国际版的浏览器登录、令牌续期和 API Key。
- 模型列表查询；中国版只列出可通过 Chat Completions 使用的模型。

暂不支持：

- Anthropic Messages 协议；中国版的 Claude 模型因此不会列入可用模型。
- WorkBuddy 的语音、视频、图片生成、签到和额度卡片。
- 在同一模组实例中同时登录多个 WorkBuddy 账号。
- 安卓宿主当前不提供系统 HTTP 代理解析；系统代理开关只对宿主网络栈实际支持的代理方式生效。

## 来源与风险

WorkBuddy 协议适配来自 Magpie 社区插件的 `packages/workbuddy`，按 MIT 许可证随本项目分发；来源提交和许可证见 `vendor/NOTICE.md` 与 `vendor/LICENSE.magpie-plugins`。

这不是 WorkBuddy 官方提供的 API 网关。使用订阅账号接入第三方客户端可能受 WorkBuddy 服务条款、账号风控或上游协议变化影响；请自行判断账号风险。

## 开发与打包

```powershell
npm test
npm run pack
```

`npm run pack` 会生成可本地安装的模组 zip。
安装包只包含运行所需文件；命令会同时输出文件数与 SHA-256。
打包时会把 `client.mjs` 与 `main.cjs` 都写成带版本号的入口（例如 `client-0.3.4.mjs`、`main-0.3.4.cjs`），避免宿主继续复用旧模块，或让新界面调用到尚未重载的旧主进程接口。
