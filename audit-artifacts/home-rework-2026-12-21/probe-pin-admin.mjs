// 补充机械验证：置顶排序 + admin pin 端点鉴权（结果写 pinned-admin-check.json）
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync } from 'node:fs';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9355;
const profile = join(tmpdir(), `soofun-pin-${Date.now()}`);
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i += 1) {
  try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch {}
  await sleep(250);
}

const result = {};
{
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
  const send = (method, params = {}) => { const i = ++id; return new Promise((res) => { pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); };
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:4321/' });
  await sleep(1500);
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;

  // 置顶排序：把第 3 行标为置顶并重新派发统计事件 → 置顶行应排到最前
  result.pinSort = await ev(`(() => new Promise((resolve) => {
    const feed = document.querySelector('[data-feed]');
    const rows = [...feed.querySelectorAll('[data-topic]')].filter((r) => !r.hidden);
    if (rows.length < 2) { resolve({ error: 'not enough rows' }); return; }
    const last = rows[rows.length - 1];
    last.dataset.pinned = 'true';
    const badge = last.querySelector('[data-pinned-badge]');
    if (badge) badge.hidden = false;
    feed.dispatchEvent(new Event('soofun:content-stats'));
    setTimeout(() => {
      const after = [...feed.querySelectorAll('[data-topic]')].filter((r) => !r.hidden);
      resolve({ firstId: after[0]?.dataset.id, firstIsPinned: after[0] === last, order: after.map((r) => r.dataset.id) });
    }, 300);
  }))()`);

  // admin pin 端点：未登录应 403 admin_required（鉴权路径可用）
  result.adminPinNoAuth = await ev(`fetch('http://localhost:8787/v1/admin/articles/pin', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ articleId: 'aliyun-ai-benefit', action: 'pin', reason: '本地联调验证' }),
  }).then((r) => r.status + ' ' + (r.body ? '' : '')).then(async (s) => s)`);
  result.adminPinBody = await ev(`fetch('http://localhost:8787/v1/admin/articles/pin', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'omit',
    body: JSON.stringify({ articleId: 'aliyun-ai-benefit', action: 'pin', reason: '本地联调验证' }),
  }).then(async (r) => JSON.stringify({ status: r.status, body: await r.json() }))`);

  // admin 页面表单存在性
  const adminTab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const ws2 = new WebSocket(adminTab.webSocketDebuggerUrl);
  await new Promise((r) => ws2.addEventListener('open', r, { once: true }));
  let id2 = 0; const pend2 = new Map();
  ws2.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); if (m.id && pend2.has(m.id)) { pend2.get(m.id)(m.result); pend2.delete(m.id); } });
  const send2 = (method, params = {}) => { const i = ++id2; return new Promise((res) => { pend2.set(i, res); ws2.send(JSON.stringify({ id: i, method, params })); }); };
  await send2('Page.enable');
  await send2('Page.navigate', { url: 'http://localhost:4321/admin/' });
  await sleep(1200);
  result.adminForm = (await send2('Runtime.evaluate', { expression: `JSON.stringify({
    hasForm: !!document.querySelector('[data-admin-action="pin"]'),
    fields: [...(document.querySelector('[data-admin-action="pin"]')?.elements || [])].map((el) => el.name),
  })`, returnByValue: true })).result?.value;
  await fetch(`http://127.0.0.1:${port}/json/close/${adminTab.id}`).catch(() => {});
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
}
chrome.kill();
await sleep(300);
writeFileSync('E:/aws/be-happy/audit-artifacts/home-rework-2026-12-21/pinned-admin-check.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
process.exit(0);
