import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9399;
const profile = join(tmpdir(), `soofun-tick-${Date.now()}`);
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
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
const send = (method, params = {}) => { const i = ++id; return new Promise((res) => { pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); };
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false, screenWidth: 1440, screenHeight: 1000 });
await send('Page.navigate', { url: 'http://localhost:4321/' });
await sleep(1500);
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
console.log(await ev(`JSON.stringify((() => {
  const el = document.querySelector('.tick');
  const cs = getComputedStyle(el);
  const kids = [...el.children].map((c) => {
    const r = c.getBoundingClientRect();
    const s = getComputedStyle(c);
    return { tag: c.tagName, cls: String(c.className.baseVal ?? c.className), top: Math.round(r.top), h: Math.round(r.height), mt: s.marginTop, mb: s.marginBottom, va: s.verticalAlign };
  });
  return { h: el.offsetHeight, scrollH: el.scrollHeight, display: cs.display, align: cs.alignItems, minHeight: cs.minHeight, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, kids };
})())`));
chrome.kill();
await sleep(300);
process.exit(0);
