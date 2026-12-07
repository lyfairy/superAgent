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

## 日报工具

使用 `scripts/agent-report.mjs` 一条命令生成当日工作报告 Markdown。单文件，无第三方依赖，Node >= 22。

```bash
# 生成 Markdown 日报（默认连接 http://127.0.0.1:3082）
node scripts/agent-report.mjs

# 指定 API 地址
node scripts/agent-report.mjs --api http://127.0.0.1:3082

# 输出 JSON 格式
node scripts/agent-report.mjs --json

# 自检模式（使用内置假数据，不访问网络）
node scripts/agent-report.mjs --self-test
```

**参数说明：**

| 参数 | 说明 |
|------|------|
| `--api <url>` | 面板 API 地址，默认 `http://127.0.0.1:3082`，也可通过环境变量 `SUPERAGENT_API` 设置 |
| `--json` | 输出 JSON 格式而非 Markdown |
| `--self-test` | 使用内置假数据自检，不访问网络 |

**退出码：**

- `0` — 成功（self-test 模式会额外打印 `self-test OK`）
- `1` — 网络或 HTTP 请求失败
- `2` — 未知参数
