// 生产上线全量复验：路由/SEO/API/CORS/浏览器多路由/交互/刷新一致性/www 域
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync, mkdirSync } from 'node:fs';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9367;
const profile = join(tmpdir(), `soofun-prod-full-${Date.now()}`);
const outDir = 'E:\\aws\\be-happy\\audit-artifacts\\home-rework-2026-12-21';
mkdirSync(outDir, { recursive: true });
const SITE = 'https://soofun.icu';
const WWW = 'https://www.soofun.icu';
const API = 'https://soofun-api-production.akiarashiyoru.workers.dev';

const ROUTES = ['/', '/about/', '/account/', '/admin/', '/archive/', '/blog/', '/blog/aliyun-ai-benefit/', '/blog/siliconflow-free-credits/', '/blog/workbuddy-free-credits/', '/category/cloud/', '/category/deals/', '/category/guides/', '/category/llm/', '/category/news/', '/category/pitfalls/', '/login/', '/market/', '/market/relay/', '/predictions/', '/search/', '/tags/', '/tags/API/', '/does-not-exist-xyz/'];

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
    this.onEvent = null;
    this.socket = new WebSocket(url);
    this.ready = new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (!message.id) { if (this.onEvent) this.onEvent(message); return; }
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

function attachCollector(client) {
  const bucket = { consoleErrors: [], pageErrors: [], failedRequests: [], httpErrors: [] };
  client.onEvent = (message) => {
    const p = message.params || {};
    if (message.method === 'Runtime.consoleAPICalled' && p.type === 'error') {
      bucket.consoleErrors.push((p.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    } else if (message.method === 'Runtime.exceptionThrown') {
      bucket.pageErrors.push(String(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '').slice(0, 300));
    } else if (message.method === 'Log.entryAdded' && p.entry && p.entry.level === 'error') {
      bucket.consoleErrors.push(`[log] ${p.entry.text} ${p.entry.url || ''}`.trim().slice(0, 300));
    } else if (message.method === 'Network.responseReceived' && p.response && p.response.status >= 400) {
      bucket.httpErrors.push({ status: p.response.status, url: p.response.url });
    } else if (message.method === 'Network.loadingFailed') {
      bucket.failedRequests.push({ errorText: p.errorText, type: p.type });
    }
  };
  return bucket;
}

async function newTab(metrics) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const client = new CdpClient(target.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Network.enable');
  await client.send('Log.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { ...metrics, mobile: metrics.mobile });
  return { target, client };
}

async function closeTab({ target, client }) {
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
  client.close();
}

async function settle(client) {
  let ok = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await sleep(200);
    try {
      ok = await evaluate(client, `(() => {
        if (document.readyState !== 'complete') return false;
        const pending = [...document.querySelectorAll('[data-state]')].filter((el) => el.dataset.state === 'loading');
        return pending.length === 0;
      })()`);
    } catch { ok = false; }
    if (ok) break;
  }
  await sleep(450);
  return ok;
}

const DESKTOP = { width: 1440, height: 1000, deviceScaleFactor: 1, screenWidth: 1440, screenHeight: 1000, mobile: false };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, screenWidth: 390, screenHeight: 844, mobile: true };

const results = { generatedAt: new Date().toISOString(), routes: {}, api: {}, cors: {}, browser: { desktop: [], mobile: [], interactions: {}, www: null }, screenshots: [], signatures: [] };

// ---------- 1. HTTP + SEO 元数据 ----------
console.log('== HTTP/SEO sweep');
const NAMED = (html, re) => { const m = html.match(re); return m ? m[1].replace(/\s+/g, ' ').trim() : null; };
for (const route of ROUTES) {
  try {
    const res = await fetch(SITE + route, { redirect: 'manual' });
    const html = await res.text();
    const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
      try { const d = JSON.parse(m[1]); return d['@type'] || (Array.isArray(d['@graph']) ? 'graph' : 'unknown'); } catch { return 'INVALID'; }
    });
    results.routes[route] = {
      status: res.status,
      bytes: html.length,
      title: NAMED(html, /<title>([^<]*)<\/title>/),
      h1: (html.match(/<h1[\s>]/g) || []).length,
      description: (NAMED(html, /<meta name="description" content="([^"]*)"/) || '').length,
      canonical: NAMED(html, /<link rel="canonical" href="([^"]*)"/),
      ogTitle: !!NAMED(html, /<meta property="og:title" content="([^"]*)"/),
      ogImage: !!NAMED(html, /<meta property="og:image" content="([^"]*)"/),
      twitterCard: NAMED(html, /<meta name="twitter:card" content="([^"]*)"/),
      jsonLd,
      noindex: /<meta name="robots" content="[^"]*noindex/.test(html),
    };
  } catch (err) {
    results.routes[route] = { error: String(err) };
  }
}
for (const extra of ['/rss.xml', '/sitemap-index.xml', '/robots.txt']) {
  const res = await fetch(SITE + extra);
  const text = await res.text();
  results.routes[extra] = { status: res.status, bytes: text.length,
    items: (text.match(/<item>/g) || []).length, locs: (text.match(/<loc>/g) || []).length,
    head: text.slice(0, 160).replace(/\s+/g, ' ') };
}

// ---------- 2. API / CORS / OAuth ----------
console.log('== API/CORS sweep');
const j = async (p, opt) => { const r = await fetch(API + p, opt); const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch { b = t.slice(0, 200); } return { status: r.status, headers: Object.fromEntries(r.headers), body: b }; };
{
  const h = await j('/health'); results.api.health = { status: h.status, body: h.body };
  const m = await j('/v1/market'); results.api.market = { status: m.status, listed: m.body.listed, warnings: m.body.warnings, index: m.body.index, relays: m.body.relays?.length, asOf: m.body.asOf };
  const p = await j('/v1/predictions'); results.api.predictions = { status: p.status, items: p.body.items?.length, disclaimer: !!p.body.disclaimer };
  const cs = await j('/v1/content-stats?ids=aliyun-ai-benefit,siliconflow-free-credits,workbuddy-free-credits'); results.api.contentStats = { status: cs.status, items: cs.body.items, totals: cs.body.totals };
  const l1 = await j('/v1/leaderboard'); results.api.leaderboardPoints = { status: l1.status, type: l1.body.type, count: l1.body.items?.length, first: l1.body.items?.[0]?.display_name, score: l1.body.items?.[0]?.score };
  const l2 = await j('/v1/leaderboard?type=winrate'); results.api.leaderboardWinrate = { status: l2.status, type: l2.body.type, count: l2.body.items?.length };
  const rl = await j('/v1/relays'); results.api.relays = { status: rl.status, count: rl.body.items?.length };
  const me = await j('/v1/me'); results.api.me = { status: me.status, body: me.body };
  const pin = await j('/v1/admin/articles/pin', { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'aliyun-ai-benefit', pinned: false }) });
  results.api.adminPinUnauth = { status: pin.status, body: pin.body };
  const oauth = await fetch(API + '/auth/github/start', { redirect: 'manual' });
  const loc = oauth.headers.get('location') || '';
  results.api.oauthStart = { status: oauth.status, locationHost: (() => { try { return new URL(loc).host; } catch { return ''; } })(), hasClientId: /client_id=/.test(loc), redirectUri: (() => { try { return new URL(loc).searchParams.get('redirect_uri'); } catch { return ''; } })(), stateCookie: /oauth_state=/.test(oauth.headers.get('set-cookie') || '') };
  for (const origin of [SITE, WWW, 'https://evil.example']) {
    const r = await fetch(API + '/v1/market', { headers: { Origin: origin } });
    results.cors[origin] = { status: r.status, acao: r.headers.get('access-control-allow-origin'), vary: r.headers.get('vary') };
  }
}

try {
  await getJson('/json/version');

  // ---------- 3. 浏览器：桌面全路由 ----------
  const visit = async (url, metrics) => {
    const tab = await newTab(metrics);
    const bucket = attachCollector(tab.client);
    try {
      await tab.client.send('Page.navigate', { url });
      const settled = await settle(tab.client);
      const info = JSON.parse(await evaluate(tab.client, `JSON.stringify({
        title: document.title,
        h1: document.querySelectorAll('h1').length,
        overflow: document.scrollingElement.scrollWidth <= window.innerWidth,
        scrollWidth: document.scrollingElement.scrollWidth,
        innerWidth: window.innerWidth,
        states: [...document.querySelectorAll('[data-state]')].map((el) => el.dataset.state),
        bottomNav: document.querySelectorAll('.bottom-nav a').length,
        redError: document.body.innerText.includes('公开 API 暂时不可用'),
        textLen: document.body.innerText.length,
      })`));
      return { settled, info, ...bucket };
    } finally { await closeTab(tab); }
  };

  console.log('== browser desktop sweep');
  for (const route of ROUTES) {
    const r = await visit(SITE + route, DESKTOP);
    results.browser.desktop.push({ route, ...r });
  }
  console.log('== browser mobile sweep');
  for (const route of ROUTES) {
    const r = await visit(SITE + route, MOBILE);
    results.browser.mobile.push({ route, ...r });
  }

  // ---------- 4. 首页刷新一致性 + 截图 ----------
  console.log('== refresh 5x + screenshots');
  const SIGNATURE_FN = `(() => {
    const q = (s) => document.querySelector(s);
    const qaVisible = [...document.querySelectorAll('[data-qa-slide]')].filter((el) => !el.hidden);
    return JSON.stringify({
      qa: qaVisible.map((el) => el.querySelector('.qa-q')?.innerText?.trim() || ''),
      idx: q('[data-market-index]')?.innerText?.trim() || '',
      coins: [...document.querySelectorAll('[data-market-strip] .strip-coin')].length,
      stats: [...document.querySelectorAll('.stats .stat')].map((s) => s.innerText.replace(/\\s+/g, ' ').trim()),
      topicCount: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).length,
      views: [...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).map((r) => r.querySelector('[data-topic-views]')?.textContent?.trim() || ''),
    });
  })()`;
  for (let i = 0; i < 5; i += 1) {
    const tab = await newTab(DESKTOP);
    attachCollector(tab.client);
    try {
      await tab.client.send('Page.navigate', { url: SITE + '/' });
      const settled = await settle(tab.client);
      results.signatures.push({ settled, sig: await evaluate(tab.client, SIGNATURE_FN) });
      if (i === 0) {
        const metrics = await tab.client.send('Page.getLayoutMetrics');
        const size = metrics.cssContentSize || metrics.contentSize;
        const shot = await tab.client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
        writeFileSync(join(outDir, 'prod-final-desktop-full.png'), Buffer.from(shot.data, 'base64'));
        results.screenshots.push('prod-final-desktop-full.png');
        results.browser.homeState = await evaluate(tab.client, `JSON.stringify({ status: document.querySelector('[data-home-status]')?.dataset.state, prediction: document.querySelector('[data-home-prediction]')?.dataset.state, strip: document.querySelector('[data-market-strip]')?.dataset.state, tickH: document.querySelector('.ticker')?.getBoundingClientRect().height })`);
      }
    } finally { await closeTab(tab); }
  }
  results.signaturesIdentical = results.signatures.every((s) => s.sig === results.signatures[0].sig && s.settled);

  // ---------- 5. 交互 ----------
  console.log('== interactions');
  const tab = await newTab(DESKTOP);
  const ib = attachCollector(tab.client);
  try {
    await tab.client.send('Page.navigate', { url: SITE + '/' });
    await settle(tab.client);
    const interact = results.browser.interactions;
    interact.qaBefore = await evaluate(tab.client, `([...document.querySelectorAll('[data-qa-slide]')].find((el) => !el.hidden)?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 80)`);
    await evaluate(tab.client, `document.querySelector('[data-qa-next]')?.click()`);
    await sleep(500);
    interact.qaAfter = await evaluate(tab.client, `([...document.querySelectorAll('[data-qa-slide]')].find((el) => !el.hidden)?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 80)`);
    interact.qaSwitched = interact.qaBefore !== interact.qaAfter;

    await evaluate(tab.client, `document.querySelector('[data-tab="soon"]')?.click()`);
    await sleep(400);
    interact.tabSoonOn = await evaluate(tab.client, `[...document.querySelectorAll('[data-tab]')].filter((b) => b.classList.contains('on')).map((b) => b.dataset.tab)`);
    interact.tabSoonVisible = await evaluate(tab.client, `[...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).length`);
    await evaluate(tab.client, `document.querySelector('[data-tab="latest"]')?.click()`);
    await sleep(300);

    await evaluate(tab.client, `document.querySelector('[data-chip="免费额度"]')?.click()`);
    await sleep(400);
    interact.chipOn = await evaluate(tab.client, `[...document.querySelectorAll('[data-chip]')].filter((b) => b.classList.contains('on')).map((b) => b.dataset.chip)`);
    interact.chipVisible = await evaluate(tab.client, `[...document.querySelectorAll('[data-topic]')].filter((r) => !r.hidden).length`);
    await evaluate(tab.client, `document.querySelector('[data-chip="全部"]')?.click()`);
    await sleep(300);

    interact.themeBefore = await evaluate(tab.client, `getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() + '|' + (document.documentElement.dataset.theme || 'auto')`);
    await evaluate(tab.client, `document.querySelector('[data-theme-toggle]')?.click()`);
    await sleep(300);
    interact.themeAfterClick = await evaluate(tab.client, `(document.documentElement.dataset.theme || '') + '|' + (localStorage.getItem('theme') || '')`);
    await tab.client.send('Page.reload');
    await settle(tab.client);
    await sleep(300);
    interact.themeAfterReload = await evaluate(tab.client, `document.documentElement.dataset.theme || ''`);
    await evaluate(tab.client, `document.querySelector('[data-theme-toggle]')?.click()`);
    await sleep(200);
    interact.themeRestored = await evaluate(tab.client, `(document.documentElement.dataset.theme || '') + '|' + (localStorage.getItem('theme') || '')`);
    interact.homeConsoleErrors = ib.consoleErrors.slice();
    interact.homeHttpErrors = ib.httpErrors.slice();
  } finally { await closeTab(tab); }

  // 搜索
  {
    const t = await newTab(DESKTOP); const b = attachCollector(t.client);
    try {
      await t.client.send('Page.navigate', { url: SITE + '/search/?q=' + encodeURIComponent('认证专享礼') });
      await settle(t.client);
      let status = '';
      for (let i = 0; i < 40; i += 1) {
        status = await evaluate(t.client, `document.querySelector('#search-status')?.textContent?.trim() || ''`);
        if (status.includes('条结果') || status.includes('不可用') || status.includes('暂无')) break;
        await sleep(250);
      }
      results.browser.interactions.search = {
        status,
        results: await evaluate(t.client, `document.querySelectorAll('#search-results li').length`),
        firstTitle: await evaluate(t.client, `document.querySelector('#search-results li h2')?.innerText?.trim() || ''`),
        input: await evaluate(t.client, `document.querySelector('#q')?.value || ''`),
        ...b,
      };
      const shot = await t.client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'prod-final-search.png'), Buffer.from(shot.data, 'base64'));
      results.screenshots.push('prod-final-search.png');
    } finally { await closeTab(t); }
  }

  // 文章页
  {
    const t = await newTab(DESKTOP); const b = attachCollector(t.client);
    try {
      await t.client.send('Page.navigate', { url: SITE + '/blog/siliconflow-free-credits/' });
      await settle(t.client);
      await sleep(800);
      results.browser.interactions.article = {
        ...JSON.parse(await evaluate(t.client, `JSON.stringify({
          hasActivity: !!document.querySelector('.activity'),
          hasVerified: document.body.innerText.includes('已核实'),
          noPlaceholder: !document.body.innerText.includes('以原文为准：'),
          readText: (document.body.innerText.match(/阅读\\s*\\d+/) || [''])[0],
          hasCountdown: /截止|剩余|天/.test(document.body.innerText),
          cta: [...document.querySelectorAll('.activity a, .cta a, a.button')].map((a) => a.innerText.trim()).filter(Boolean).slice(0, 4),
          ogImage: !!document.querySelector('meta[property="og:image"]'),
        })`)),
        ...b,
      };
      const shot = await t.client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'prod-final-article.png'), Buffer.from(shot.data, 'base64'));
      results.screenshots.push('prod-final-article.png');
    } finally { await closeTab(t); }
  }

  // 登录页链接 + 账号页未登录态
  {
    const t = await newTab(DESKTOP); const b = attachCollector(t.client);
    try {
      await t.client.send('Page.navigate', { url: SITE + '/login/' });
      await settle(t.client);
      results.browser.interactions.login = {
        href: await evaluate(t.client, `document.querySelector('a.button, .card a[href*="auth/github"]')?.getAttribute('href') || ''`),
        text: await evaluate(t.client, `document.querySelector('main')?.innerText?.replace(/\\s+/g, ' ').trim().slice(0, 200) || ''`),
        ...b,
      };
    } finally { await closeTab(t); }
  }
  {
    const t = await newTab(DESKTOP); const b = attachCollector(t.client);
    try {
      await t.client.send('Page.navigate', { url: SITE + '/account/' });
      await settle(t.client);
      results.browser.interactions.account = {
        state: await evaluate(t.client, `document.querySelector('[data-account-state]')?.dataset.state || ''`),
        text: await evaluate(t.client, `document.querySelector('main')?.innerText?.replace(/\\s+/g, ' ').trim().slice(0, 260) || ''`),
        ...b,
      };
    } finally { await closeTab(t); }
  }

  // www 域对照
  {
    const r = await visit(WWW + '/', DESKTOP);
    results.browser.www = r;
  }

  // 移动端最终截图
  {
    const t = await newTab(MOBILE); attachCollector(t.client);
    try {
      await t.client.send('Page.navigate', { url: SITE + '/' });
      await settle(t.client);
      const shot = await t.client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      writeFileSync(join(outDir, 'prod-final-mobile-viewport.png'), Buffer.from(shot.data, 'base64'));
      results.screenshots.push('prod-final-mobile-viewport.png');
      const metrics = await t.client.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      const shot2 = await t.client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
      writeFileSync(join(outDir, 'prod-final-mobile-full.png'), Buffer.from(shot2.data, 'base64'));
      results.screenshots.push('prod-final-mobile-full.png');
      results.browser.mobileHome = JSON.parse(await evaluate(t.client, `JSON.stringify({ overflow: document.scrollingElement.scrollWidth <= window.innerWidth, bottomNav: [...document.querySelectorAll('.bottom-nav a')].map((a) => a.innerText.replace(/\\s+/g, ' ').trim()), heights: { ticker: document.querySelector('.ticker')?.getBoundingClientRect().height } })`));
    } finally { await closeTab(t); }
  }
} catch (err) {
  results.error = String(err && err.stack || err);
  console.error(err);
} finally {
  chrome.kill();
  await sleep(400);
}

writeFileSync(join(outDir, 'prod-final-checks.json'), JSON.stringify(results, null, 2));
console.log('WROTE prod-final-checks.json');
const d = results.browser.desktop, m = results.browser.mobile;
console.log('desktop overflow fails:', d.filter((x) => !x.info?.overflow).map((x) => x.route));
console.log('mobile overflow fails:', m.filter((x) => !x.info?.overflow).map((x) => x.route));
console.log('desktop console errors:', JSON.stringify(d.filter((x) => x.consoleErrors?.length || x.pageErrors?.length || x.failedRequests?.length).map((x) => ({ route: x.route, c: x.consoleErrors, p: x.pageErrors, f: x.failedRequests }))));
console.log('desktop http>=400:', JSON.stringify(d.filter((x) => x.httpErrors?.length).map((x) => ({ route: x.route, h: x.httpErrors.map((e) => e.status + ' ' + e.url) }))));
console.log('mobile console errors:', JSON.stringify(m.filter((x) => x.consoleErrors?.length || x.pageErrors?.length || x.failedRequests?.length).map((x) => ({ route: x.route, c: x.consoleErrors, p: x.pageErrors, f: x.failedRequests }))));
console.log('signaturesIdentical:', results.signaturesIdentical);
console.log('www:', JSON.stringify(results.browser.www));
process.exit(0);