// 本轮验收截图 + 交互/一致性机械验证（复用上一轮 CDP 方案）。
// 输出目录：audit-artifacts/home-rework-2026-12-21/
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9333;
const profile = join(tmpdir(), `soofun-cdp-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\home-rework-2026-12-21';
mkdirSync(outDir, { recursive: true });

const SITE = 'http://localhost:4321/';
const SAMPLE = 'http://127.0.0.1:4399/soofun-icu-shou-ye-xiao-yang.html';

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

async function newTab() {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const client = new CdpClient(target.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  return { target, client };
}

async function closeTab(target) {
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
}

async function settle(client) {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await sleep(250);
    ready = await evaluate(client, `(() => {
      const status = document.querySelector('[data-home-status]');
      const prediction = document.querySelector('[data-home-prediction]');
      const text = document.body?.innerText || '';
      return document.readyState === 'complete'
        && (!status || ['ready', 'empty', 'error'].includes(status.dataset.state || ''))
        && (!prediction || ['empty', 'ready', 'error'].includes(prediction.dataset.state || ''))
        && !text.includes('公开 API 暂时不可用');
    })()`);
    if (ready) break;
  }
  if (!ready) throw new Error('Page did not reach settled state');
  await sleep(400);
}

async function shot(client, { name, clip, fullPage = true }) {
  if (!clip) {
    const metrics = await client.send('Page.getLayoutMetrics');
    const size = metrics.cssContentSize || metrics.contentSize;
    clip = { x: 0, y: 0, width: size.width, height: size.height };
  }
  const rect = { x: Math.max(0, clip.x), y: Math.max(0, clip.y), width: Math.max(1, clip.width), height: Math.max(1, clip.height), scale: 1 };
  const screenshot = await client.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: fullPage,
    fromSurface: true,
    clip: rect,
  });
  const file = join(outDir, name);
  writeFileSync(file, Buffer.from(screenshot.data, 'base64'));
  console.log(`shot ${name}`);
}

// 首页动态区签名：用于 5 次刷新一致性
const SIGNATURE_FN = `(() => {
  const q = (s) => document.querySelector(s);
  const qaVisible = [...document.querySelectorAll('[data-qa-slide]')].filter((el) => !el.hidden);
  const coins = [...document.querySelectorAll('[data-market-strip] .strip-coin')].map((c) => c.innerText.replace(/\\s+/g, ' ').trim());
  const status = [...document.querySelectorAll('[data-home-status] .relay-row')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim());
  const stats = [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim());
  return JSON.stringify({
    qa: qaVisible.map((el) => el.querySelector('.qa-q')?.innerText?.trim() || ''),
    pred: q('[data-home-prediction]')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
    idx: q('[data-market-index]')?.innerText?.trim() || '',
    chg: q('[data-market-change]')?.innerText?.trim() || '',
    coins,
    status,
    stats,
    tick1: q('[data-recent-track]')?.innerText?.replace(/\\s+/g, ' ').trim().slice(0, 120) || '',
  });
})()`;

const ELEMENTS = [
  ['ticker', '.ticker', '.ticker'],
  ['hero', '.hero', '.hero'],
  ['topics', '.topics-card', '.topics-card'],
  ['rail', '.side-grid', '.body-grid > section:nth-of-type(2)'],
  ['hot', '.hot', '#hot'],
  ['categories', '.category-shortcuts', null],
  ['footer', 'footer.footer', 'footer'],
  ['leftnav', '.rail', '.rail'],
];

async function elementClip(client, selector) {
  return evaluate(client, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height };
  })()`);
}


try {
  await getJson('/json/version');

  // ---- 全页截图：现站 + 小样（桌面 1440 / 移动 390）+ 移动视口底栏 ----
  for (const [label, url] of [['site', SITE], ['sample', SAMPLE]]) {
    for (const [name, width, height, mobile] of [
      [`${label}-desktop-full.png`, 1440, 1000, false],
      [`${label}-mobile-full.png`, 390, 844, true],
    ]) {
      const { target, client } = await newTab();
      try {
        await client.send('Emulation.setDeviceMetricsOverride', {
          width, height, deviceScaleFactor: mobile ? 2 : 1, mobile,
          screenWidth: width, screenHeight: height,
        });
        await client.send('Page.navigate', { url });
        await sleep(600);
        await settle(client);
        await shot(client, { name });
      } finally {
        await closeTab(target);
        client.close();
      }
    }
  }

  // ---- 390×844 视口截图（固定六项底栏可见）----
  {
    const { target, client } = await newTab();
    try {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
        screenWidth: 390, screenHeight: 844,
      });
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      const shotData = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'site-mobile-viewport-bottombar.png'), Buffer.from(shotData.data, 'base64'));
      console.log('shot site-mobile-viewport-bottombar.png');
    } finally {
      await closeTab(target);
      client.close();
    }
  }

  // ---- 组件级「小样 | 现站」元素截图 ----
  for (const [key, siteSel, sampleSel] of ELEMENTS) {
    const pairs = [['sample', sampleSel], ['site', siteSel]];
    for (const [label, selector] of pairs) {
      if (!selector) { console.log(`SKIP ${label}-${key}（该区块在对照面不存在）`); continue; }
      const url = label === 'site' ? SITE : SAMPLE;
      const { target, client } = await newTab();
      try {
        await client.send('Emulation.setDeviceMetricsOverride', {
          width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
          screenWidth: 1440, screenHeight: 1000,
        });
        await client.send('Page.navigate', { url });
        await sleep(600);
        await settle(client);
        const clip = await elementClip(client, selector);
        if (!clip) { console.log(`MISS ${label}-${key}`); continue; }
        await shot(client, { name: `${label}-${key}.png`, clip });
      } finally {
        await closeTab(target);
        client.close();
      }
    }
  }

  // ---- 刷新 5 次动态区一致性 ----
  const signatures = [];
  for (let i = 0; i < 5; i += 1) {
    const { target, client } = await newTab();
    try {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
        screenWidth: 1440, screenHeight: 1000,
      });
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      signatures.push(await evaluate(client, SIGNATURE_FN));
    } finally {
      await closeTab(target);
      client.close();
    }
  }
  const identical = signatures.every((s) => s === signatures[0]);
  writeFileSync(join(outDir, 'refresh-consistency.json'), JSON.stringify({ identical, signatures }, null, 2));
  console.log(`refresh-consistency identical=${identical}`);
  if (!identical) {
    for (let i = 0; i < signatures.length; i += 1) console.log(`-- run ${i + 1}: ${signatures[i]}`);
  }

  // ---- 交互机械验证 ----
  const checks = {};
  {
    const { target, client } = await newTab();
    try {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
        screenWidth: 1440, screenHeight: 1000,
      });
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);

      // 0) 桌面 1440 无横向溢出
      checks.overflow1440 = await evaluate(client, `(() => ({
        scrollWidth: document.scrollingElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.scrollingElement.scrollWidth > window.innerWidth,
      }))()`);

      // 1) Tab 切到「热门」：aria-pressed 与排序（data-views 降序，置顶优先）
      checks.tabHot = await evaluate(client, `(() => new Promise((resolve) => {
        const feed = document.querySelector('[data-feed]');
        const hotBtn = feed.querySelector('[data-tab="hot"]');
        hotBtn.click();
        setTimeout(() => {
          const rows = [...feed.querySelectorAll('[data-topic]')].filter((r) => !r.hidden);
          const views = rows.map((r) => Number(r.dataset.views || 0));
          const pressed = hotBtn.getAttribute('aria-pressed');
          const sorted = views.every((v, i) => i === 0 || views[i - 1] >= v);
          resolve({ pressed, views, sorted, count: rows.length });
        }, 300);
      }))()`);

      // 2) chips 过滤「免费额度」：可见行都包含该标签
      checks.chipFree = await evaluate(client, `(() => new Promise((resolve) => {
        const feed = document.querySelector('[data-feed]');
        const chip = [...feed.querySelectorAll('[data-chip]')].find((c) => c.dataset.chip === '免费额度');
        if (!chip) { resolve({ present: false, chips: [...feed.querySelectorAll('[data-chip]')].map((c) => c.dataset.chip) }); return; }
        chip.click();
        setTimeout(() => {
          const rows = [...feed.querySelectorAll('[data-topic]')].filter((r) => !r.hidden);
          const tagged = rows.every((r) => (r.dataset.tags || '[]').includes('免费额度'));
          resolve({ present: true, count: rows.length, tagged, countText: feed.querySelector('[data-feed-count]')?.innerText || '' });
        }, 300);
      }))()`);

      // 3) 问答「换一个」切换
      checks.qaSwap = await evaluate(client, `(() => new Promise((resolve) => {
        const before = document.querySelector('[data-qa-slide]:not([hidden]) .qa-q')?.innerText || '';
        document.querySelector('[data-qa-next]').click();
        setTimeout(() => {
          const after = document.querySelector('[data-qa-slide]:not([hidden]) .qa-q')?.innerText || '';
          resolve({ before: before.slice(0, 30), after: after.slice(0, 30), changed: before !== after });
        }, 200);
      }))()`);

      // 4) 深色切换 + 记忆
      checks.darkToggle = await evaluate(client, `(() => new Promise((resolve) => {
        document.querySelector('[data-theme-toggle]').click();
        setTimeout(() => {
          const theme = document.documentElement.dataset.theme;
          const stored = localStorage.getItem('theme');
          const headlineBg = getComputedStyle(document.querySelector('.headline')).backgroundColor;
          document.querySelector('[data-theme-toggle]').click();
          setTimeout(() => resolve({ theme, stored, headlineBg, restored: document.documentElement.dataset.theme === 'light' }), 150);
        }, 150);
      }))()`);

      // 5) 阅读数回填：先访问文章页产生真实浏览，再回首页验证
      await client.send('Page.navigate', { url: SITE + 'blog/aliyun-ai-benefit/' });
      await sleep(1500);
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      checks.viewsBackfill = await evaluate(client, `(() => {
        const shown = [...document.querySelectorAll('[data-topic-views]')].filter((el) => !el.hidden).map((el) => el.textContent.trim());
        return { shownCount: shown.length, samples: shown.slice(0, 3) };
      })()`);

      // 6) 无红色技术报错文案
      checks.noRedErrorText = await evaluate(client, `(() => {
        const text = document.body.innerText || '';
        return !text.includes('公开 API 暂时不可用') && !text.includes('加载失败，请稍后重试');
      })()`);

      // 7) 搜索命中正文
      const searchTab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
      const sClient = new CdpClient(searchTab.webSocketDebuggerUrl);
      try {
        await sClient.send('Page.enable');
        await sClient.send('Page.navigate', { url: SITE + 'search/?q=百炼' });
        await sleep(1200);
        checks.searchBodyHit = await evaluate(sClient, `(() => {
          const results = [...document.querySelectorAll('.search-result h2')].map((h) => h.innerText.trim());
          const text = document.body.innerText || '';
          return { results, empty: text.includes('没有找到') };
        })()`);
      } finally {
        await closeTab(searchTab);
        sClient.close();
      }

      // 8) 390px 无横向溢出（重载后测量）
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
        screenWidth: 390, screenHeight: 844,
      });
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      checks.overflow390 = await evaluate(client, `(() => ({
        scrollWidth: document.scrollingElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.scrollingElement.scrollWidth > window.innerWidth,
      }))()`);

      // 9) 移动端底栏六项
      checks.bottomNav = await evaluate(client, `(() => {
        const links = [...document.querySelectorAll('.bottom-nav a')];
        return { count: links.length, labels: links.map((a) => a.innerText.trim()), current: links.filter((a) => a.getAttribute('aria-current')).map((a) => a.innerText.trim()) };
      })()`);

      // 10) 统计卡无红占位、真实数据回填
      checks.statsReal = await evaluate(client, `(() => {
        const stats = [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim());
        return stats;
      })()`);

      // 11) 文章页浏览量 POST 后回填（打开一篇文章 → content-stats views > 0）
      const artTab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
      const aClient = new CdpClient(artTab.webSocketDebuggerUrl);
      try {
        await aClient.send('Page.enable');
        await aClient.send('Page.navigate', { url: SITE + 'blog/aliyun-ai-benefit/' });
        await sleep(1500);
        checks.articleViewPost = await evaluate(aClient, `fetch('http://127.0.0.1:8787/v1/content-stats?ids=aliyun-ai-benefit').then((r) => r.json()).then((j) => ({ views: j.items?.[0]?.views, totals: j.totals }))`);
      } finally {
        await closeTab(artTab);
        aClient.close();
      }
    } finally {
      await closeTab(target);
      client.close();
    }
  }
  writeFileSync(join(outDir, 'interaction-checks.json'), JSON.stringify(checks, null, 2));
  console.log('interaction checks done');
  console.log(JSON.stringify(checks, null, 2));
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
