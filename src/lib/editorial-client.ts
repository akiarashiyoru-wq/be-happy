const themeButton = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
const root = document.documentElement;
const theme = () =>
  root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
themeButton?.addEventListener('click', () => {
  const next = theme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {}
});

document.querySelectorAll<HTMLElement>('[data-feed]').forEach((feed) => {
  const list = feed.querySelector<HTMLElement>('[data-topic-list]');
  const cards = Array.from(list?.querySelectorAll<HTMLElement>('[data-topic]') ?? []);
  const size = Number(feed.dataset.pageSize || 12);
  const tabs = Array.from(feed.querySelectorAll<HTMLButtonElement>('[data-tab]'));
  const chips = Array.from(feed.querySelectorAll<HTMLButtonElement>('[data-chip]'));
  const ink = feed.querySelector<HTMLElement>('[data-tab-ink]');
  let mode = 'latest';
  let tag = '';
  let page = 0;

  const numericTime = (value?: string) => {
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const numericViews = (value?: string) => {
    const parsed = Number(value || 0);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const isPinned = (card: HTMLElement) => card.dataset.pinned === 'true';

  const sort = (items: HTMLElement[]) =>
    [...items].sort((a, b) => {
      const pinnedDelta = Number(isPinned(b)) - Number(isPinned(a));
      if (pinnedDelta) return pinnedDelta;
      if (mode === 'hot') return numericViews(b.dataset.views) - numericViews(a.dataset.views);
      if (mode === 'soon')
        return (numericTime(a.dataset.expires) || Infinity) - (numericTime(b.dataset.expires) || Infinity);
      if (mode === 'verified') return numericTime(b.dataset.verified) - numericTime(a.dataset.verified);
      return numericTime(b.dataset.published) - numericTime(a.dataset.published);
    });

  const syncTabs = (active: HTMLButtonElement) => {
    tabs.forEach((item) => {
      const selected = item === active;
      item.classList.toggle('on', selected);
      item.setAttribute('aria-selected', String(selected));
    });
    if (ink) {
      ink.style.width = `${active.offsetWidth}px`;
      ink.style.transform = `translateX(${active.offsetLeft}px)`;
    }
  };
  const syncChips = (active: HTMLButtonElement) => {
    chips.forEach((item) => {
      const selected = item === active;
      item.classList.toggle('on', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
  };

  const render = () => {
    const eligible = sort(
      cards.filter(
        (card) =>
          (!tag || JSON.parse(card.dataset.tags || '[]').includes(tag)) &&
          (mode !== 'soon' ||
            Boolean(card.dataset.expires && Date.parse(card.dataset.expires) > Date.now())) &&
          (mode !== 'verified' || Boolean(card.dataset.verified)),
      ),
    );
    const pages = Math.max(1, Math.ceil(eligible.length / size));
    page = Math.min(page, pages - 1);
    const visible = new Set(eligible.slice(page * size, (page + 1) * size));
    if (list) {
      const rest = cards.filter((card) => !eligible.includes(card));
      [...eligible, ...rest].forEach((card) => list.append(card));
    }
    cards.forEach((card) => {
      card.hidden = !visible.has(card);
    });
    const count = feed.querySelector<HTMLElement>('[data-feed-count]');
    if (count) {
      count.textContent = `共 ${eligible.length} 条`;
      count.classList.add('show');
    }
    const empty = feed.querySelector<HTMLElement>('[data-feed-empty]');
    if (empty) empty.hidden = eligible.length > 0;
    const pager = feed.querySelector<HTMLElement>('[data-pager]');
    if (pager) {
      pager.hidden = eligible.length <= size;
      const label = pager.querySelector<HTMLElement>('[data-page-label]');
      const previous = pager.querySelector<HTMLButtonElement>('[data-page-step="-1"]');
      const next = pager.querySelector<HTMLButtonElement>('[data-page-step="1"]');
      if (label) label.textContent = `第 ${page + 1} / ${pages} 页`;
      if (previous) previous.disabled = page === 0;
      if (next) next.disabled = page >= pages - 1;
    }
  };

  tabs.forEach((button) =>
    button.addEventListener('click', () => {
      mode = button.dataset.tab || 'latest';
      page = 0;
      syncTabs(button);
      render();
    }),
  );
  chips.forEach((button) =>
    button.addEventListener('click', () => {
      tag = button.dataset.chip || '';
      page = 0;
      syncChips(button);
      render();
    }),
  );
  feed.querySelectorAll<HTMLButtonElement>('[data-page-step]').forEach((button) =>
    button.addEventListener('click', () => {
      page += Number(button.dataset.pageStep);
      render();
    }),
  );
  addEventListener('resize', () => {
    const active = tabs.find((item) => item.classList.contains('on'));
    if (active) syncTabs(active);
  });
  feed.addEventListener('soofun:content-stats', render);
  const initial = tabs.find((item) => item.classList.contains('on')) ?? tabs[0];
  if (initial) syncTabs(initial);
  // 左栏快捷筛选（rail-sub）通过 URL 参数预置排序/标签，与按钮状态同步
  const urlParams = new URLSearchParams(location.search);
  const urlTab = urlParams.get('tab');
  const urlChip = urlParams.get('chip');
  if (urlTab && ['latest', 'hot', 'soon', 'verified'].includes(urlTab)) {
    const tabButton = tabs.find((item) => item.dataset.tab === urlTab);
    if (tabButton) {
      mode = urlTab;
      page = 0;
      syncTabs(tabButton);
    }
  }
  if (urlChip) {
    const chipButton = chips.find((item) => item.dataset.chip === urlChip);
    if (chipButton) {
      tag = urlChip;
      page = 0;
      syncChips(chipButton);
    }
  }
  render();
});
document.querySelectorAll<HTMLElement>('[data-reading-progress]').forEach((bar) => {
  const update = () => {
    const article = document.querySelector<HTMLElement>('[data-article]');
    if (!article) return;
    const range = article.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${range > 0 ? Math.min(1, Math.max(0, (scrollY - article.offsetTop) / range)) : 1})`;
  };
  addEventListener('scroll', update, { passive: true });
  update();
});
document.querySelectorAll<HTMLButtonElement>('[data-copy-summary]').forEach((button) =>
  button.addEventListener('click', async () => {
    const article = button.closest<HTMLElement>('[data-article]');
    const text =
      article?.querySelector('.intro')?.textContent?.trim() ||
      article?.querySelector('h1')?.textContent?.trim() ||
      '';
    const status = article?.querySelector<HTMLElement>('[data-interaction-status]');
    try {
      await navigator.clipboard.writeText(text);
      if (status) status.textContent = '已复制';
    } catch {
      if (status) status.textContent = '浏览器未允许复制，请手动选择摘要';
    }
  }),
);
document.querySelectorAll<HTMLInputElement>('[data-pitfall-check]').forEach((checkbox) =>
  checkbox.addEventListener('change', () => {
    const article = checkbox.closest<HTMLElement>('[data-article]');
    const checks = Array.from(
      article?.querySelectorAll<HTMLInputElement>('[data-pitfall-check]') || [],
    );
    const status = article?.querySelector<HTMLElement>('[data-check-progress]');
    if (status)
      status.textContent = `已完成 ${checks.filter((item) => item.checked).length} / ${checks.length} 项`;
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-algorithm]').forEach((button) =>
  button.addEventListener('click', () => {
    const panel = document.querySelector<HTMLElement>('[data-algorithm-panel]');
    if (!panel) return;
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  }),
);
const search = document.querySelector<HTMLInputElement>('.site-search input');
addEventListener('keydown', (event) => {
  const target = event.target;
  const typing =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable);
  if (
    (event.key === '/' || (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) &&
    !typing
  ) {
    event.preventDefault();
    search?.focus();
  }
});

const apiBase = document.body.dataset.apiBase?.replace(/\/$/, '');
const statusLabels: Record<string, string> = {
  normal: '正常',
  watch: '观察',
  alert: '预警',
  retired: '已退市',
};
const statusClasses: Record<string, string> = {
  normal: 'st-ok',
  watch: 'st-watch',
  alert: 'st-alert',
  retired: 'st-dead',
};
const displayDate = (value: unknown) =>
  typeof value === 'string'
    ? new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(value))
    : '—';
const displayTime = (value: unknown) =>
  typeof value === 'string'
    ? new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '—';
const appendText = (element: HTMLElement | null, value: unknown) => {
  if (element)
    element.textContent =
      typeof value === 'string' || typeof value === 'number' ? String(value) : '暂无';
};
const grayEmpty = (element: HTMLElement | null, message: string) => {
  if (!element) return;
  if (element.childElementCount === 0) {
    const p = document.createElement('p');
    p.className = 'empty compact';
    p.textContent = message;
    element.replaceChildren(p);
  }
  element.dataset.state = 'empty';
};
const formatChange = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
};
type RelayLike = {
  code: string;
  name: string;
  status?: string | null;
  status_at?: string | null;
  last_verified_at?: string | null;
  retired_at?: string | null;
  health?: number | null;
  change_24h?: number | null;
  survival_days?: number | null;
  status_fact?: string | null;
  trend?: Array<{ observed_at?: string; health?: number | null }>;
};
type MarketEvent = {
  relay_code: string;
  name: string;
  observed_at: string;
  new_status: string;
  fact: string;
};
const sparkSvg = (values: Array<number | null | undefined> | undefined, className = 'spark') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 64 24');
  svg.setAttribute('aria-hidden', 'true');
  const points = (values ?? []).filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  );
  if (points.length < 2) {
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', '32');
    text.setAttribute('y', '16');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('class', 'spark-empty');
    text.textContent = '—';
    svg.append(text);
    return svg;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => {
    const x = (index / (points.length - 1)) * 60 + 2;
    const y = 20 - ((value - min) / span) * 16;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  polyline.setAttribute('points', coords.join(' '));
  polyline.setAttribute('fill', 'none');
  svg.append(polyline);
  return svg;
};
const relayRow = (relay: RelayLike) => {
  const row = document.createElement('a');
  row.className = 'relay-row';
  row.href = `/market/relay/?code=${encodeURIComponent(relay.code)}`;
  const main = document.createElement('div');
  main.className = 'r-main';
  const name = document.createElement('div');
  name.className = 'r-name';
  const nm = document.createElement('span');
  nm.className = 'nm';
  nm.textContent = relay.name;
  const status = relay.retired_at ? 'retired' : relay.status || '';
  const st = document.createElement('span');
  st.className = `st ${statusClasses[status] || ''}`.trim();
  st.textContent = statusLabels[status] || '待核实';
  name.append(nm, st);
  const note = document.createElement('div');
  note.className = 'r-note';
  note.textContent = relay.status_fact || '状态待核实';
  main.append(name, note);
  row.append(main);
  row.append(sparkSvg(relay.trend?.map((point) => point.health)));
  const checked = document.createElement('span');
  checked.className = 'r-check';
  checked.textContent = relay.status_at
    ? displayTime(relay.status_at)
    : relay.last_verified_at
      ? displayTime(relay.last_verified_at)
      : '尚无记录';
  row.append(checked);
  const days = document.createElement('span');
  days.className = 'r-days';
  days.textContent = typeof relay.survival_days === 'number' ? `${relay.survival_days} 天` : '—';
  row.append(days);
  return row;
};
const articleForViews = document.querySelector<HTMLElement>('[data-article][data-article-id]');
if (apiBase && articleForViews?.dataset.articleId) {
  const articleId = articleForViews.dataset.articleId;
  try {
    if (!sessionStorage.getItem(`view:${articleId}`)) {
      sessionStorage.setItem(`view:${articleId}`, '1');
      fetch(`${apiBase}/v1/articles/${encodeURIComponent(articleId)}/view`, {
        method: 'POST',
        credentials: 'omit',
      }).catch(() => undefined);
    }
  } catch {}
}
if (apiBase) {
  const fetchJson = async (path: string) => {
    const response = await fetch(`${apiBase}${path}`, { credentials: 'omit' });
    if (!response.ok) throw new Error(`${path} ${response.status}`);
    return (await response.json()) as any;
  };
  const loadMarket = async () => {
    try {
      const market = await fetchJson('/v1/market');
      const relays: RelayLike[] = Array.isArray(market.relays) ? market.relays : [];
      const index = typeof market.index === 'number' ? market.index : null;
      const change = typeof market.index_change_24h === 'number' ? market.index_change_24h : null;
      document.querySelectorAll<HTMLElement>('[data-market-index]').forEach((element) => {
        element.textContent = index === null ? '样本不足' : index.toFixed(2);
        element.classList.toggle('is-empty', index === null);
        element.removeAttribute('data-pending');
      });
      document.querySelectorAll<HTMLElement>('[data-market-change]').forEach((element) => {
        element.textContent = formatChange(change);
        element.classList.toggle('up', (change ?? 0) > 0);
        element.classList.toggle('down', (change ?? 0) < 0);
        element.classList.toggle('is-empty', change === null);
        element.removeAttribute('data-pending');
      });
      document.querySelectorAll<HTMLElement>('[data-relay-count]').forEach((element) => {
        appendText(element, relays.length);
        element.removeAttribute('data-pending');
        element.classList.remove('stat-pending', 'is-pending');
        element
          .closest<HTMLElement>('[data-remote-stat]')
          ?.classList.toggle('is-empty', relays.length === 0);
      });
      document.querySelectorAll<HTMLElement>('[data-warning-count]').forEach((element) => {
        appendText(element, market.warnings ?? 0);
        element.removeAttribute('data-pending');
        element.classList.remove('stat-pending', 'is-pending');
        element
          .closest<HTMLElement>('[data-remote-stat]')
          ?.classList.toggle('is-empty', (market.warnings ?? 0) === 0);
      });
      document.querySelectorAll<HTMLElement>('[data-relay-delta]').forEach((element) => {
        const yesterday =
          market.yesterday && typeof market.yesterday.listed === 'number'
            ? market.yesterday.listed
            : null;
        element.textContent =
          yesterday === null ? '较昨日 —' : `较昨日 ${relays.length - yesterday}`;
        element.classList.toggle('is-empty', yesterday === null);
        element.removeAttribute('data-pending');
      });
      document.querySelectorAll<HTMLElement>('[data-warning-delta]').forEach((element) => {
        const yesterday =
          market.yesterday && typeof market.yesterday.warnings === 'number'
            ? market.yesterday.warnings
            : null;
        const today = market.warnings ?? 0;
        element.textContent =
          yesterday === null ? '较昨日 —' : `较昨日 ${today - yesterday}`;
        element.classList.toggle('is-empty', yesterday === null);
        element.removeAttribute('data-pending');
      });
      document.querySelectorAll<HTMLElement>('[data-market-updated]').forEach((element) =>
        appendText(
          element,
          market.asOf ? `数据更新时间 ${displayDate(market.asOf)}` : '数据更新时间：尚无核实或采集记录',
        ),
      );
      document.querySelectorAll<HTMLElement>('[data-nav-index]').forEach((element) => {
        element.textContent = index === null ? '样本不足' : index.toFixed(1);
        element.classList.toggle('is-empty', index === null);
        element.removeAttribute('data-pending');
      });
      document.querySelectorAll<HTMLElement>('[data-nav-change]').forEach((element) => {
        element.textContent = change === null ? '' : formatChange(change);
        element.classList.toggle('up', (change ?? 0) > 0);
        element.classList.toggle('down', (change ?? 0) < 0);
        element.hidden = change === null;
      });
      document
        .querySelectorAll<HTMLElement>('[data-market-strip]')
        .forEach((container) => {
          container.replaceChildren();
          if (relays.length === 0) {
            const span = document.createElement('span');
            span.className = 'muted';
            span.textContent = '暂无行情';
            container.append(span);
          } else {
            relays.slice(0, 6).forEach((relay) => {
              const chip = document.createElement('a');
              chip.className = 'strip-coin';
              chip.href = `/market/relay/?code=${encodeURIComponent(relay.code)}`;
              const code = document.createElement('b');
              code.textContent = relay.code;
              const price = document.createElement('span');
              price.className = 'sc-price';
              price.textContent = relay.health == null ? '样本不足' : relay.health.toFixed(2);
              price.classList.toggle('is-empty', relay.health == null);
              const delta = document.createElement('span');
              const deltaValue = relay.change_24h ?? null;
              delta.className = deltaValue === null ? 'is-empty' : deltaValue > 0 ? 'up' : deltaValue < 0 ? 'down' : '';
              delta.textContent = formatChange(deltaValue) || '—';
              chip.append(code, price, delta);
              chip.append(sparkSvg(relay.trend?.map((point) => point.health), 'mini-spark'));
              container.append(chip);
            });
          }
          container.dataset.state = 'ready';
        });
      const rows = document.querySelector<HTMLElement>('[data-market-rows]');
      if (rows) {
        rows.replaceChildren();
        relays.forEach((relay, rowIndex) => {
          const row = document.createElement('tr');
          const rank = document.createElement('td');
          rank.textContent = String(rowIndex + 1);
          const nameCell = document.createElement('td');
          const link = document.createElement('a');
          link.href = `/market/relay/?code=${encodeURIComponent(relay.code)}`;
          link.textContent = `${relay.code} · ${relay.name}`;
          nameCell.append(link);
          const health = document.createElement('td');
          health.textContent = relay.retired_at
            ? '0 · 已退市'
            : relay.health == null
              ? '样本不足'
              : relay.health.toFixed(2);
          health.classList.toggle('is-empty', !relay.retired_at && relay.health == null);
          const status = document.createElement('td');
          status.textContent = relay.retired_at
            ? '已退市'
            : statusLabels[relay.status || ''] || '待核实';
          const checked = document.createElement('td');
          checked.textContent =
            relay.status_at || relay.last_verified_at
              ? displayDate(relay.status_at || relay.last_verified_at)
              : '尚无核实记录';
          row.append(rank, nameCell, health, status, checked);
          rows.append(row);
        });
        if (relays.length === 0) {
          const row = document.createElement('tr');
          const cell = document.createElement('td');
          cell.colSpan = 5;
          cell.textContent = '暂无符合公开条件的中转站记录。';
          row.append(cell);
          rows.append(row);
        }
      }
      const statusBox = document.querySelector<HTMLElement>('[data-home-status]');
      if (statusBox) {
        statusBox.replaceChildren();
        const recent = [...relays]
          .sort((a, b) => Date.parse(b.status_at || '') - Date.parse(a.status_at || ''))
          .slice(0, 3);
        if (recent.length === 0) {
          const p = document.createElement('p');
          p.className = 'empty compact';
          p.textContent = '暂无已核实中转站';
          statusBox.append(p);
        } else {
          recent.forEach((relay) => statusBox.append(relayRow(relay)));
        }
        statusBox.dataset.state = 'ready';
      }
      const activityTrack = document.querySelector<HTMLElement>('[data-activity-track]');
      if (activityTrack) {
        activityTrack.replaceChildren();
        const events: MarketEvent[] = Array.isArray(market.activity) ? market.activity : [];
        const buildTexts = () =>
          events.map((event) => {
            const txt = document.createElement('span');
            txt.className = 'txt';
            const b = document.createElement('b');
            b.textContent = event.relay_code;
            txt.append(b, document.createTextNode(` · ${event.name} · `));
            const ok = document.createElement('span');
            ok.className = 'ok';
            ok.textContent = statusLabels[event.new_status] || event.new_status;
            txt.append(
              ok,
              document.createTextNode(` · ${event.fact} · ${displayTime(event.observed_at)}`),
            );
            return txt;
          });
        if (events.length === 0) {
          const txt = document.createElement('span');
          txt.className = 'txt';
          txt.textContent = '暂无站长动态';
          activityTrack.append(txt);
          activityTrack.classList.add('is-static');
        } else {
          activityTrack.classList.remove('is-static');
          const texts = buildTexts();
          activityTrack.append(...texts);
          texts.forEach((txt) => {
            const ariaCopy = txt.cloneNode(true) as HTMLElement;
            ariaCopy.setAttribute('aria-hidden', 'true');
            activityTrack.append(ariaCopy);
          });
        }
        const activityTime = document.querySelector<HTMLElement>('[data-activity-time]');
        if (activityTime) {
          activityTime.textContent = `更新于 ${displayTime(market.asOf)}`;
          activityTime.hidden = !market.asOf;
        }
      }
    } catch (error) {
      console.error('行情加载失败，稍后自动重试', error);
      document
        .querySelectorAll<HTMLElement>('[data-market-strip], [data-home-status]')
        .forEach((element) => {
          grayEmpty(element, '暂无行情');
        });
      document.querySelectorAll<HTMLElement>('[data-market-index]').forEach((element) => {
        element.removeAttribute('data-pending');
        element.textContent = '样本不足';
        element.classList.add('is-empty');
      });
      document
        .querySelectorAll<HTMLElement>('[data-relay-count], [data-warning-count]')
        .forEach((element) => {
          element.removeAttribute('data-pending');
          element.textContent = '暂无';
          element.classList.add('is-empty', 'stat-pending');
        });
      document
        .querySelectorAll<HTMLElement>('[data-relay-delta], [data-warning-delta]')
        .forEach((element) => {
          element.removeAttribute('data-pending');
          element.textContent = '较昨日 —';
          element.classList.add('is-empty');
        });
      document.querySelectorAll<HTMLElement>('[data-nav-index]').forEach((element) => {
        element.removeAttribute('data-pending');
        element.textContent = '样本不足';
        element.classList.add('is-empty');
      });
      document.querySelectorAll<HTMLElement>('[data-nav-change]').forEach((element) => {
        element.hidden = true;
      });
    }
  };
  const loadPredictions = async () => {
    try {
      const result = await fetchJson('/v1/predictions');
      const items: Array<{
        id: string;
        title: string;
        closes_at: string;
        status: string;
        pool_points: number;
        active_bets: number;
      }> = Array.isArray(result.items) ? result.items : [];
      const active = items.filter((item) => item.status === 'open');
      document
        .querySelectorAll<HTMLElement>('[data-market-bets], [data-home-prediction]')
        .forEach((container) => {
          container.replaceChildren();
          if (active.length === 0) {
            const p = document.createElement('p');
            p.className = 'empty compact';
            p.textContent = '暂无进行中的竞猜';
            container.append(p);
            container.dataset.state = 'empty';
            container.closest<HTMLElement>('[data-prediction-card]')?.classList.add('is-empty');
          } else {
            active.slice(0, 3).forEach((item) => {
              const link = document.createElement('a');
              link.className = 'predict-item';
              link.href = '/predictions/';
              const title = document.createElement('b');
              title.textContent = item.title;
              const meta = document.createElement('span');
              meta.textContent = `截止 ${displayDate(item.closes_at)} · 奖池 ${item.pool_points} 积分`;
              link.append(title, meta);
              container.append(link);
            });
            container.dataset.state = 'ready';
            container
              .closest<HTMLElement>('[data-prediction-card]')
              ?.classList.remove('is-empty');
          }
        });
    } catch (error) {
      console.error('竞猜加载失败，稍后自动重试', error);
      document
        .querySelectorAll<HTMLElement>('[data-home-prediction], [data-market-bets]')
        .forEach((element) => {
          grayEmpty(element, '暂无进行中的竞猜');
        });
    }
  };
  const loadContentStats = async () => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-topic]'));
    const ids = [
      ...new Set(cards.map((card) => card.dataset.articleId || card.dataset.id || '').filter(Boolean)),
    ];
    if (!ids.length) return;
    try {
      const result = await fetchJson(`/v1/content-stats?ids=${encodeURIComponent(ids.join(','))}`);
      const items: Array<{
        article_id: string;
        views: number | null;
        pinned: boolean | null;
      }> = Array.isArray(result.items) ? result.items : [];
      const byId = new Map(items.map((item) => [item.article_id, item]));
      cards.forEach((card) => {
        const stats = byId.get(card.dataset.articleId || '');
        if (!stats) return;
        card.dataset.views = String(stats.views ?? 0);
        card.dataset.pinned = String(Boolean(stats.pinned));
        const views = card.querySelector<HTMLElement>('[data-topic-views]');
        if (views) {
          views.textContent = `阅读 ${stats.views ?? 0}`;
          views.hidden = false;
        }
        const pinnedBadge = card.querySelector<HTMLElement>('[data-pinned-badge]');
        if (pinnedBadge) pinnedBadge.hidden = !Boolean(stats.pinned);
      });
      document.querySelectorAll<HTMLElement>('[data-feed]').forEach((feed) => {
        feed.dispatchEvent(new Event('soofun:content-stats'));
      });
    } catch (error) {
      console.error('内容统计加载失败，稍后自动重试', error);
    }
  };
  const loadMe = async () => {
    const link = document.querySelector<HTMLAnchorElement>('[data-auth-link]');
    if (!link) return;
    try {
      const response = await fetch(`${apiBase}/v1/me`, { credentials: 'include' });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(`me ${response.status}`);
      const me = (await response.json()) as { name?: string };
      link.textContent = me.name || '我的';
      link.href = '/account/';
      link.classList.add('logged-in');
    } catch (error) {
      console.error('登录状态检查失败', error);
    }
  };
  const refreshPublic = () => {
    if (document.visibilityState !== 'visible') return;
    loadMarket();
    loadPredictions();
    loadContentStats();
    loadMe();
  };
  refreshPublic();
  window.setInterval(refreshPublic, 60_000);
}
document.querySelectorAll<HTMLElement>('[data-qa-card]').forEach((card) => {
  const slides = Array.from(card.querySelectorAll<HTMLElement>('[data-qa-slide]'));
  const button = card.querySelector<HTMLButtonElement>('[data-qa-next]');
  let index = 0;
  const show = (next: number) => {
    if (!slides.length) return;
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      slide.hidden = slideIndex !== index;
    });
  };
  button?.addEventListener('click', () => show(index + 1));
  show(0);
});
document.querySelectorAll<HTMLElement>('[data-featured]').forEach((card) => {
  const items = Array.from(card.querySelectorAll<HTMLElement>('[data-feature]'));
  const button = card.querySelector<HTMLButtonElement>('[data-featured-next]');
  const empty = card.querySelector<HTMLElement>('[data-featured-empty]');
  const renderFeature = (start: number) => {
    const eligible = items.filter(
      (item) => !item.dataset.expires || Date.parse(item.dataset.expires) > Date.now(),
    );
    items.forEach((item) => {
      item.hidden = true;
    });
    if (eligible.length) eligible[start % eligible.length].hidden = false;
    if (empty) empty.hidden = eligible.length > 0;
  };
  let selected = 0;
  button?.addEventListener('click', () => {
    selected += 1;
    renderFeature(selected);
  });
  renderFeature(selected);
});

document.querySelectorAll<HTMLElement>('[data-category-feed]').forEach((feed) => {
  const rows = Array.from(feed.querySelectorAll<HTMLElement>('[data-category-row]'));
  const chips = Array.from(feed.querySelectorAll<HTMLButtonElement>('[data-chip]'));
  const empty = feed.querySelector<HTMLElement>('[data-category-empty]');
  let selectedTag = '';
  chips.forEach((chip) =>
    chip.addEventListener('click', () => {
      selectedTag = chip.dataset.chip || '';
      chips.forEach((item) => item.setAttribute('aria-pressed', String(item === chip)));
      let shown = 0;
      rows.forEach((row) => {
        const tags = JSON.parse(row.dataset.tags || '[]') as string[];
        row.hidden = !!selectedTag && !tags.includes(selectedTag);
        if (!row.hidden) shown += 1;
      });
      if (empty) empty.hidden = shown > 0;
    }),
  );
});

const account = document.querySelector<HTMLElement>('[data-account]');
if (account) {
  const state = account.querySelector<HTMLElement>('[data-account-state]');
  const login = account.querySelector<HTMLElement>('[data-account-login]');
  if (!apiBase) {
    if (state) state.textContent = '账户 API 未配置。';
  } else {
    fetch(`${apiBase}/v1/me`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error('authentication_required');
        return (await response.json()) as {
          name: string;
          balance: number;
          ledger: Array<{ amount: number; kind: string; created_at: string }>;
          bets: Array<{ title: string; status: string; amount: number; created_at: string }>;
          favorites: Array<{ article_id: string }>;
        };
      })
      .then((data) => {
        if (state) state.textContent = '';
        if (login) login.hidden = true;
        const summary = account.querySelector<HTMLElement>('[data-account-summary]');
        if (summary) summary.hidden = false;
        appendText(account.querySelector<HTMLElement>('[data-account-name]'), data.name);
        appendText(account.querySelector<HTMLElement>('[data-account-balance]'), data.balance);
        const ledger = account.querySelector<HTMLOListElement>('[data-account-ledger]');
        data.ledger.forEach((entry) => {
          const item = document.createElement('li');
          item.textContent = `${entry.kind} · ${entry.amount > 0 ? '+' : ''}${entry.amount} · ${displayDate(entry.created_at)}`;
          ledger?.append(item);
        });
        const bets = account.querySelector<HTMLOListElement>('[data-account-bets]');
        data.bets.forEach((entry) => {
          const item = document.createElement('li');
          item.textContent = `${entry.title} · ${entry.status} · ${entry.amount} 积分`;
          bets?.append(item);
        });
        const favorites = account.querySelector<HTMLElement>('[data-account-favorites]');
        data.favorites.forEach((entry) => {
          const item = document.createElement('li');
          const link = document.createElement('a');
          link.href = `/blog/${entry.article_id}/`;
          link.textContent = entry.article_id;
          item.append(link);
          favorites?.append(item);
        });
      })
      .catch(() => {
        if (state) state.textContent = '尚未登录或账户服务暂不可用。';
      });
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-favorite]').forEach((button) => {
  if (!apiBase) return;
  const id = button.dataset.id || '';
  fetch(`${apiBase}/v1/me`, { credentials: 'include' })
    .then(async (response) =>
      response.ok
        ? ((await response.json()) as { favorites: Array<{ article_id: string }> })
        : null,
    )
    .then((data) => {
      const saved = Boolean(data?.favorites.some((item) => item.article_id === id));
      button.setAttribute('aria-pressed', String(saved));
      button.textContent = saved ? '已收藏' : '收藏';
    })
    .catch(() => {
      button.setAttribute('aria-pressed', 'false');
    });
  button.addEventListener('click', async () => {
    const wasSaved = button.getAttribute('aria-pressed') === 'true';
    try {
      const response = await fetch(`${apiBase}/v1/favorites`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: wasSaved ? 'remove' : 'add', articleId: id }),
      });
      if (!response.ok) throw new Error('favorite_not_saved');
      button.setAttribute('aria-pressed', String(!wasSaved));
      button.textContent = wasSaved ? '收藏' : '已收藏';
    } catch {
      const status = button
        .closest('[data-article]')
        ?.querySelector<HTMLElement>('[data-interaction-status]');
      if (status) status.textContent = '请先登录，或稍后重试。';
    }
  });
});

const adminPanel = document.querySelector<HTMLElement>('[data-admin-panel]');
if (adminPanel) {
  const api = adminPanel.dataset.apiUrl?.replace(/\/$/, '');
  const state = adminPanel.querySelector<HTMLElement>('[data-admin-state]');
  const controls = adminPanel.querySelector<HTMLElement>('[data-admin-controls]');
  if (!api) {
    if (state) state.textContent = 'Workers API 未配置。';
  } else
    fetch(`${api}/v1/me`, { credentials: 'include' })
      .then(async (response) =>
        response.ok ? ((await response.json()) as { role: string }) : null,
      )
      .then((user) => {
        if (!user || user.role !== 'admin') {
          if (state) state.textContent = '需要已授权的站长账号。';
          return;
        }
        if (state) state.textContent = '已验证站长会话。';
        if (controls) controls.hidden = false;
      })
      .catch(() => {
        if (state) state.textContent = '无法读取站长会话。';
      });
}

const predictions = document.querySelector<HTMLElement>('[data-predictions]');
if (predictions) {
  const api = predictions.dataset.apiUrl?.replace(/\/$/, '');
  const state = predictions.querySelector<HTMLElement>('[data-prediction-state]');
  const list = predictions.querySelector<HTMLElement>('[data-prediction-list]');
  const login = predictions.querySelector<HTMLElement>('[data-prediction-login]');
  const ranking = predictions.querySelector<HTMLOListElement>('[data-leaderboard]');
  const rankingEmpty = predictions.querySelector<HTMLElement>('[data-leaderboard-empty]');
  const rankButtons = predictions.querySelectorAll<HTMLButtonElement>('[data-rank-type]');
  let activeRanking = 'points';
  const loadRanking = async (type: string) => {
    activeRanking = type;
    rankButtons.forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.rankType === type)),
    );
    ranking?.replaceChildren();
    if (rankingEmpty) {
      rankingEmpty.hidden = false;
      rankingEmpty.textContent = api ? '正在读取排行榜。' : '排行榜服务尚未配置。';
    }
    if (!api || !ranking) return;

    try {
      const response = await fetch(`${api}/v1/leaderboard?type=${type}`);
      if (!response.ok) throw new Error('排行榜暂不可用');
      const board = (await response.json()) as {
        items: Array<{ display_name: string; score: number; wins: number; settled: number }>;
      };
      if (activeRanking !== type) return;
      board.items.forEach((entry, index) => {
        const item = document.createElement('li');
        item.textContent =
          type === 'points'
            ? `${index + 1}. ${entry.display_name} · ${entry.score} 积分`
            : `${index + 1}. ${entry.display_name} · ${(entry.score * 100).toFixed(1)}% · ${entry.wins}/${entry.settled} 题`;
        ranking.append(item);
      });
      if (rankingEmpty) {
        rankingEmpty.hidden = board.items.length > 0;
        rankingEmpty.textContent = '暂无排行榜数据。';
      }
      document.querySelectorAll<HTMLButtonElement>('[data-public-retry]').forEach((button) => { button.hidden = true; });
    } catch {
      if (activeRanking === type && rankingEmpty) {
        rankingEmpty.hidden = false;
        rankingEmpty.textContent = '排行榜暂时无法加载。';
      }
    }
  };
  rankButtons.forEach((button) =>
    button.addEventListener('click', () => loadRanking(button.dataset.rankType || 'points')),
  );
  if (!api) {
    if (state) state.textContent = '竞猜 API 未配置。';
    void loadRanking('points');
  } else {
    const render = async () => {
      const [marketsResponse, accountResponse] = await Promise.all([
        fetch(`${api}/v1/predictions`),
        fetch(`${api}/v1/me`, { credentials: 'include' }),
      ]);
      if (!marketsResponse.ok) throw new Error('竞猜 API 暂不可用');
      const result = (await marketsResponse.json()) as {
        items: Array<{
          id: string;
          title: string;
          relay_code: string | null;
          closes_at: string;
          status: string;
          active_bets: number;
          pool_points: number;
          options: Array<{ option_id: string; label: string }>;
          poll: Array<{ optionId: string; label: string; votes: number }>;
          totalVotes: number;
        }>;
      };
      const account = accountResponse.ok
        ? ((await accountResponse.json()) as {
            balance: number;
            bets: Array<{ id: string; market_id: string; status: string; amount: number }>;
            polls: Array<{ market_id: string }>;
          })
        : null;
      if (state)
        state.textContent = account
          ? `当前积分 ${account.balance}`
          : '当前未登录，登录后可以参与竞猜。';
      if (login) login.hidden = Boolean(account);
      if (!list) return;
      list.replaceChildren();
      await loadRanking(activeRanking);
      result.items.forEach((market) => {
        const card = document.createElement('section');
        card.className = 'card section';
        const title = document.createElement('h2');
        title.textContent = market.title;
        const meta = document.createElement('p');
        meta.className = 'meta';
        meta.textContent = `${market.status} · 截止 ${displayDate(market.closes_at)} · ${market.active_bets} 注 · ${market.pool_points} 积分奖池`;
        card.append(title, meta);
        const voteInfo = document.createElement('p');
        voteInfo.className = 'meta';
        voteInfo.textContent = `站内投票 ${market.totalVotes} 票 · 仅表示用户选择，不代表真实跑路概率或指数价`;
        card.append(voteInfo);
        market.poll.forEach((option) => {
          const row = document.createElement('p');
          row.textContent = `${option.label} · ${option.votes} 票${market.totalVotes ? ` · ${Math.round((option.votes * 100) / market.totalVotes)}%` : ''}`;
          const meter = document.createElement('progress');
          meter.max = Math.max(market.totalVotes, 1);
          meter.value = option.votes;
          meter.setAttribute('aria-label', `${option.label} 的站内票数`);
          row.append(meter);
          card.append(row);
        });
        const alreadyVoted = Boolean(account?.polls.some((vote) => vote.market_id === market.id));
        if (account && market.status === 'open' && !alreadyVoted) {
          const voteForm = document.createElement('form');
          voteForm.className = 'row';
          const voteChoice = document.createElement('select');
          voteChoice.setAttribute('aria-label', '站内投票选项');
          market.options.forEach((choice) => {
            const item = document.createElement('option');
            item.value = choice.option_id;
            item.textContent = choice.label;
            voteChoice.append(item);
          });
          const voteButton = document.createElement('button');
          voteButton.type = 'submit';
          voteButton.textContent = '提交站内投票';
          voteForm.append(voteChoice, voteButton);
          voteForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const response = await fetch(`${api}/v1/polls`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ marketId: market.id, choice: voteChoice.value }),
            });
            if (!response.ok) {
              if (state) state.textContent = '投票失败，可能已投过或已截止。';
              return;
            }
            await render();
          });
          card.append(voteForm);
        }
        const activeBet = account?.bets.find(
          (bet) => bet.market_id === market.id && bet.status === 'active',
        );
        if (activeBet) {
          const withdraw = document.createElement('button');
          withdraw.type = 'button';
          withdraw.textContent = `撤销 ${activeBet.amount} 积分下注`;
          withdraw.addEventListener('click', async () => {
            const response = await fetch(`${api}/v1/bets`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ action: 'withdraw', betId: activeBet.id }),
            });
            if (!response.ok) {
              if (state) state.textContent = '撤销失败，可能已截止或已结算。';
              return;
            }
            await render();
          });
          card.append(withdraw);
        } else if (account && market.status === 'open') {
          const form = document.createElement('form');
          form.className = 'row';
          const option = document.createElement('select');
          option.setAttribute('aria-label', '竞猜选项');
          market.options.forEach((choice) => {
            const item = document.createElement('option');
            item.value = choice.option_id;
            item.textContent = choice.label;
            option.append(item);
          });
          const amount = document.createElement('select');
          amount.setAttribute('aria-label', '下注积分');
          [10, 50, 100].forEach((points) => {
            const item = document.createElement('option');
            item.value = String(points);
            item.textContent = `${points} 积分`;
            amount.append(item);
          });
          const submit = document.createElement('button');
          submit.type = 'submit';
          submit.textContent = '提交竞猜';
          form.append(option, amount, submit);
          form.addEventListener('submit', async (event) => {
            event.preventDefault();
            submit.disabled = true;
            const response = await fetch(`${api}/v1/bets`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                action: 'place',
                marketId: market.id,
                optionId: option.value,
                amount: Number(amount.value),
                id: crypto.randomUUID(),
              }),
            });
            submit.disabled = false;
            if (!response.ok) {
              if (state) state.textContent = '下注失败，请检查积分或截止状态。';
              return;
            }
            await render();
          });
          card.append(form);
        }
        list.append(card);
      });
      if (!result.items.length && state)
        state.textContent = account
          ? `当前积分 ${account.balance}。暂无公开题目。`
          : '暂无公开题目。';
    };
    render().catch(() => {
      if (state) state.textContent = '竞猜 API 暂不可用。';
    });
  }
}

const relayDetailPanel = document.querySelector<HTMLElement>('[data-relay-detail]');
if (relayDetailPanel) {
  const api = relayDetailPanel.dataset.apiUrl?.replace(/\/$/, '');
  const code = new URLSearchParams(location.search).get('code') || '';
  const state = relayDetailPanel.querySelector<HTMLElement>('[data-relay-status]');
  const reviewForm = relayDetailPanel.querySelector<HTMLFormElement>('[data-review-form]');
  if (!api || !code) {
    if (state) state.textContent = api ? '缺少站点代码。' : 'Workers API 未配置。';
  } else {
    const load = async () => {
      const response = await fetch(`${api}/v1/relays/${encodeURIComponent(code)}`);
      if (!response.ok) throw new Error('站点记录不可用');
      const data = (await response.json()) as {
        relay: {
          code: string;
          name: string;
          source_url: string;
          invite_url: string | null;
          disclosure: string | null;
          health: number | null;
          status: string | null;
          status_at: string | null;
          retired_at: string | null;
        };
        events: Array<{
          observed_at: string;
          new_status: string;
          fact: string;
          evidence_url: string;
          source: string;
          credibility: string;
        }>;
        snapshots: Array<{
          observed_at: string;
          health: number | null;
          verification_score: number | null;
          probe_score: number | null;
          review_score: number | null;
        }>;
        probes: Array<{
          observed_at: string;
          success: number;
          latency_ms: number | null;
          first_token_ms: number | null;
          method: string;
          credibility: string;
          details: string;
        }>;
        reviews: Array<{
          stability: number;
          quality: number;
          support: number;
          price: number;
          weight: number;
          tags: string;
          summary: string;
          created_at: string;
        }>;
      };
      const relay = data.relay;
      appendText(relayDetailPanel.querySelector<HTMLElement>('[data-relay-code]'), relay.code);
      appendText(relayDetailPanel.querySelector<HTMLElement>('[data-relay-name]'), relay.name);
      appendText(
        state,
        `${statusLabels[relay.status || ''] || '待核实'} · ${relay.status_at ? displayDate(relay.status_at) : '尚无状态记录'}${relay.retired_at ? ' · 已退市' : ''}`,
      );
      const source = relayDetailPanel.querySelector<HTMLElement>('[data-relay-source]');
      if (source) {
        const link = document.createElement('a');
        link.href = relay.source_url;
        link.rel = 'nofollow noopener noreferrer';
        link.target = '_blank';
        link.textContent = '查看公开来源';
        source.replaceChildren(link);
        if (relay.invite_url) {
          source.append(document.createTextNode(' · '));
          const invite = document.createElement('a');
          invite.href = relay.invite_url;
          invite.rel = 'nofollow sponsored noopener noreferrer';
          invite.target = '_blank';
          invite.textContent = relay.disclosure || '推广链接';
          source.append(invite);
        }
      }
      const snapshots = relayDetailPanel.querySelector<HTMLElement>('[data-relay-health]');
      if (snapshots) {
        snapshots.textContent = data.snapshots.length
          ? `最新指数 ${data.snapshots[0].health ?? '样本不完整'} · ${displayDate(data.snapshots[0].observed_at)} · 核实 ${data.snapshots[0].verification_score ?? '—'} / 采集 ${data.snapshots[0].probe_score ?? '—'} / 点评 ${data.snapshots[0].review_score ?? '—'}`
          : '样本不足：暂无可用指数样本。';
      }
      const chart = relayDetailPanel.querySelector<SVGSVGElement>('[data-relay-chart]');
      const chartState = relayDetailPanel.querySelector<HTMLElement>('[data-chart-state]');
      const rangeButtons = relayDetailPanel.querySelectorAll<HTMLButtonElement>('[data-range]');
      const drawChart = (days: number) => {
        if (!chart) return;
        chart.replaceChildren();
        const cutoff = Date.now() - days * 86400000;
        const samples = data.snapshots
          .filter((sample) => sample.health !== null && Date.parse(sample.observed_at) >= cutoff)
          .sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at));
        if (samples.length < 2) {
          if (chartState) chartState.textContent = `近 ${days} 日历史样本不足 2 个。`;
          return;
        }
        if (chartState)
          chartState.textContent = `近 ${days} 日 · ${samples.length} 个记录点 · ${samples.at(-1)?.health} / 100`;
        const points = samples
          .map(
            (sample, index) =>
              `${20 + (index * 560) / (samples.length - 1)},${160 - Number(sample.health) * 1.5}`,
          )
          .join(' ');
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        line.setAttribute('points', points);
        line.setAttribute('fill', 'none');
        line.setAttribute('stroke', 'currentColor');
        line.setAttribute('stroke-width', '3');
        chart.append(line);
      };
      rangeButtons.forEach((button) =>
        button.addEventListener('click', () => {
          rangeButtons.forEach((item) =>
            item.setAttribute('aria-pressed', String(item === button)),
          );
          drawChart(Number(button.dataset.range));
        }),
      );
      drawChart(7);
      const history = relayDetailPanel.querySelector<HTMLOListElement>('[data-relay-history]');
      data.events.forEach((event) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = event.evidence_url;
        link.rel = 'nofollow noopener noreferrer';
        link.target = '_blank';
        link.textContent = '核实证据';
        item.append(
          document.createTextNode(
            `${displayDate(event.observed_at)} · ${statusLabels[event.new_status] || event.new_status} · ${event.fact} · `,
          ),
          link,
        );
        history?.append(item);
      });
      const probes = relayDetailPanel.querySelector<HTMLElement>('[data-relay-probes]');
      if (probes) {
        probes.replaceChildren();
        if (!data.probes.length) probes.textContent = '暂无已公开采集记录。';
        else
          data.probes.forEach((probe) => {
            const p = document.createElement('p');
            p.textContent = `${displayDate(probe.observed_at)} · ${probe.success ? '成功' : '失败'} · ${probe.latency_ms ?? '—'} ms · ${probe.credibility} · ${probe.details}`;
            probes.append(p);
          });
      }
      const reviews = relayDetailPanel.querySelector<HTMLElement>('[data-relay-reviews]');
      const reviewSummary = relayDetailPanel.querySelector<HTMLElement>(
        '[data-relay-review-summary]',
      );
      if (reviews) {
        reviews.replaceChildren();
        data.reviews.forEach((review) => {
          const item = document.createElement('li');
          item.textContent = `稳定 ${review.stability}/5 · 质量 ${review.quality}/5 · 客服 ${review.support}/5 · 价格 ${review.price}/5 · ${review.summary} · ${displayDate(review.created_at)}`;
          reviews.append(item);
        });
      }
      if (reviewSummary) {
        if (!data.reviews.length) reviewSummary.textContent = '暂无已核实点评。';
        else {
          const average = (key: 'stability' | 'quality' | 'support' | 'price') => {
            const totalWeight = data.reviews.reduce((sum, review) => sum + review.weight, 0);
            return totalWeight
              ? (
                  data.reviews.reduce((sum, review) => sum + review[key] * review.weight, 0) /
                  totalWeight
                ).toFixed(2)
              : '—';
          };
          reviewSummary.textContent = `${data.reviews.length} 条公开点评 · 稳定 ${average('stability')} · 模型 ${average('quality')} · 客服 ${average('support')} · 价格 ${average('price')}`;
        }
      }
      const accountResponse = await fetch(`${api}/v1/me`, { credentials: 'include' });
      const reviewArea = relayDetailPanel.querySelector<HTMLElement>('[data-review-area]');
      if (reviewArea) reviewArea.hidden = !accountResponse.ok;
      if (reviewForm) reviewForm.dataset.relayCode = relay.code;
    };
    load().catch((error) => {
      if (state) state.textContent = error instanceof Error ? error.message : '读取失败';
    });
    reviewForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const values = new FormData(reviewForm);
      const tags = String(values.get('tags') || '')
        .split(/[，,]/)
        .map((tag) => tag.trim())
        .filter(Boolean);
      const body = {
        relayCode: reviewForm.dataset.relayCode,
        stability: Number(values.get('stability')),
        quality: Number(values.get('quality')),
        support: Number(values.get('support')),
        price: Number(values.get('price')),
        tags,
        summary: String(values.get('summary') || ''),
      };
      const response = await fetch(`${api}/v1/reviews`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const output = relayDetailPanel.querySelector<HTMLElement>('[data-review-state]');
      if (output)
        output.textContent = response.ok
          ? '点评已提交，审核通过后公开。'
          : '提交失败，请检查登录状态和 7 天限评规则。';
      if (response.ok) reviewForm.reset();
    });
  }
}
