import { writeFileSync } from 'node:fs';

const browserPort = 9224;
const routes = [
  '/', '/blog/', '/category/deals/', '/category/llm/', '/archive/', '/market/',
  '/market/relay/', '/predictions/', '/about/', '/search/', '/login/',
  '/account/', '/admin/', '/not-found/',
];
const targetResponse = await fetch(`http://127.0.0.1:${browserPort}/json/new?about:blank`, { method: 'PUT' });
if (!targetResponse.ok) throw new Error(`Chrome target creation failed with ${targetResponse.status}`);
const target = await targetResponse.json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let nextId = 0;
const pending = new Map();
const loadWaiters = [];
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result);
  }
  if (message.method === 'Page.loadEventFired') loadWaiters.shift()?.();
});
function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const results = [];
for (const route of routes) {
  const loaded = new Promise((resolve) => loadWaiters.push(resolve));
  await send('Page.navigate', { url: `https://be-happy-preview.pages.dev${route}` });
  await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, 15000))]);
  const evaluation = await send('Runtime.evaluate', {
    expression: `(() => {
      const bottom = document.querySelector('.bottom-nav');
      const top = document.querySelector('.topbar-in');
      return {
        url: location.href,
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        topbarClientWidth: top?.clientWidth ?? null,
        topbarScrollWidth: top?.scrollWidth ?? null,
        topLinksClientWidth: document.querySelector('.top-links')?.clientWidth ?? null,
        topLinksScrollWidth: document.querySelector('.top-links')?.scrollWidth ?? null,
        bottomNavClientWidth: bottom?.clientWidth ?? null,
        bottomNavScrollWidth: bottom?.scrollWidth ?? null,
        bottomNavColumns: bottom ? getComputedStyle(bottom).gridTemplateColumns : null,
        bottomNavItems: bottom ? [...bottom.querySelectorAll('a')].map((item) => ({
          label: item.innerText,
          left: Math.round(item.getBoundingClientRect().left),
          right: Math.round(item.getBoundingClientRect().right),
          width: Math.round(item.getBoundingClientRect().width),
        })) : [],
      };
    })()`,
    returnByValue: true,
  });
  results.push(evaluation.result.value);
}
socket.close();
writeFileSync('audit-artifacts/preview-2026-12-20/mobile-layout.json', `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results.map(({ url, viewportWidth, documentWidth, horizontalOverflow, bottomNavItems }) => ({
  url, viewportWidth, documentWidth, horizontalOverflow,
  bottomNavItems: bottomNavItems.map(({ label, left, right }) => ({ label, left, right })),
})), null, 2));
