// 修复 www CORS 后的生产复验：apex 与 www 两域对照
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync } from 'node:fs';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9368;
const profile = join(tmpdir(), `soofun-postfix-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\home-rework-2026-12-21';
const API = 'https://soofun-api-production.akiarashiyoru.workers.dev';

const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function getJson(path) { for (let i = 0; i < 60; i += 1) { try { const r = await fetch(`http://127.0.0.1:${port}${path}`); if (r.ok) return r.json(); } catch {} await sleep(250); } throw new Error('CDP unavailable'); }
class Cdp { constructor(url) { this.id = 1; this.pending = new Map(); this.onEvent = null; this.ws = new WebSocket(url); this.ready = new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', rej, { once: true }); }); this.ws.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); if (!m.id) { if (this.onEvent) this.onEvent(m); return; } const p = this.pending.get(m.id); if (!p) return; this.pending.delete(m.id); if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result); }); } async send(method, params = {}) { await this.ready; const id = this.id++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); }); } close() { this.ws.close(); } }
async function ev(c, expression) { const r = await c.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'eval failed'); return r.result.value; }

const DESKTOP = { width: 1440, height: 1000, deviceScaleFactor: 1, screenWidth: 1440, screenHeight: 1000, mobile: false };
const results = { generatedAt: new Date().toISOString(), cors: {}, domains: {} };

async function checkDomain(origin, label) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const c = new Cdp(target.webSocketDebuggerUrl);
  const logs = { consoleErrors: [], pageErrors: [], failedRequests: [], httpErrors: [] };
  c.onEvent = (m) => { const p = m.params || {};
    if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') logs.consoleErrors.push((p.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 240));
    else if (m.method === 'Runtime.exceptionThrown') logs.pageErrors.push(String(p.exceptionDetails?.exception?.description || '').slice(0, 240));
    else if (m.method === 'Network.responseReceived' && p.response?.status >= 400) logs.httpErrors.push(p.response.status + ' ' + p.response.url);
    else if (m.method === 'Network.loadingFailed') logs.failedRequests.push(p.errorText); };
  try {
    await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
    await c.send('Emulation.setDeviceMetricsOverride', DESKTOP);
    await c.send('Page.navigate', { url: origin + '/' });
    for (let i = 0; i < 60; i += 1) { await sleep(200); const pending = await ev(c, `document.readyState === 'complete' && [...document.querySelectorAll('[data-state]')].every((el) => el.dataset.state !== 'loading')`); if (pending) break; }
    await sleep(700);
    results.domains[label] = {
      home: JSON.parse(await ev(c, `JSON.stringify({
        status: document.querySelector('[data-home-status]')?.dataset.state,
        prediction: document.querySelector('[data-home-prediction]')?.dataset.state,
        strip: document.querySelector('[data-market-strip]')?.dataset.state,
        statsText: [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim()),
        views: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).map((r) => r.querySelector('[data-topic-views]')?.textContent?.trim() || ''),
        topicCount: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).length,
        hotCount: document.querySelectorAll('.hot-card').length,
        overflow: document.scrollingElement.scrollWidth <= window.innerWidth,
      })`)),
      ...logs,
    };
    const metrics = await c.send('Page.getLayoutMetrics'); const size = metrics.cssContentSize || metrics.contentSize;
    const shot = await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
    writeFileSync(join(outDir, `prod-postfix-${label}-full.png`), Buffer.from(shot.data, 'base64'));
    // 文章页
    logs.consoleErrors.length = 0; logs.pageErrors.length = 0; logs.failedRequests.length = 0; logs.httpErrors.length = 0;
    await c.send('Page.navigate', { url: origin + '/blog/aliyun-ai-benefit/' });
    await sleep(1800);
    results.domains[label].article = JSON.parse(await ev(c, `JSON.stringify({
      hasActivity: !!document.querySelector('.activity'),
      hasVerified: document.body.innerText.includes('已核实'),
      noPlaceholder: !document.body.innerText.includes('以原文为准：'),
      viewsShown: (document.body.innerText.match(/阅读\\s*\\d+/) || [''])[0],
    })`));
    results.domains[label].articleLogs = { consoleErrors: logs.consoleErrors.slice(), httpErrors: logs.httpErrors.slice(), pageErrors: logs.pageErrors.slice(), failedRequests: logs.failedRequests.slice() };
  } finally { await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {}); c.close(); }
}

try {
  await getJson('/json/version');
  for (const origin of ['https://soofun.icu', 'https://www.soofun.icu', 'https://evil.example']) {
    const r = await fetch(API + '/v1/market', { headers: { Origin: origin } });
    results.cors[origin] = { status: r.status, acao: r.headers.get('access-control-allow-origin'), vary: r.headers.get('vary') };
  }
  await checkDomain('https://soofun.icu', 'apex');
  await checkDomain('https://www.soofun.icu', 'www');
} catch (err) { results.error = String(err.stack || err); console.error(err); } finally { chrome.kill(); await sleep(300); }

writeFileSync(join(outDir, 'prod-postfix-checks.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
process.exit(0);