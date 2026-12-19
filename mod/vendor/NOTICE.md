# 第三方来源

`workbuddy.mjs` 来自：

- 仓库：`https://github.com/magpie-community/plugins`
- 目录：`packages/workbuddy`
- 提交：`29812460fe11b9988ee32d4d8d744907ab271f2d`
- 包版本：`0.2.75`
- 许可证：MIT，全文见 `LICENSE.magpie-plugins`

本模组在供应商文件上做了最小修改：通过 `withWorkBuddyFetch` 为本模组发起的请求选择 Node 直连或 Electron 系统代理网络栈，其余 WorkBuddy 协议逻辑保持原样。主接入仍使用 `WorkBuddyAuthPlugin` 和 `WorkBuddyAIAuthPlugin` 的公开钩子。
