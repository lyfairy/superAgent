# 演示：从 mock 群消息到 PR

本演示通过 mock 群消息验证 Superagent 从需求到 PR 的完整闭环。

## 前置条件

- 本地已部署 dsh-superagent，并接入 mock 测试群。
- GitHub 账号 `lyfairy` 已登录，且对本仓库有写权限。

## 操作步骤

1. 在 mock 测试群发送一条 @Superagent 测试机器人 的消息，写明一个最小需求，例如「新增 `docs/DEMO.md`，并在 README 中补充演示说明」。
2. 等待机器人回复已受理，确认生成了 Ticket。
3. 等待 Ticket 执行完成，打开报告中给出的 PR 链接。
4. 在 PR 页面检查改动是否符合需求，并完成人工审阅。

## 预期结果

- mock 群消息触发一个 Ticket。
- Ticket 创建分支、提交改动，并打开一个待审阅的 PR。
- PR 中的改动与需求一致；演示流程不自动合并，审阅通过后由人工合并。
