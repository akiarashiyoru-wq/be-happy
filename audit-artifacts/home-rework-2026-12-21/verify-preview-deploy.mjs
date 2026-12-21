// 部署后线上验证：settled 状态、刷新一致性、溢出、错误文案 + 截图存档
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync, mkdirSync } from 'node:fs';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9366;
const profile = join(tmpdir(), `soofun-verify-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\home-rework-2026-12-21';
mkdirSync(outDir, { recursive: true });
const SITE = 'https://articles-preview.be-happy-6ne.pages.dev/';

const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(path) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}${path}`);
      if (response.ok) return response.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('CDP endpoint unavailable');
}

class CdpClient {
  constructor(url) {
    this.nextId = 1;
    this.pending = new Map();
    this.socket = new WebSocket(url);
    this.ready = new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { this.socket.close(); }
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluation failed');
  return result.result.value;
}

async function newTab(metrics) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const client = new CdpClient(target.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { ...metrics, mobile: metrics.mobile });
  return { target, client };
}

async function settle(client) {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await sleep(250);
    ready = await evaluate(client, `(() => {
      const status = document.querySelector('[data-home-status]');
      const text = document.body?.innerText || '';
      return document.readyState === 'complete'
        && (!status || ['ready', 'empty', 'error'].includes(status.dataset.state || ''))
        && !text.includes('公开 API 暂时不可用');
    })()`);
    if (ready) break;
  }
  await sleep(400);
  return ready;
}

const SIGNATURE_FN = `(() => {
  const q = (s) => document.querySelector(s);
  const qaVisible = [...document.querySelectorAll('[data-qa-slide]')].filter((el) => !el.hidden);
  return JSON.stringify({
    qa: qaVisible.map((el) => el.querySelector('.qa-q')?.innerText?.trim() || ''),
    idx: q('[data-market-index]')?.innerText?.trim() || '',
    coins: [...document.querySelectorAll('[data-market-strip] .strip-coin')].length,
    stats: [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim()),
    topicCount: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).length,
  });
})()`;

const DESKTOP = { width: 1440, height: 1000, deviceScaleFactor: 1, screenWidth: 1440, screenHeight: 1000, mobile: false };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, screenWidth: 390, screenHeight: 844, mobile: true };

const results = { checks: {}, screenshots: [] };
try {
  await getJson('/json/version');

  // 桌面：settled + 签名 5 次刷新 + 溢出 + 截图
  const signatures = [];
  for (let i = 0; i < 5; i += 1) {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE });
      results.checks.settled = await settle(client);
      signatures.push(await evaluate(client, SIGNATURE_FN));
      if (i === 0) {
        results.checks.noRedErrorText = await evaluate(client, `!document.body.innerText.includes('公开 API 暂时不可用')`);
        results.checks.apiBase = await evaluate(client, `document.body.dataset.apiBase || ''`);
        results.checks.overflow1440 = await evaluate(client, `document.scrollingElement.scrollWidth <= window.innerWidth`);
        results.checks.state = await evaluate(client, `JSON.stringify({
          status: document.querySelector('[data-home-status]')?.dataset.state,
          prediction: document.querySelector('[data-home-prediction]')?.dataset.state,
          strip: document.querySelector('[data-market-strip]')?.dataset.state,
        })`);
        const metrics = await client.send('Page.getLayoutMetrics');
        const size = metrics.cssContentSize || metrics.contentSize;
        const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
        const file = join(outDir, 'preview-desktop-full.png');
        writeFileSync(file, Buffer.from(shot.data, 'base64'));
        results.screenshots.push('preview-desktop-full.png');
      }
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }
  results.checks.refreshIdentical = signatures.every((s) => s === signatures[0]);
  results.signatures = signatures.map((s) => JSON.parse(s));

  // 移动 390：溢出 + 视口截图（底栏）
  {
    const { target, client } = await newTab(MOBILE);
    try {
      await client.send('Page.navigate', { url: SITE });
      await settle(client);
      results.checks.overflow390 = await evaluate(client, `document.scrollingElement.scrollWidth <= window.innerWidth`);
      results.checks.bottomNav = await evaluate(client, `[...document.querySelectorAll('.bottom-nav a')].map((a) => a.innerText.trim())`);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const file = join(outDir, 'preview-mobile-viewport-bottombar.png');
      writeFileSync(file, Buffer.from(shot.data, 'base64'));
      results.screenshots.push('preview-mobile-viewport-bottombar.png');
      const metrics = await client.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      const shot2 = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
      writeFileSync(join(outDir, 'preview-mobile-full.png'), Buffer.from(shot2.data, 'base64'));
      results.screenshots.push('preview-mobile-full.png');
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // 详情页抽查：结构 + 无占位死文案
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE + 'blog/aliyun-ai-benefit/' });
      await sleep(1500);
      results.checks.article = await evaluate(client, `JSON.stringify({
        hasActivity: !!document.querySelector('.activity'),
        noPlaceholder: !document.body.innerText.includes('以原文为准：'),
        hasVerified: document.body.innerText.includes('已核实'),
      })`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }
} finally {
  chrome.kill();
  await sleep(400);
}

writeFileSync(join(outDir, 'preview-deploy-checks.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
process.exit(0);
