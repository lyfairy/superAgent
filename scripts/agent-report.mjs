#!/usr/bin/env node
// scripts/agent-report.mjs — Superagent 日报生成器
// 单文件，无第三方依赖，Node >= 22，使用内置 fetch。
// 用法：node scripts/agent-report.mjs [--api <base-url>] [--json] [--self-test]

const DEFAULT_API = "http://127.0.0.1:3082";
const TIMEOUT_MS = 5000;
const TITLE_LIMIT = 60;
const PREVIEW_LIMIT = 80;
const TZ = "Asia/Shanghai";

// ─── 参数解析 ───────────────────────────────────────────────
function parseArgs(argv) {
  const args = { api: null, json: false, selfTest: false };
  const raw = argv.slice(2);
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    if (a === "--api") {
      const v = raw[++i];
      if (!v) {
        process.stderr.write("agent-report: --api requires a value\n");
        process.exit(2);
      }
      args.api = v;
    } else if (a === "--json") {
      args.json = true;
    } else if (a === "--self-test") {
      args.selfTest = true;
    } else {
      process.stderr.write(`agent-report: unknown argument: ${a}\n`);
      process.exit(2);
    }
  }
  return args;
}

// ─── 自检假数据 ──────────────────────────────────────────────
function selfTestData() {
  const now = new Date();
  return {
    tickets: {
      total: 4,
      items: [
        { id: "abc001", stage: "working", title: "FEAT-101：实现用户登录页面", directory: "login-page", updatedAt: now.toISOString() },
        { id: "abc002", stage: "working", title: "FEAT-102：修复表格排序异常", directory: "table-sort", updatedAt: now.toISOString() },
        { id: "abc003", stage: "person", title: "FEAT-103：等待人工确认 API 设计", directory: "api-design", updatedAt: now.toISOString() },
        { id: "abc004", stage: "open", title: "FEAT-104：新增数据导出功能", directory: "export", updatedAt: now.toISOString() },
      ],
    },
    decisions: {
      items: [
        { kind: "accept", outcome: "assigned", at: now.toISOString(), strength: "explicit", preview: "接受 FEAT-101 需求，分配给 worker 实现登录页面。" },
        { kind: "accept", outcome: "assigned", at: now.toISOString(), strength: "explicit", preview: "接受 FEAT-102 表格排序修复。" },
        { kind: "progress", outcome: "pr_opened", at: now.toISOString(), strength: "explicit", preview: "PR #42 已创建，等待 review。" },
      ],
    },
  };
}

// ─── 网络请求 ────────────────────────────────────────────────
async function fetchJSON(baseUrl, path) {
  const url = new URL(path, baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url.href, {
      signal: controller.signal,
      headers: { "x-orchestrator-request": "1" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error(`timeout after ${TIMEOUT_MS}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAll(baseUrl) {
  const [tickets, decisions] = await Promise.all([
    fetchJSON(baseUrl, "/orchestrator/api/tickets"),
    fetchJSON(baseUrl, "/orchestrator/api/decisions?limit=50"),
  ]);
  return { tickets, decisions };
}

// ─── 格式化工具 ──────────────────────────────────────────────
function formatDateTime(date) {
  const fmt = new Intl.DateTimeFormat("zh-CN", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  // 输出形如 "2026/12/07 20:25"，替换为 "2026-12-07 20:25"
  return fmt.format(date).replace(/\//g, "-");
}

function formatTimeHMS(date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return fmt.format(date);
}

function truncate(text, limit) {
  if (!text) return "";
  // 折叠换行
  const flat = text.replace(/[\r\n]+/g, " ").trim();
  if (flat.length <= limit) return flat;
  return flat.slice(0, limit) + "…";
}

function byStage(items) {
  const map = {};
  for (const it of items) {
    const s = it.stage || "unknown";
    map[s] = (map[s] || 0) + 1;
  }
  return map;
}

// ─── Markdown 渲染 ──────────────────────────────────────────
function renderMarkdown(data) {
  const { tickets, decisions } = data;
  const items = tickets.items || [];
  const decisionItems = decisions.items || [];
  const now = formatDateTime(new Date());
  const stageMap = byStage(items);

  const lines = [];
  lines.push(`# Superagent 日报 · ${now}`);
  lines.push("");

  // 总览
  lines.push("## 总览");
  lines.push("");
  const total = tickets.total ?? items.length;
  const parts = [];
  for (const s of ["open", "working", "person"]) {
    if (stageMap[s]) parts.push(`${s} ${stageMap[s]}`);
  }
  const distro = parts.length ? parts.join(" / ") : "";
  lines.push(`在办 Ticket：${total}${distro ? `（${distro}）` : ""}`);
  lines.push("");

  // 进行中
  lines.push("## 进行中（working）");
  lines.push("");
  const working = items.filter((i) => i.stage === "working");
  if (working.length === 0) {
    lines.push("（无）");
  } else {
    for (const t of working) {
      const shortId = (t.id || "").slice(0, 8);
      lines.push(`- ${shortId} ${truncate(t.title, TITLE_LIMIT)} — ${t.directory || ""}`);
    }
  }
  lines.push("");

  // 等待人工
  lines.push("## 等待人工（person）");
  lines.push("");
  const person = items.filter((i) => i.stage === "person");
  if (person.length === 0) {
    lines.push("（无）");
  } else {
    for (const t of person) {
      const shortId = (t.id || "").slice(0, 8);
      lines.push(`- ${shortId} ${truncate(t.title, TITLE_LIMIT)} — ${t.directory || ""}`);
    }
  }
  lines.push("");

  // 最近决定
  lines.push("## 最近决定（最近 10 条）");
  lines.push("");
  const recent = decisionItems.slice(0, 10);
  if (recent.length === 0) {
    lines.push("（无）");
  } else {
    for (const d of recent) {
      const time = d.at ? formatTimeHMS(new Date(d.at)) : "";
      const preview = truncate(d.preview, PREVIEW_LIMIT);
      lines.push(`- ${time} ${d.kind}/${d.outcome} · ${preview}`);
    }
  }
  lines.push("");

  return lines.join("\n");
}

// ─── JSON 输出 ───────────────────────────────────────────────
function renderJSON(data) {
  const { tickets, decisions } = data;
  const items = tickets.items || [];
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      tickets: {
        total: tickets.total ?? items.length,
        byStage: byStage(items),
      },
      items: items.map((t) => ({
        id: t.id,
        stage: t.stage,
        title: t.title,
        directory: t.directory,
        updatedAt: t.updatedAt,
      })),
      decisions: (decisions.items || []).map((d) => ({
        kind: d.kind,
        outcome: d.outcome,
        at: d.at,
        strength: d.strength,
        preview: d.preview,
      })),
    },
    null,
    2,
  );
}

// ─── 主流程 ──────────────────────────────────────────────────
async function main() {
  const args = parseArgs(process.argv);
  const baseUrl = args.api || process.env.SUPERAGENT_API || DEFAULT_API;

  let data;
  if (args.selfTest) {
    data = selfTestData();
  } else {
    try {
      data = await fetchAll(baseUrl);
    } catch (err) {
      process.stderr.write(`agent-report: cannot reach ${baseUrl}: ${err.message}\n`);
      process.exit(1);
    }
  }

  if (args.json) {
    process.stdout.write(renderJSON(data) + "\n");
  } else {
    process.stdout.write(renderMarkdown(data));
  }

  if (args.selfTest) {
    // 自检模式：验证输出可解析，然后打印 OK
    if (args.json) {
      // 验证 JSON 可解析
      JSON.parse(renderJSON(data));
    } else {
      // 验证 Markdown 包含必要章节
      const md = renderMarkdown(data);
      for (const heading of ["# Superagent 日报", "## 总览", "## 进行中（working）", "## 等待人工（person）", "## 最近决定（最近 10 条）"]) {
        if (!md.includes(heading)) {
          process.stderr.write(`agent-report: self-test failed: missing heading "${heading}"\n`);
          process.exit(1);
        }
      }
    }
    process.stdout.write("self-test OK\n");
  }

  process.exit(0);
}

main();
