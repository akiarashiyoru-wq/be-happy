// 第四轮验收：左菜单逐字还原、字号令牌、auto-fit 热点、URL 筛选、两页一致性
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9411;
const profile = join(tmpdir(), `soofun-r4-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\home-rework-2026-12-21';
mkdirSync(outDir, { recursive: true });
const SITE = 'http://localhost:4321/';
const SAMPLE = 'http://127.0.0.1:4399/soofun-icu-shou-ye-xiao-yang.html';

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
  await client.send('Emulation.setDeviceMetricsOverride', { ...metrics });
  return { target, client };
}

async function settle(client) {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await sleep(250);
    ready = await evaluate(client, `(() => {
      const status = document.querySelector('[data-home-status]');
      const relay = document.querySelector('[data-relay-count]');
      return document.readyState === 'complete'
        && (!status || ['ready', 'empty', 'error'].includes(status.dataset.state || ''))
        && (!relay || !relay.hasAttribute('data-pending'));
    })()`);
    if (ready) break;
  }
  await sleep(400);
  return ready;
}

const DESKTOP = { width: 1440, height: 1000, deviceScaleFactor: 1, screenWidth: 1440, screenHeight: 1000, mobile: false };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, screenWidth: 390, screenHeight: 844, mobile: true };

const NAV_FN = `(() => {
  const items = [...document.querySelectorAll('.nav > a')].map((a) => ({
    label: a.querySelector('span').innerText.trim(),
    badge: a.querySelector('.badge-hot,.badge-new,.badge-fun')?.innerText || '',
    count: a.querySelector('.nav-count:not(.nav-index)')?.innerText ?? null,
    href: a.getAttribute('href'),
  }));
  const first = document.querySelector('.nav > a');
  const cs = getComputedStyle(first);
  const idx = document.querySelector('.nav-idx');
  return {
    order: items.map((i) => i.label + (i.badge ? '[' + i.badge + ']' : '')),
    navFont: cs.fontSize + '/' + cs.fontWeight,
    navColor: cs.color,
    navIdxText: idx?.innerText?.trim() || '',
    subLinks: [...document.querySelectorAll('.rail-sub a')].map((a) => a.getAttribute('href')),
    railLinks: [...document.querySelectorAll('.rail-links a')].map((a) => a.innerText.trim()),
    principle: [...document.querySelectorAll('.principle li')].map((li) => li.innerText.trim()),
    principleTitle: document.querySelector('.principle h2')?.innerText?.trim() || '',
    railNote: !!document.querySelector('.rail-note'),
  };
})()`;

const HOME_FN = `(() => {
  const hotCard = document.querySelector('.hot-card');
  const hotGrid = document.querySelector('.hot-grid');
  const hotRect = hotCard?.getBoundingClientRect();
  const gridRect = hotGrid?.getBoundingClientRect();
  const wTitle = document.querySelector('.w-first .w-title');
  const tTitle = document.querySelector('.t-title');
  const qaA = document.querySelector('.qa-a');
  const welfareHrefs = [...document.querySelectorAll('.side-grid .w-item')].map((a) => a.getAttribute('href'));
  const hotHrefs = [...document.querySelectorAll('.hot-card')].map((a) => a.getAttribute('href'));
  return JSON.stringify({
    hotCardWidthRatio: hotRect && gridRect ? Math.round(hotRect.width / (gridRect.width - 2) * 100) / 100 : null,
    hotCoverClip: (() => { const td = document.querySelector('.hot-cover td'); return td ? td.scrollWidth <= td.clientWidth + 2 : null; })(),
    wTitleSize: wTitle ? getComputedStyle(wTitle).fontSize : null,
    tTitleSize: tTitle ? getComputedStyle(tTitle).fontSize : null,
    qaClamp: qaA ? getComputedStyle(qaA).webkitLineClamp : null,
    qaEllipsis: (() => { const el = document.querySelector('.qa-a'); if (!el) return null; return el.scrollHeight > el.clientHeight + 4; })(),
    welfareCount: welfareHrefs.length,
    hotCount: hotHrefs.length,
    dedupOverlap: welfareHrefs.filter((h) => hotHrefs.includes(h)),
    navIdx: document.querySelector('.nav-idx')?.innerText?.replace(/\\s+/g, ' ').trim() || '',
    topicHover: (() => { const t = document.querySelector('.topic'); t.dispatchEvent(new MouseEvent('mouseover')); const bg = getComputedStyle(t).backgroundColor; t.dispatchEvent(new MouseEvent('mouseout')); return bg; })(),
    stripFunTag: document.querySelector('.strip-title .fun-tag')?.innerText || '',
    overflow1440: document.scrollingElement.scrollWidth <= window.innerWidth,
  });
})()`;

const SETTLED_FN = `(() => {
  const q = (s) => document.querySelector(s);
  return JSON.stringify({
    stats: [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim()),
    relayState: q('[data-home-status]')?.dataset.state || '',
    predState: q('[data-home-prediction]')?.dataset.state || '',
    stripState: q('[data-market-strip]')?.dataset.state || '',
    tickHeight: q('.tick')?.offsetHeight || 0,
    navIdx: q('[data-nav-index]')?.textContent || '',
    views: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).map((r) => r.querySelector('[data-topic-views]')?.textContent || ''),
    statusEmptyText: q('[data-home-status]')?.innerText?.trim() || '',
    activityText: q('[data-activity-track]')?.innerText?.trim().slice(0, 30) || '',
  });
})()`;

const ELEMENTS = [
  ['leftnav', '.rail', '.rail'],
  ['ticker', '.ticker', '.ticker'],
  ['hero', '.hero', '.hero'],
  ['topics', '.topics-card', '.topics-card'],
  ['rail', '.side-grid', '.body-grid > section:nth-of-type(2)'],
  ['hot', '.hot', '#hot'],
  ['categories', '.category-shortcuts', null],
  ['footer', 'footer.footer', 'footer'],
];

async function elementClip(client, selector) {
  return evaluate(client, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height };
  })()`);
}

async function shot(client, { name, clip, fullPage = true }) {
  if (!clip) {
    const metrics = await client.send('Page.getLayoutMetrics');
    const size = metrics.cssContentSize || metrics.contentSize;
    clip = { x: 0, y: 0, width: size.width, height: size.height };
  }
  const rect = { x: Math.max(0, clip.x), y: Math.max(0, clip.y), width: Math.max(1, clip.width), height: Math.max(1, clip.height), scale: 1 };
  const screenshot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage, fromSurface: true, clip: rect });
  writeFileSync(join(outDir, name), Buffer.from(screenshot.data, 'base64'));
  console.log(`shot ${name}`);
}

const out = { checks: {}, signatures: [], screenshots: [] };
try {
  await getJson('/json/version');

  for (const [label, url] of [['site', SITE], ['sample', SAMPLE]]) {
    for (const [name, metrics] of [[`${label}-desktop-full.png`, DESKTOP], [`${label}-mobile-full.png`, MOBILE]]) {
      const { target, client } = await newTab(metrics);
      try {
        await client.send('Page.navigate', { url });
        await sleep(600);
        await settle(client);
        await shot(client, { name });
        out.screenshots.push(name);
      } finally {
        await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
        client.close();
      }
    }
  }

  {
    const { target, client } = await newTab(MOBILE);
    try {
      await client.send('Page.navigate', { url: SITE });
      await settle(client);
      const shotData = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'site-mobile-viewport-bottombar.png'), Buffer.from(shotData.data, 'base64'));
      out.screenshots.push('site-mobile-viewport-bottombar.png');
      out.checks.overflow390 = await evaluate(client, `document.scrollingElement.scrollWidth <= window.innerWidth`);
      out.checks.bottomNav = await evaluate(client, `[...document.querySelectorAll('.bottom-nav a')].map((a) => a.querySelector('span').innerText.trim())`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  for (const [key, siteSel, sampleSel] of ELEMENTS) {
    for (const [label, selector] of [['sample', sampleSel], ['site', siteSel]]) {
      if (!selector) { console.log(`SKIP ${label}-${key}`); continue; }
      const url = label === 'site' ? SITE : SAMPLE;
      const { target, client } = await newTab(DESKTOP);
      try {
        await client.send('Page.navigate', { url });
        await sleep(600);
        await settle(client);
        const clip = await elementClip(client, selector);
        if (!clip) { console.log(`MISS ${label}-${key}`); continue; }
        await shot(client, { name: `${label}-${key}.png`, clip });
        out.screenshots.push(`${label}-${key}.png`);
      } finally {
        await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
        client.close();
      }
    }
  }

  // 刷新 5 次一致性
  for (let i = 0; i < 5; i += 1) {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      out.signatures.push(await evaluate(client, SETTLED_FN));
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }
  out.checks.refreshSettledIdentical = out.signatures.every((s) => s === out.signatures[0]);
  out.checks.settled = JSON.parse(out.signatures[0]);

  // 首页结构与菜单断言
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      await settle(client);
      out.checks.nav = await evaluate(client, NAV_FN);
      out.checks.home = await evaluate(client, HOME_FN);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // URL 参数预置筛选
  for (const [name, url, fn] of [
    ['tabSoon', SITE + '?tab=soon', `[...document.querySelectorAll('[data-tab]')].filter((b) => b.classList.contains('on')).map((b) => b.dataset.tab)`],
    ['chipFree', SITE + '?chip=' + encodeURIComponent('免费额度'), `(() => {
      const on = [...document.querySelectorAll('[data-chip]')].filter((b) => b.classList.contains('on')).map((b) => b.dataset.chip);
      const rows = [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden);
      return { on, count: rows.length, tagged: rows.every((r) => (r.dataset.tags || '[]').includes('免费额度')) };
    })()`],
  ]) {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url });
      await sleep(800);
      await settle(client);
      out.checks[name] = await evaluate(client, fn);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // 分类页：福利条数与首页一致 + 右栏
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE + 'category/deals/' });
      await sleep(1000);
      out.checks.category = await evaluate(client, `(() => ({
        welfareCount: document.querySelectorAll('.side-grid .w-item').length,
        hasSidebar: !!document.querySelector('.side-grid'),
        navCurrent: [...document.querySelectorAll('.nav a[aria-current]')].map((a) => a.getAttribute('href')),
        gapUnderTopics: (() => {
          const card = document.querySelector('[data-category-feed]');
          const rail = document.querySelector('.side-grid');
          if (!card || !rail) return null;
          return Math.round(rail.getBoundingClientRect().bottom - card.getBoundingClientRect().bottom);
        })(),
      }))()`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // 详情页：分类选中态
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE + 'blog/aliyun-ai-benefit/' });
      await sleep(1000);
      out.checks.articleNav = await evaluate(client, `[...document.querySelectorAll('.nav a[aria-current]')].map((a) => a.getAttribute('href'))`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }
} finally {
  chrome.kill();
  await sleep(400);
  rmSync(profile, { recursive: true, force: true });
}

writeFileSync(join(outDir, 'round4-checks.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.checks, null, 2));
process.exit(0);
