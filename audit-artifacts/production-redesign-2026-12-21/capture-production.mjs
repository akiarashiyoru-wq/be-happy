import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9333;
const profile = join(tmpdir(), `soofun-cdp-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\production-redesign-2026-12-21';
mkdirSync(outDir, { recursive: true });

const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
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
  throw new Error(`CDP endpoint unavailable: ${path}`);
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

async function capture({ name, url, width, height, mobile }) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const client = new CdpClient(target.webSocketDebuggerUrl);
  try {
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
      screenWidth: width,
      screenHeight: height,
    });
    await client.send('Page.navigate', { url });
    let ready = false;
    for (let attempt = 0; attempt < 120; attempt += 1) {
      await sleep(250);
      ready = await evaluate(client, `(() => {
        const status = document.querySelector('[data-home-status]');
        const prediction = document.querySelector('[data-home-prediction]');
        const text = document.body?.innerText || '';
        return document.readyState === 'complete'
          && status?.dataset.state === 'ready'
          && ['empty', 'ready'].includes(prediction?.dataset.state || '')
          && !text.includes('公开 API 暂时不可用');
      })()`);
      if (ready) break;
    }
    if (!ready) throw new Error(`Page did not reach settled state: ${name}`);
    await sleep(400);
    const metrics = await client.send('Page.getLayoutMetrics');
    const size = metrics.cssContentSize || metrics.contentSize;
    const screenshot = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      fromSurface: true,
      clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 },
    });
    const file = join(outDir, name);
    writeFileSync(file, Buffer.from(screenshot.data, 'base64'));
    console.log(`${name}\t${Math.round(size.width)}x${Math.round(size.height)}\t${file}`);
  } finally {
    client.close();
    await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
  }
}

try {
  await getJson('/json/version');
  const cases = [
    { name: 'home-desktop.png', url: 'https://soofun.icu/', width: 1440, height: 1000, mobile: false },
    { name: 'home-mobile.png', url: 'https://soofun.icu/', width: 390, height: 844, mobile: true },
    { name: 'siliconflow-free-credits-desktop.png', url: 'https://soofun.icu/blog/siliconflow-free-credits/', width: 1440, height: 1000, mobile: false },
    { name: 'siliconflow-free-credits-mobile.png', url: 'https://soofun.icu/blog/siliconflow-free-credits/', width: 390, height: 844, mobile: true },
  ];
  for (const item of cases) await capture(item);
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
