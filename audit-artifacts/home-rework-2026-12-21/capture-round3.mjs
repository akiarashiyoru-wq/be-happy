// 第三轮验收：全页+组件并排截图 + 机械断言（版式/去重/骨架/导航/句式）
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9388;
const profile = join(tmpdir(), `soofun-r3-${Date.now()}`);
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

// 早期探针：加载 600ms 时骨架必须仍未显示文字（无占位跳变），settled 后数值出现
const EARLY_FN = `(() => {
  const relay = document.querySelector('[data-relay-count]');
  const warn = document.querySelector('[data-warning-count]');
  const idx = document.querySelector('[data-market-index]');
  return JSON.stringify({
    relayPending: relay?.hasAttribute('data-pending'),
    relayText: relay?.textContent || '',
    warnPending: warn?.hasAttribute('data-pending'),
    warnText: warn?.textContent || '',
    idxPending: idx?.hasAttribute('data-pending'),
    idxText: idx?.textContent || '',
  });
})()`;

const SETTLED_FN = `(() => {
  const q = (s) => document.querySelector(s);
  const qaVisible = [...document.querySelectorAll('[data-qa-slide]')].filter((el) => !el.hidden);
  const stats = [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim());
  const topics = q('#topics');
  const hot = q('.hot');
  const topicRect = topics?.getBoundingClientRect();
  const hotRect = hot?.getBoundingClientRect();
  const welfareHrefs = [...document.querySelectorAll('.side-grid .w-item')].map((a) => a.getAttribute('href'));
  const hotHrefs = [...document.querySelectorAll('.hot-card')].map((a) => a.getAttribute('href'));
  const views = [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).map((r) => {
    const v = r.querySelector('[data-topic-views]');
    return { id: r.dataset.id, viewsShown: v && !v.hidden, text: v?.textContent || '' };
  });
  return JSON.stringify({
    qa: qaVisible.map((el) => (el.querySelector('.qa-q')?.innerText || '').replace(/^问\\s*/, '').trim()),
    stats,
    relayState: q('[data-home-status]')?.dataset.state || '',
    predState: q('[data-home-prediction]')?.dataset.state || '',
    stripState: q('[data-market-strip]')?.dataset.state || '',
    relayCountText: q('[data-relay-count]')?.textContent || '',
    navIndexText: q('[data-nav-index]')?.textContent || '',
    tickHeight: q('.tick')?.offsetHeight || 0,
    activityStatic: q('[data-activity-track]')?.classList.contains('is-static'),
    hotGapAfterTopics: topicRect && hotRect ? Math.round(hotRect.top - topicRect.bottom) : null,
    hotCards: hotHrefs.length,
    welfareCards: welfareHrefs.length,
    dedupOverlap: welfareHrefs.filter((h) => hotHrefs.includes(h)),
    promoPresent: !!q('.cloud-promo'),
    views,
    topicClamp: getComputedStyle(q('.t-sum')).webkitLineClamp,
    footerClean: !document.body.innerText.includes('暂未配置'),
    overflow1440: document.scrollingElement.scrollWidth <= window.innerWidth,
  });
})()`;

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

const out = { checks: {}, early: [], signatures: [], screenshots: [] };
try {
  await getJson('/json/version');

  // 全页：现站 + 小样（桌面/移动）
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

  // 移动视口底栏
  {
    const { target, client } = await newTab(MOBILE);
    try {
      await client.send('Page.navigate', { url: SITE });
      await settle(client);
      const shotData = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'site-mobile-viewport-bottombar.png'), Buffer.from(shotData.data, 'base64'));
      out.screenshots.push('site-mobile-viewport-bottombar.png');
      out.checks.overflow390 = await evaluate(client, `document.scrollingElement.scrollWidth <= window.innerWidth`);
      out.checks.bottomNav = await evaluate(client, `[...document.querySelectorAll('.bottom-nav a')].map((a) => a.innerText.trim())`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // 组件并排
  for (const [key, siteSel, sampleSel] of ELEMENTS) {
    const pairs = [['sample', sampleSel], ['site', siteSel]];
    for (const [label, selector] of pairs) {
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

  // 刷新 5 次：早期骨架一致 + settled 签名一致
  for (let i = 0; i < 5; i += 1) {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE });
      await sleep(600);
      out.early.push(await evaluate(client, EARLY_FN));
      await settle(client);
      out.signatures.push(await evaluate(client, SETTLED_FN));
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }
  out.checks.refreshSettledIdentical = out.signatures.every((s) => s === out.signatures[0]);
  out.checks.earlySkeletonConsistent = out.early.every((e) => e === out.early[0]);
  out.checks.early = JSON.parse(out.early[0]);
  out.checks.settled = JSON.parse(out.signatures[0]);

  // 详情页：左栏分类选中态 + 去重
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE + 'blog/aliyun-ai-benefit/' });
      await sleep(1200);
      out.checks.articleNav = await evaluate(client, `(() => {
        const current = [...document.querySelectorAll('.nav a[aria-current]')].map((a) => a.getAttribute('href'));
        return { current, bodyHasVerifiedBadge: document.body.innerText.includes('已核实') };
      })()`);
      out.checks.articleDedup = await evaluate(client, `(() => {
        const card = document.querySelector('.activity');
        const text = card?.innerText || '';
        return {
          noVerifiedTimeRow: !text.includes('核实时间'),
          sourceRowHiddenWithCta: !text.includes('来源 ') || !document.querySelector('.invite-cta'),
          disclosureOnce: (document.body.innerText.match(/含推广关系/g) || []).length,
        };
      })()`);
    } finally {
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
      client.close();
    }
  }

  // 分类页：右栏 + 选中态 + chips 黑底
  {
    const { target, client } = await newTab(DESKTOP);
    try {
      await client.send('Page.navigate', { url: SITE + 'category/deals/' });
      await sleep(1200);
      out.checks.categoryPage = await evaluate(client, `(() => {
        const chip = document.querySelector('[data-category-feed] .chips button[aria-pressed=true]');
        return {
          hasSidebar: !!document.querySelector('.side-grid'),
          navCurrent: [...document.querySelectorAll('.nav a[aria-current]')].map((a) => a.getAttribute('href')),
          chipOnBg: getComputedStyle(chip).backgroundColor,
        };
      })()`);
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

writeFileSync(join(outDir, 'round3-checks.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.checks, null, 2));
process.exit(0);
