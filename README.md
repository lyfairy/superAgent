# superAgent

Working repository for the DeepSeek Super-agent prototype.

---

This repository is watched by a local [dsh-superagent](https://github.com/deepseek-ai/dsh-superagent-prototype) instance.
Allowed GitHub account: `lyfairy`. Mention `@lyfairy` in an issue comment to open a Ticket.

## 快速开始

1. 克隆仓库后，在根目录运行：

   ```bash
   bash scripts/hello.sh
   ```

2. 脚本会输出 `Superagent demo OK`，表示本地演示环境就绪。

## Todo 工具

```bash
node scripts/todo.mjs add "写周报" --due 2026-12-08 --tag work
node scripts/todo.mjs list              # 默认列出未完成项
node scripts/todo.mjs done 1            # 标记 #1 完成
node scripts/todo.mjs rm 1              # 删除 #1
node scripts/todo.mjs stats             # 未完成 / 已完成 / 总计
```
