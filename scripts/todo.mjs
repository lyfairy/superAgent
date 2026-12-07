#!/usr/bin/env node
// scripts/todo.mjs — Minimal CLI todo tool (Node ≥22, zero dependencies)

import { readFileSync, writeFileSync, mkdirSync, unlinkSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const DEFAULT_FILE = './.todo/todos.json';

// ── Helpers ──────────────────────────────────────────────────────────────────

function printUsage() {
  const lines = [
    'Usage: node scripts/todo.mjs <command> [options]',
    '',
    'Commands:',
    '  add <text> [--due YYYY-MM-DD] [--tag <tag>]   Add a todo',
    '  list [--all|--open|--done] [--tag <tag>]       List todos',
    '  done <id>                                      Mark todo as done',
    '  rm <id>                                        Remove a todo',
    '  stats                                          Show statistics',
    '',
    'Options:',
    '  --file <path>   Use a custom storage file (default: ./.todo/todos.json)',
    '  --self-test     Run built-in self-test',
  ];
  console.log(lines.join('\n'));
}

function isValidDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

function loadData(filePath) {
  if (!existsSync(filePath)) {
    return { nextId: 1, items: [] };
  }
  const raw = readFileSync(filePath, 'utf8').trim();
  if (!raw) {
    return { nextId: 1, items: [] };
  }
  return JSON.parse(raw);
}

function saveData(filePath, data) {
  const dir = dirname(filePath);
  if (dir && dir !== '.' && !existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function parseArgs(argv) {
  // Extract --file from anywhere in argv
  let file = DEFAULT_FILE;
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--file') {
      if (i + 1 >= argv.length) {
        console.error('todo: --file requires a path argument');
        process.exit(1);
      }
      file = argv[++i];
    } else {
      rest.push(argv[i]);
    }
  }
  return { file, args: rest };
}

// ── Commands ─────────────────────────────────────────────────────────────────

function cmdAdd(data, argv) {
  if (argv.length === 0) {
    console.error('todo: add requires a text argument');
    process.exit(1);
  }

  let due = null;
  let tag = null;
  const textParts = [];

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--due') {
      if (i + 1 >= argv.length) {
        console.error('todo: --due requires a value');
        process.exit(1);
      }
      due = argv[++i];
      if (!isValidDate(due)) {
        console.error(`todo: invalid due date: ${due}`);
        process.exit(1);
      }
    } else if (argv[i] === '--tag') {
      if (i + 1 >= argv.length) {
        console.error('todo: --tag requires a value');
        process.exit(1);
      }
      tag = argv[++i];
    } else {
      textParts.push(argv[i]);
    }
  }

  const text = textParts.join(' ');
  if (!text) {
    console.error('todo: add requires a text argument');
    process.exit(1);
  }

  const id = data.nextId++;
  const item = {
    id,
    text,
    done: false,
    createdAt: new Date().toISOString(),
  };
  if (due) item.due = due;
  if (tag) item.tag = tag;

  data.items.push(item);
  console.log(`已添加 #${id} ${text}`);
}

function cmdList(data, argv) {
  let filter = 'open'; // default: open
  let tagFilter = null;

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--all') {
      filter = 'all';
    } else if (argv[i] === '--open') {
      filter = 'open';
    } else if (argv[i] === '--done') {
      filter = 'done';
    } else if (argv[i] === '--tag') {
      if (i + 1 >= argv.length) {
        console.error('todo: --tag requires a value');
        process.exit(1);
      }
      tagFilter = argv[++i];
    } else {
      console.error(`todo: unknown option for list: ${argv[i]}`);
      process.exit(1);
    }
  }

  let items = data.items;

  if (filter === 'open') {
    items = items.filter((it) => !it.done);
  } else if (filter === 'done') {
    items = items.filter((it) => it.done);
  }

  if (tagFilter) {
    items = items.filter((it) => it.tag === tagFilter);
  }

  items.sort((a, b) => a.id - b.id);

  if (items.length === 0) {
    console.log('（暂无任务）');
    return;
  }

  for (const it of items) {
    const mark = it.done ? 'x' : ' ';
    const due = it.due || '----';
    const tagStr = it.tag ? ` [${it.tag}]` : '';
    console.log(`#${it.id} [${mark}] ${due} ${it.text}${tagStr}`);
  }
}

function cmdDone(data, argv) {
  if (argv.length === 0) {
    console.error('todo: done requires an id argument');
    process.exit(1);
  }
  const id = parseInt(argv[0], 10);
  if (isNaN(id)) {
    console.error(`todo: invalid id: ${argv[0]}`);
    process.exit(1);
  }
  const item = data.items.find((it) => it.id === id);
  if (!item) {
    console.error(`todo: item #${id} not found`);
    process.exit(1);
  }
  item.done = true;
  console.log(`已完成 #${id}`);
}

function cmdRm(data, argv) {
  if (argv.length === 0) {
    console.error('todo: rm requires an id argument');
    process.exit(1);
  }
  const id = parseInt(argv[0], 10);
  if (isNaN(id)) {
    console.error(`todo: invalid id: ${argv[0]}`);
    process.exit(1);
  }
  const idx = data.items.findIndex((it) => it.id === id);
  if (idx === -1) {
    console.error(`todo: item #${id} not found`);
    process.exit(1);
  }
  data.items.splice(idx, 1);
  console.log(`已删除 #${id}`);
}

function cmdStats(data) {
  const total = data.items.length;
  const doneCount = data.items.filter((it) => it.done).length;
  const openCount = total - doneCount;
  console.log(`未完成：${openCount} / 已完成：${doneCount} / 总计：${total}`);
}

// ── Self-test ────────────────────────────────────────────────────────────────

function runSelfTest() {
  const tmpFile = join(tmpdir(), `todo-self-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);

  try {
    // Clean up any leftover
    if (existsSync(tmpFile)) unlinkSync(tmpFile);

    // add
    let data = loadData(tmpFile);
    cmdAdd(data, ['Task', 'one']);
    saveData(tmpFile, data);

    data = loadData(tmpFile);
    cmdAdd(data, ['Task', 'two', '--due', '2026-12-31', '--tag', 'work']);
    saveData(tmpFile, data);

    // list (default = open)
    data = loadData(tmpFile);
    console.log('--- list (open) ---');
    cmdList(data, []);

    // done 1
    data = loadData(tmpFile);
    cmdDone(data, ['1']);
    saveData(tmpFile, data);

    // list (open after done 1)
    data = loadData(tmpFile);
    console.log('--- list (open after done 1) ---');
    cmdList(data, []);

    // list --all
    data = loadData(tmpFile);
    console.log('--- list --all ---');
    cmdList(data, ['--all']);

    // rm 2
    data = loadData(tmpFile);
    cmdRm(data, ['2']);
    saveData(tmpFile, data);

    // list (should be empty)
    data = loadData(tmpFile);
    console.log('--- list (after rm) ---');
    cmdList(data, []);

    // stats
    data = loadData(tmpFile);
    console.log('--- stats ---');
    cmdStats(data);

    // tag filter
    data = loadData(tmpFile);
    cmdAdd(data, ['Tagged', 'item', '--tag', 'work']);
    cmdAdd(data, ['Other', 'item', '--tag', 'personal']);
    saveData(tmpFile, data);

    data = loadData(tmpFile);
    console.log('--- list --tag work ---');
    cmdList(data, ['--tag', 'work']);

    // Error paths
    console.log('--- error paths ---');

    // done 99 → should exit 1
    try {
      data = loadData(tmpFile);
      const origExit = process.exit;
      let exitCode = null;
      process.exit = (code) => { exitCode = code; throw new Error('__exit__'); };
      try {
        cmdDone(data, ['99']);
      } catch (e) {
        if (e.message !== '__exit__') throw e;
      }
      process.exit = origExit;
      if (exitCode !== 1) throw new Error(`Expected exit 1 for done 99, got ${exitCode}`);
      console.log('done 99 → exit 1 ✓');
    } catch (e) {
      if (e.message !== '__exit__') throw e;
    }

    // add with no text → exit 1
    try {
      const origExit2 = process.exit;
      let exitCode2 = null;
      process.exit = (code) => { exitCode2 = code; throw new Error('__exit__'); };
      try {
        cmdAdd(data, []);
      } catch (e) {
        if (e.message !== '__exit__') throw e;
      }
      process.exit = origExit2;
      if (exitCode2 !== 1) throw new Error(`Expected exit 1 for add no text, got ${exitCode2}`);
      console.log('add no text → exit 1 ✓');
    } catch (e) {
      if (e.message !== '__exit__') throw e;
    }

    // invalid --due → exit 1
    try {
      const origExit3 = process.exit;
      let exitCode3 = null;
      process.exit = (code) => { exitCode3 = code; throw new Error('__exit__'); };
      try {
        cmdAdd(data, ['some', 'text', '--due', 'not-a-date']);
      } catch (e) {
        if (e.message !== '__exit__') throw e;
      }
      process.exit = origExit3;
      if (exitCode3 !== 1) throw new Error(`Expected exit 1 for invalid due, got ${exitCode3}`);
      console.log('invalid --due → exit 1 ✓');
    } catch (e) {
      if (e.message !== '__exit__') throw e;
    }

    console.log('self-test OK');
  } finally {
    // Clean up temp file
    if (existsSync(tmpFile)) {
      try { unlinkSync(tmpFile); } catch { /* ignore */ }
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

function main() {
  const argv = process.argv.slice(2);

  if (argv.length === 0) {
    printUsage();
    process.exit(2);
  }

  // Check for --self-test first
  if (argv.includes('--self-test')) {
    runSelfTest();
    process.exit(0);
  }

  const { file, args } = parseArgs(argv);

  if (args.length === 0) {
    printUsage();
    process.exit(2);
  }

  const command = args[0];
  const cmdArgs = args.slice(1);

  // Ensure storage directory exists
  const dir = dirname(file);
  if (dir && dir !== '.' && !existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const data = loadData(file);

  switch (command) {
    case 'add':
      cmdAdd(data, cmdArgs);
      saveData(file, data);
      break;
    case 'list':
      cmdList(data, cmdArgs);
      break;
    case 'done':
      cmdDone(data, cmdArgs);
      saveData(file, data);
      break;
    case 'rm':
      cmdRm(data, cmdArgs);
      saveData(file, data);
      break;
    case 'stats':
      cmdStats(data);
      break;
    default:
      console.error(`todo: unknown command: ${command}`);
      process.exit(1);
  }
}

main();
