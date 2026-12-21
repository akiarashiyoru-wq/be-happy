// 线上预览站调试：收集 console/异常 + 页面内 fetch 测试
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9377;
const profile = join(tmpdir(), `soofun-dbg2-${Date.now()}`);
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i += 1) {
  try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch {}
  await sleep(250);
}
const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const logs = [];
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    logs.push(`[console.${m.params.type}] ${text.slice(0, 200)}`);
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push(`[exception] ${d.text} ${d.exception?.description?.slice(0, 300) || ''} @${d.url || ''}:${d.lineNumber || ''}`);
  }
  if (m.method === 'Log.entryAdded') {
    logs.push(`[log.${m.params.entry.level}] ${String(m.params.entry.text).slice(0, 200)} ${m.params.entry.url || ''}`);
  }
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
});
const send = (method, params = {}) => { const i = ++id; return new Promise((res) => { pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); };
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false, screenWidth: 1440, screenHeight: 1000 });
await send('Page.navigate', { url: 'https://articles-preview.be-happy-6ne.pages.dev/' });
await sleep(9000);
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
console.log('state:', await ev(`JSON.stringify({
  status: document.querySelector('[data-home-status]')?.dataset.state,
  strip: document.querySelector('[data-market-strip]')?.dataset.state,
  prediction: document.querySelector('[data-home-prediction]')?.dataset.state,
})`));
console.log('fetchTest:', await ev(`fetch('https://soofun-api-preview.lwmoonmoe.workers.dev/v1/market', { credentials: 'omit' }).then((r) => 'ok ' + r.status).catch((e) => 'ERR ' + e.message)`));
console.log('scriptTags:', await ev(`[...document.querySelectorAll('script[type=module],script[src]')].map((s) => s.src).join(' | ')`));
console.log('--- logs ---');
console.log(logs.slice(0, 40).join('\n'));
chrome.kill();
await sleep(300);
process.exit(0);
