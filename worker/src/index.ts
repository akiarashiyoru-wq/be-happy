type SqlResult<T> = { results: T[]; success: boolean };
type Statement = {
  bind(...values: unknown[]): Statement;
  run(): Promise<{ success: boolean; meta: { changes: number } }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<SqlResult<T>>;
};
type Database = {
  prepare(query: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
};
type Env = {
  DB: Database;
  PUBLIC_ORIGIN: string;
  PUBLIC_ORIGINS?: string;
  ENVIRONMENT: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GITHUB_REDIRECT_URI?: string;
  ADMIN_GITHUB_LOGIN?: string;
};
type RelayRow = {
  code: string;
  name: string;
  source_url: string;
  invite_url: string | null;
  disclosure: string | null;
  owner_uses: number;
  listing_status: string;
  listed_at: string;
  retired_at: string | null;
  status: string | null;
  status_at: string | null;
  health: number | null;
  health_at: string | null;
  verification_at: string | null;
  latest_fact: string | null;
};
type SnapshotRow = { relay_code: string; observed_at: string; health: number | null };
type IndexPoint = { observed_at: string; value: number };
type MarketRow = {
  id: string;
  title: string;
  relay_code: string | null;
  closes_at: string;
  status: string;
  created_at: string;
  active_bets: number;
  pool_points: number;
};

const json = (data: unknown, status = 200, origin?: string) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      ...(origin
        ? {
            'access-control-allow-origin': origin,
            'access-control-allow-credentials': 'true',
            vary: 'Origin',
          }
        : {}),
    },
  });
const now = () => new Date().toISOString();
const randomToken = (length = 32) => {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
};
const hash = async (value: string) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');
const cookie = (request: Request, name: string) =>
  request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
const sessionCookie = (value: string, maxAge: number) =>
  `soofun_session=${value}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
const oauthCookie = (value: string, maxAge: number) =>
  `oauth_state=${value}; Path=/auth/github; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const parseJson = async (request: Request) => {
  const text = await request.text();
  if (text.length > 16_384) throw new Error('request_too_large');
  return JSON.parse(text) as Record<string, unknown>;
};
async function currentUser(request: Request, db: Database) {
  const token = cookie(request, 'soofun_session');
  if (!token) return null;
  return db
    .prepare(
      `SELECT u.id,u.display_name,u.avatar_url,u.role,u.status,p.balance FROM sessions s JOIN users u ON u.id=s.user_id JOIN point_accounts p ON p.user_id=u.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'`,
    )
    .bind(await hash(decodeURIComponent(token)), now())
    .first<{
      id: string;
      display_name: string;
      avatar_url: string | null;
      role: string;
      status: string;
      balance: number;
    }>();
}
const redirect = (location: string, setCookies: string[] = []) => {
  const headers = new Headers({ location });
  setCookies.forEach((value) => headers.append('set-cookie', value));
  return new Response(null, { status: 302, headers });
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const maxIso = (values: Array<string | null | undefined>) =>
  values.filter((value): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value)))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
const shanghaiDay = (value: string | number | Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const shanghaiStartOfToday = () => {
  const [year, month, day] = shanghaiDay(Date.now()).split('-').map(Number);
  return Date.UTC(year, month - 1, day) - 8 * 60 * 60 * 1000;
};

async function indexHistory(db: Database): Promise<IndexPoint[]> {
  const snapshots = await db
    .prepare(
      `SELECT s.relay_code,s.observed_at,s.health FROM index_snapshots s
       JOIN relays r ON r.code=s.relay_code
       WHERE r.listing_status='listed' AND s.health IS NOT NULL
       ORDER BY s.observed_at ASC,s.id ASC`,
    )
    .all<SnapshotRow>();
  const days = new Map<string, { observed_at: string; relays: Map<string, number> }>();
  for (const snapshot of snapshots.results) {
    if (snapshot.health === null) continue;
    const day = shanghaiDay(snapshot.observed_at);
    const point = days.get(day) ?? { observed_at: snapshot.observed_at, relays: new Map<string, number>() };
    point.relays.set(snapshot.relay_code, snapshot.health);
    if (Date.parse(snapshot.observed_at) >= Date.parse(point.observed_at)) point.observed_at = snapshot.observed_at;
    days.set(day, point);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, point]) => {
      const values = [...point.relays.values()];
      return {
        observed_at: point.observed_at,
        value: round2(values.reduce((sum, value) => sum + value, 0) / values.length),
      };
    });
}

async function listRelays(db: Database) {
  const [result, snapshots] = await Promise.all([
    db
      .prepare(
        `SELECT r.code,r.name,r.source_url,r.invite_url,r.disclosure,r.owner_uses,r.listing_status,
          r.listed_at,r.retired_at,
          (SELECT e.new_status FROM relay_events e WHERE e.relay_code=r.code ORDER BY e.observed_at DESC,e.id DESC LIMIT 1) AS status,
          (SELECT e.observed_at FROM relay_events e WHERE e.relay_code=r.code ORDER BY e.observed_at DESC,e.id DESC LIMIT 1) AS status_at,
          (SELECT e.fact FROM relay_events e WHERE e.relay_code=r.code ORDER BY e.observed_at DESC,e.id DESC LIMIT 1) AS latest_fact,
          (SELECT s.health FROM index_snapshots s WHERE s.relay_code=r.code ORDER BY s.observed_at DESC,s.id DESC LIMIT 1) AS health,
          (SELECT s.observed_at FROM index_snapshots s WHERE s.relay_code=r.code ORDER BY s.observed_at DESC,s.id DESC LIMIT 1) AS health_at,
          (SELECT v.observed_at FROM verifications v WHERE v.relay_code=r.code ORDER BY v.observed_at DESC,v.id DESC LIMIT 1) AS verification_at
        FROM relays r WHERE r.listing_status='listed' ORDER BY r.code`,
      )
      .all<RelayRow>(),
    db
      .prepare(
        `SELECT s.relay_code,s.observed_at,s.health FROM index_snapshots s
         JOIN relays r ON r.code=s.relay_code WHERE r.listing_status='listed'
         ORDER BY s.observed_at ASC,s.id ASC`,
      )
      .all<SnapshotRow>(),
  ]);
  const byRelay = new Map<string, SnapshotRow[]>();
  for (const snapshot of snapshots.results) {
    const list = byRelay.get(snapshot.relay_code) ?? [];
    list.push(snapshot);
    byRelay.set(snapshot.relay_code, list);
  }
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return result.results.map((row) => {
    const history = byRelay.get(row.code) ?? [];
    const priced = history.filter((item) => item.health !== null);
    const previous = [...priced].reverse().find((item) => Date.parse(item.observed_at) <= cutoff);
    const current = row.health ?? priced.at(-1)?.health ?? null;
    const change = current !== null && previous?.health !== null && previous?.health !== undefined
      ? round2(current - previous.health)
      : null;
    const listed = Date.parse(row.listed_at);
    const ended = row.retired_at ? Date.parse(row.retired_at) : Date.now();
    const { verification_at, latest_fact, ...publicFields } = row;
    return {
      ...publicFields,
      change_24h: change,
      trend: priced.slice(-7).map((item) => ({ observed_at: item.observed_at, health: item.health })),
      survival_days: Number.isFinite(listed) ? Math.max(0, Math.floor((ended - listed) / 86_400_000)) : null,
      last_verified_at: maxIso([row.status_at, row.health_at, verification_at]),
      status_fact: latest_fact,
    };
  });
}

async function publicMarket(db: Database) {
  const [relays, rules, activity, history, events, allRelays] = await Promise.all([
    listRelays(db),
    db
      .prepare(
        'SELECT version,effective_at,verification_weight,probe_weight,review_weight,formula FROM index_rule_versions ORDER BY version DESC LIMIT 1',
      )
      .first(),
    db
      .prepare(
        `SELECT e.relay_code,r.name,e.observed_at,e.new_status,e.fact FROM relay_events e
         JOIN relays r ON r.code=e.relay_code WHERE r.listing_status='listed'
         ORDER BY e.observed_at DESC,e.id DESC LIMIT 5`,
      )
      .all(),
    indexHistory(db),
    db
      .prepare(
        `SELECT e.relay_code,e.observed_at,e.new_status FROM relay_events e
         JOIN relays r ON r.code=e.relay_code WHERE r.listing_status='listed'
         ORDER BY e.observed_at ASC,e.id ASC`,
      )
      .all<{ relay_code: string; observed_at: string; new_status: string }>(),
    db
      .prepare("SELECT code,listed_at,retired_at FROM relays WHERE listing_status='listed'")
      .all<{ code: string; listed_at: string; retired_at: string | null }>(),
  ]);
  const priced = relays.filter((relay) => relay.health !== null && !relay.retired_at);
  const index = priced.length
    ? round2(priced.reduce((sum, relay) => sum + (relay.health ?? 0), 0) / priced.length)
    : null;
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const previousPoint = [...history].reverse().find((point) => Date.parse(point.observed_at) <= cutoff);
  const indexChange = index !== null && previousPoint ? round2(index - previousPoint.value) : null;
  const startToday = shanghaiStartOfToday();
  let yesterday: { listed: number; warnings: number; as_of: string } | null = null;
  if (allRelays.results.length > 0 || events.results.length > 0) {
    const statusAtCutoff = new Map<string, string>();
    for (const event of events.results) {
      if (Date.parse(event.observed_at) < startToday) statusAtCutoff.set(event.relay_code, event.new_status);
    }
    const listed = allRelays.results.filter((relay) => {
      const listedAt = Date.parse(relay.listed_at);
      const retiredAt = relay.retired_at ? Date.parse(relay.retired_at) : Infinity;
      return listedAt < startToday && retiredAt >= startToday;
    }).length;
    const warnings = allRelays.results.filter((relay) => {
      const status = statusAtCutoff.get(relay.code);
      return (status === 'watch' || status === 'alert') && !(relay.retired_at && Date.parse(relay.retired_at) < startToday);
    }).length;
    yesterday = { listed, warnings, as_of: new Date(startToday - 1).toISOString() };
  }
  const asOf = maxIso([
    ...relays.flatMap((relay) => [relay.health_at, relay.status_at, relay.last_verified_at]),
    ...activity.results.map((event) => (event as { observed_at?: string }).observed_at),
  ]);
  return {
    asOf,
    index,
    index_change_24h: indexChange,
    index_trend: history.slice(-7),
    listed: relays.filter((relay) => !relay.retired_at).length,
    warnings: relays.filter((relay) => relay.status === 'watch' || relay.status === 'alert').length,
    yesterday,
    rule: rules ?? null,
    activity: activity.results,
    disclaimer:
      '跑路币不上链、不是虚拟货币，不可交易、不可提现，只是站内健康指数。积分无现金价值，不能充值购买或兑换现金。',
    relays,
  };
}

async function contentStats(db: Database, requestedIds: string[]) {
  const ids = [...new Set(requestedIds.filter((id) => /^[a-z0-9][a-z0-9-]{0,119}$/i.test(id)))].slice(0, 60);
  if (ids.length === 0) return { items: [], totals: { views_today: 0, views_yesterday: 0 } };
  const marks = ids.map(() => '?').join(',');
  const today = shanghaiDay(Date.now());
  const yesterday = shanghaiDay(Date.now() - 86_400_000);
  const [metrics, pins, daily] = await Promise.all([
    db.prepare(`SELECT article_id,views,updated_at FROM article_metrics WHERE article_id IN (${marks})`).bind(...ids).all<{ article_id: string; views: number; updated_at: string }>(),
    db.prepare(`SELECT article_id,pinned_at FROM article_pins WHERE article_id IN (${marks})`).bind(...ids).all<{ article_id: string; pinned_at: string }>(),
    db.prepare(`SELECT view_date,COUNT(*) AS views FROM article_views WHERE article_id IN (${marks}) AND view_date IN (?,?) GROUP BY view_date`).bind(...ids, today, yesterday).all<{ view_date: string; views: number }>(),
  ]);
  const metricMap = new Map(metrics.results.map((row) => [row.article_id, row]));
  const pinMap = new Map(pins.results.map((row) => [row.article_id, row.pinned_at]));
  const dailyMap = new Map(daily.results.map((row) => [row.view_date, row.views]));
  return {
    items: ids.map((article_id) => ({
      article_id,
      views: metricMap.get(article_id)?.views ?? 0,
      updated_at: metricMap.get(article_id)?.updated_at ?? null,
      pinned: pinMap.has(article_id),
      pinned_at: pinMap.get(article_id) ?? null,
    })),
    totals: { views_today: dailyMap.get(today) ?? 0, views_yesterday: dailyMap.get(yesterday) ?? 0 },
  };
}

async function relayDetail(db: Database, code: string) {
  const relays = await listRelays(db);
  const relay = relays.find((item) => item.code === code.toUpperCase());
  if (!relay) return null;
  const [events, snapshots, probes, reviews] = await Promise.all([
    db
      .prepare(
        'SELECT observed_at,old_status,new_status,fact,evidence_url,source,credibility FROM relay_events WHERE relay_code=? ORDER BY observed_at DESC,id DESC LIMIT 100',
      )
      .bind(relay.code)
      .all(),
    db
      .prepare(
        'SELECT observed_at,verification_score,probe_score,review_score,health,rule_version FROM index_snapshots WHERE relay_code=? ORDER BY observed_at DESC,id DESC LIMIT 90',
      )
      .bind(relay.code)
      .all(),
    db
      .prepare(
        'SELECT observed_at,success,latency_ms,first_token_ms,method,credibility,details FROM probe_results WHERE relay_code=? ORDER BY observed_at DESC,id DESC LIMIT 48',
      )
      .bind(relay.code)
      .all(),
    db
      .prepare(
        `SELECT stability,quality,support,price,tags,summary,weight,created_at FROM reviews WHERE relay_code=? AND status='visible' ORDER BY created_at DESC LIMIT 100`,
      )
      .bind(relay.code)
      .all(),
  ]);
  return {
    relay,
    events: events.results,
    snapshots: snapshots.results,
    probes: probes.results,
    reviews: reviews.results,
  };
}

async function listMarkets(db: Database) {
  const rows = await db
    .prepare(
      `
    SELECT m.id,m.title,m.relay_code,m.closes_at,
      CASE WHEN m.status='open' AND m.closes_at<=? THEN 'locked' ELSE m.status END AS status,
      m.created_at,COUNT(b.id) AS active_bets,COALESCE(SUM(b.amount),0) AS pool_points
    FROM markets m LEFT JOIN bets b ON b.market_id=m.id AND b.status='active'
    WHERE m.status IN ('open','locked','settled','cancelled','refunded')
    GROUP BY m.id ORDER BY CASE m.status WHEN 'open' THEN 0 WHEN 'locked' THEN 1 ELSE 2 END,m.closes_at
  `,
    )
    .bind(now())
    .all<MarketRow>();
  return Promise.all(
    rows.results.map(async (market) => {
      const [options, votes] = await Promise.all([
        db
          .prepare(
            'SELECT option_id,label FROM market_options WHERE market_id=? ORDER BY option_id',
          )
          .bind(market.id)
          .all<{ option_id: string; label: string }>(),
        db
          .prepare(
            'SELECT choice,COUNT(*) AS count FROM poll_votes WHERE market_id=? GROUP BY choice',
          )
          .bind(market.id)
          .all<{ choice: string; count: number }>(),
      ]);
      const counts = new Map(votes.results.map((vote) => [vote.choice, vote.count]));
      const poll = options.results.map((option) => ({
        optionId: option.option_id,
        label: option.label,
        votes: counts.get(option.option_id) || 0,
      }));
      return {
        ...market,
        options: options.results,
        poll,
        totalVotes: poll.reduce((sum, item) => sum + item.votes, 0),
      };
    }),
  );
}
async function githubLogin(request: Request, env: Env) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.GITHUB_REDIRECT_URI)
    return json({ error: 'oauth_not_configured' }, 503);
  const url = new URL(request.url);
  if (url.pathname === '/auth/github/start') {
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = btoa(
      String.fromCharCode(
        ...new Uint8Array(
          await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)),
        ),
      ),
    )
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
    await env.DB.prepare(
      'INSERT INTO auth_challenges(state_hash,verifier,created_at,expires_at) VALUES(?,?,?,?)',
    )
      .bind(await hash(state), verifier, now(), new Date(Date.now() + 600000).toISOString())
      .run();
    const authorize = new URL('https://github.com/login/oauth/authorize');
    authorize.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
    authorize.searchParams.set('redirect_uri', env.GITHUB_REDIRECT_URI);
    authorize.searchParams.set('scope', 'read:user');
    authorize.searchParams.set('state', state);
    authorize.searchParams.set('code_challenge', challenge);
    authorize.searchParams.set('code_challenge_method', 'S256');
    return redirect(authorize.toString(), [oauthCookie(state, 600)]);
  }
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  const storedState = cookie(request, 'oauth_state');
  if (!state || !code || !storedState || state !== decodeURIComponent(storedState))
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=oauth_state`, [oauthCookie('', 0)]);
  const challenge = await env.DB.prepare(
    'SELECT verifier FROM auth_challenges WHERE state_hash=? AND expires_at>?',
  )
    .bind(await hash(state), now())
    .first<{ verifier: string }>();
  if (!challenge)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=oauth_expired`, [oauthCookie('', 0)]);
  await env.DB.prepare('DELETE FROM auth_challenges WHERE state_hash=?')
    .bind(await hash(state))
    .run();
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_REDIRECT_URI,
      code_verifier: challenge.verifier,
    }),
  });
  if (!tokenResponse.ok)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=oauth_exchange`, [oauthCookie('', 0)]);
  const token = (await tokenResponse.json()) as { access_token?: string; error?: string };
  if (!token.access_token)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=oauth_exchange`, [oauthCookie('', 0)]);
  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      authorization: `Bearer ${token.access_token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'soofun-icu',
    },
  });
  if (!userResponse.ok)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=profile_fetch`, [oauthCookie('', 0)]);
  const profile = (await userResponse.json()) as {
    id?: number;
    login?: string;
    name?: string | null;
    avatar_url?: string;
  };
  if (!profile.id || !profile.login)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=profile_invalid`, [oauthCookie('', 0)]);
  const userId = crypto.randomUUID();
  const displayName = profile.name?.trim() || profile.login;
  const isAdmin = profile.login.toLowerCase() === env.ADMIN_GITHUB_LOGIN?.toLowerCase();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT OR IGNORE INTO users(id,display_name,avatar_url,role,status,created_at) VALUES(?,?,?,?,?,?)',
    ).bind(
      userId,
      displayName,
      profile.avatar_url || null,
      isAdmin ? 'admin' : 'user',
      'active',
      now(),
    ),
    env.DB.prepare(
      "INSERT OR IGNORE INTO auth_identities(provider,subject,user_id) VALUES('github',?,?)",
    ).bind(String(profile.id), userId),
  ]);
  const identity = await env.DB.prepare(
    "SELECT user_id FROM auth_identities WHERE provider='github' AND subject=?",
  )
    .bind(String(profile.id))
    .first<{ user_id: string }>();
  if (!identity)
    return redirect(`${env.PUBLIC_ORIGIN}/login/?error=identity_store`, [oauthCookie('', 0)]);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET display_name=?,avatar_url=?,role=? WHERE id=?').bind(
      displayName,
      profile.avatar_url || null,
      isAdmin ? 'admin' : 'user',
      identity.user_id,
    ),
    env.DB.prepare(
      'INSERT OR IGNORE INTO point_accounts(user_id,balance,updated_at) VALUES(?,300,?)',
    ).bind(identity.user_id, now()),
    env.DB.prepare(
      "INSERT OR IGNORE INTO point_ledger(id,user_id,amount,kind,object_id,idempotency_key,details,created_at) VALUES(?, ?,300,'signup',NULL,?,'新用户初始积分',?)",
    ).bind(`signup:${identity.user_id}`, identity.user_id, `signup:${identity.user_id}`, now()),
  ]);
  const session = randomToken(32);
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
  await env.DB.prepare(
    'INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)',
  )
    .bind(await hash(session), identity.user_id, now(), expiresAt)
    .run();
  return redirect(`${env.PUBLIC_ORIGIN}/account/`, [sessionCookie(session, 30 * 86400)]);
}

async function accountSummary(request: Request, db: Database) {
  const user = await currentUser(request, db);
  if (!user) return null;
  const [ledger, bets, favorites, polls] = await Promise.all([
    db
      .prepare(
        'SELECT amount,kind,object_id,details,created_at FROM point_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT 100',
      )
      .bind(user.id)
      .all(),
    db
      .prepare(
        'SELECT b.id,b.market_id,m.title,b.option_id,b.amount,b.status,b.created_at,b.updated_at FROM bets b JOIN markets m ON m.id=b.market_id WHERE b.user_id=? ORDER BY b.created_at DESC LIMIT 100',
      )
      .bind(user.id)
      .all(),
    db
      .prepare(
        'SELECT article_id,created_at FROM favorites WHERE user_id=? ORDER BY created_at DESC LIMIT 200',
      )
      .bind(user.id)
      .all(),
    db
      .prepare(
        'SELECT market_id,choice,created_at FROM poll_votes WHERE user_id=? ORDER BY created_at DESC LIMIT 100',
      )
      .bind(user.id)
      .all(),
  ]);
  return {
    id: user.id,
    name: user.display_name,
    avatar: user.avatar_url,
    role: user.role,
    balance: user.balance,
    ledger: ledger.results,
    bets: bets.results,
    favorites: favorites.results,
    polls: polls.results,
  };
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const requestOrigin = request.headers.get('origin');
    const allowedOrigins = new Set(
      [env.PUBLIC_ORIGIN, ...(env.PUBLIC_ORIGINS ?? '').split(',')]
        .map((value) => value.trim())
        .filter(Boolean),
    );
    const allowedOrigin = requestOrigin && allowedOrigins.has(requestOrigin) ? requestOrigin : undefined;
    if (request.method === 'OPTIONS') {
      if (!allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': allowedOrigin,
          'access-control-allow-credentials': 'true',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '600',
          vary: 'Origin',
        },
      });
    }
    if (url.pathname === '/auth/github/start' || url.pathname === '/auth/github/callback') {
      if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
      try {
        return await githubLogin(request, env);
      } catch (error) {
        console.error('github_oauth_failed', {
          reason: error instanceof Error ? error.name : 'unknown',
        });
        return redirect(`${env.PUBLIC_ORIGIN}/login/?error=oauth_unavailable`);
      }
    }
    if (request.method !== 'GET' && request.method !== 'POST')
      return json({ error: 'method_not_allowed' }, 405, allowedOrigin);
    if (request.method === 'POST' && (!requestOrigin || !allowedOrigins.has(requestOrigin)))
      return json({ error: 'origin_rejected' }, 403, allowedOrigin);
    try {
      if (url.pathname === '/health' && request.method === 'GET') {
        await env.DB.prepare('SELECT 1').first();
        return json(
          { ok: true, environment: env.ENVIRONMENT, checkedAt: now() },
          200,
          allowedOrigin,
        );
      }
      if (url.pathname === '/v1/market' && request.method === 'GET')
        return json(await publicMarket(env.DB), 200, allowedOrigin);
      if (url.pathname === '/v1/content-stats' && request.method === 'GET') {
        const ids = (url.searchParams.get('ids') ?? '').split(',').map((id) => id.trim()).filter(Boolean);
        return json(await contentStats(env.DB, ids), 200, allowedOrigin);
      }
      if (url.pathname.startsWith('/v1/articles/') && url.pathname.endsWith('/view') && request.method === 'POST') {
        const id = decodeURIComponent(url.pathname.slice('/v1/articles/'.length, -'/view'.length));
        if (!/^[a-z0-9][a-z0-9-]{0,119}$/i.test(id))
          return json({ error: 'invalid_article_id' }, 400, allowedOrigin);
        const timestamp = now();
        const viewDate = shanghaiDay(timestamp);
        const forwarded = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'anonymous';
        const userAgent = request.headers.get('user-agent') ?? 'unknown';
        const visitorHash = await hash(`${viewDate}|${id}|${forwarded}|${userAgent}`);
        const inserted = await env.DB.prepare(
          'INSERT OR IGNORE INTO article_views(article_id,view_date,visitor_hash,created_at) VALUES(?,?,?,?)',
        ).bind(id, viewDate, visitorHash, timestamp).run();
        const metric = await env.DB.prepare('SELECT views FROM article_metrics WHERE article_id=?').bind(id).first<{ views: number }>();
        return json({ ok: true, articleId: id, views: metric?.views ?? 0, counted: inserted.meta.changes > 0 }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/relays' && request.method === 'GET')
        return json({ items: await listRelays(env.DB) }, 200, allowedOrigin);
      if (url.pathname.startsWith('/v1/relays/') && request.method === 'GET') {
        const code = decodeURIComponent(url.pathname.slice('/v1/relays/'.length));
        if (!/^[A-Za-z0-9_-]{2,20}$/.test(code))
          return json({ error: 'invalid_relay_code' }, 400, allowedOrigin);
        const detail = await relayDetail(env.DB, code);
        return detail
          ? json(detail, 200, allowedOrigin)
          : json({ error: 'relay_not_found' }, 404, allowedOrigin);
      }
      if (url.pathname === '/v1/predictions' && request.method === 'GET')
        return json(
          {
            items: await listMarkets(env.DB),
            disclaimer: '竞猜积分无现金价值，不能充值购买或兑换现金。',
          },
          200,
          allowedOrigin,
        );
      if (url.pathname === '/v1/polls' && request.method === 'POST') {
        const user = await currentUser(request, env.DB);
        if (!user) return json({ error: 'authentication_required' }, 401, allowedOrigin);
        const body = await parseJson(request);
        const marketId = typeof body.marketId === 'string' ? body.marketId : '';
        const choice = typeof body.choice === 'string' ? body.choice : '';
        if (!marketId || !choice) return json({ error: 'invalid_vote' }, 400, allowedOrigin);
        try {
          await env.DB.prepare(
            'INSERT INTO poll_votes(market_id,user_id,choice,created_at) VALUES(?,?,?,?)',
          )
            .bind(marketId, user.id, choice, now())
            .run();
        } catch (error) {
          const reason = error instanceof Error ? error.message : '';
          return json(
            {
              error: reason.includes('poll_closed')
                ? 'poll_closed'
                : reason.includes('invalid_poll_choice')
                  ? 'invalid_choice'
                  : 'already_voted',
            },
            409,
            allowedOrigin,
          );
        }
        return json({ ok: true }, 201, allowedOrigin);
      }
      if (url.pathname === '/v1/leaderboard' && request.method === 'GET') {
        const type = url.searchParams.get('type') === 'winrate' ? 'winrate' : 'points';
        const query =
          type === 'points'
            ? `SELECT u.display_name,u.avatar_url,p.balance AS score,0 AS wins,0 AS settled FROM point_accounts p JOIN users u ON u.id=p.user_id WHERE u.status='active' ORDER BY p.balance DESC,p.updated_at ASC LIMIT 100`
            : `SELECT u.display_name,u.avatar_url,SUM(CASE WHEN b.status='won' THEN 1 ELSE 0 END)*1.0/COUNT(*) AS score,SUM(CASE WHEN b.status='won' THEN 1 ELSE 0 END) AS wins,COUNT(*) AS settled FROM bets b JOIN users u ON u.id=b.user_id WHERE b.status IN ('won','lost') AND u.status='active' GROUP BY u.id HAVING COUNT(*)>0 ORDER BY score DESC,settled DESC LIMIT 100`;
        const result = await env.DB.prepare(query).all();
        return json({ type, items: result.results }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/me' && request.method === 'GET') {
        const account = await accountSummary(request, env.DB);
        return account
          ? json(account, 200, allowedOrigin)
          : json({ error: 'authentication_required' }, 401, allowedOrigin);
      }
      if (url.pathname === '/v1/auth/logout' && request.method === 'POST') {
        const token = cookie(request, 'soofun_session');
        if (token)
          await env.DB.prepare(
            'UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',
          )
            .bind(now(), await hash(decodeURIComponent(token)))
            .run();
        return json({ ok: true }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/favorites' && request.method === 'POST') {
        const user = await currentUser(request, env.DB);
        if (!user) return json({ error: 'authentication_required' }, 401, allowedOrigin);
        const body = await parseJson(request);
        const articleId = typeof body.articleId === 'string' ? body.articleId : '';
        if (
          !/^[A-Za-z0-9_/-]{1,180}$/.test(articleId) ||
          !['add', 'remove'].includes(String(body.action))
        )
          return json({ error: 'invalid_favorite' }, 400, allowedOrigin);
        if (body.action === 'add')
          await env.DB.prepare(
            'INSERT OR IGNORE INTO favorites(user_id,article_id,created_at) VALUES(?,?,?)',
          )
            .bind(user.id, articleId, now())
            .run();
        else
          await env.DB.prepare('DELETE FROM favorites WHERE user_id=? AND article_id=?')
            .bind(user.id, articleId)
            .run();
        return json({ ok: true }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/bets' && request.method === 'POST') {
        const user = await currentUser(request, env.DB);
        if (!user) return json({ error: 'authentication_required' }, 401, allowedOrigin);
        const body = await parseJson(request);
        const betId =
          typeof body.id === 'string' && /^[A-Za-z0-9_-]{12,80}$/.test(body.id)
            ? body.id
            : crypto.randomUUID();
        if (body.action === 'place') {
          const marketId = typeof body.marketId === 'string' ? body.marketId : '';
          const optionId = typeof body.optionId === 'string' ? body.optionId : '';
          const amount = Number(body.amount);
          if (!marketId || !optionId || ![10, 50, 100].includes(amount))
            return json({ error: 'invalid_bet' }, 400, allowedOrigin);
          try {
            await env.DB.prepare(
              "INSERT INTO bets(id,market_id,user_id,option_id,amount,status,created_at,updated_at) VALUES(?,?,?,?,?,'active',?,?)",
            )
              .bind(betId, marketId, user.id, optionId, amount, now(), now())
              .run();
          } catch (error) {
            const reason = error instanceof Error ? error.message : '';
            return json(
              {
                error: reason.includes('insufficient_points')
                  ? 'insufficient_points'
                  : reason.includes('market_closed')
                    ? 'market_closed'
                    : reason.includes('invalid_market_option')
                      ? 'invalid_option'
                      : 'bet_conflict',
              },
              409,
              allowedOrigin,
            );
          }
          const account = await env.DB.prepare('SELECT balance FROM point_accounts WHERE user_id=?')
            .bind(user.id)
            .first<{ balance: number }>();
          return json({ ok: true, betId, balance: account?.balance ?? null }, 201, allowedOrigin);
        }
        if (body.action === 'withdraw' && typeof body.betId === 'string') {
          try {
            const changed = await env.DB.prepare(
              "UPDATE bets SET status='withdrawn',updated_at=? WHERE id=? AND user_id=? AND status='active'",
            )
              .bind(now(), body.betId, user.id)
              .run();
            if (!changed.meta.changes)
              return json({ error: 'bet_not_withdrawable' }, 409, allowedOrigin);
            const account = await env.DB.prepare(
              'SELECT balance FROM point_accounts WHERE user_id=?',
            )
              .bind(user.id)
              .first<{ balance: number }>();
            return json({ ok: true, balance: account?.balance ?? null }, 200, allowedOrigin);
          } catch {
            return json({ error: 'market_closed' }, 409, allowedOrigin);
          }
        }
        return json({ error: 'invalid_action' }, 400, allowedOrigin);
      }
      if (url.pathname === '/v1/reviews' && request.method === 'POST') {
        const user = await currentUser(request, env.DB);
        if (!user) return json({ error: 'authentication_required' }, 401, allowedOrigin);
        const body = await parseJson(request);
        const code = typeof body.relayCode === 'string' ? body.relayCode.toUpperCase() : '';
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const ratings = [body.stability, body.quality, body.support, body.price].map(Number);
        const tags = Array.isArray(body.tags)
          ? body.tags
              .filter((tag): tag is string => typeof tag === 'string' && tag.length <= 32)
              .slice(0, 12)
          : [];
        if (
          !/^[A-Z0-9_-]{2,20}$/.test(code) ||
          summary.length < 1 ||
          summary.length > 240 ||
          ratings.some((score) => !Number.isInteger(score) || score < 1 || score > 5)
        )
          return json({ error: 'invalid_review' }, 400, allowedOrigin);
        const age = await env.DB.prepare('SELECT created_at FROM users WHERE id=?')
          .bind(user.id)
          .first<{ created_at: string }>();
        const weight = age && Date.now() - Date.parse(age.created_at) < 30 * 86400000 ? 0.25 : 1;
        try {
          const id = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO reviews(id,user_id,relay_code,stability,quality,support,price,tags,summary,weight,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?)",
          )
            .bind(id, user.id, code, ...ratings, JSON.stringify(tags), summary, weight, now())
            .run();
          return json({ ok: true, id, status: 'pending' }, 201, allowedOrigin);
        } catch (error) {
          const reason = error instanceof Error ? error.message : '';
          return json(
            {
              error: reason.includes('review_rate_limit')
                ? 'review_rate_limited'
                : 'review_not_accepted',
            },
            409,
            allowedOrigin,
          );
        }
      }
      if (url.pathname === '/v1/admin/probes' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const code = typeof body.code === 'string' ? body.code.toUpperCase() : '';
        const success = body.success === true;
        const latency =
          body.latencyMs === null || body.latencyMs === undefined ? null : Number(body.latencyMs);
        const firstToken =
          body.firstTokenMs === null || body.firstTokenMs === undefined
            ? null
            : Number(body.firstTokenMs);
        const credibility = String(body.credibility);
        const details = typeof body.details === 'string' ? body.details.trim() : '';
        if (
          !/^[A-Z0-9_-]{2,20}$/.test(code) ||
          (latency !== null && (!Number.isInteger(latency) || latency < 0)) ||
          (firstToken !== null && (!Number.isInteger(firstToken) || firstToken < 0)) ||
          !['verified', 'blocked', 'limited', 'uncertain'].includes(credibility) ||
          details.length < 4 ||
          details.length > 1000
        )
          return json({ error: 'invalid_probe' }, 400, allowedOrigin);
        const timestamp = now();
        const relay = await env.DB.prepare("SELECT code FROM relays WHERE code=? AND listing_status='listed'")
          .bind(code)
          .first();
        if (!relay) return json({ error: 'relay_not_found' }, 404, allowedOrigin);
        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO probe_results(relay_code,observed_at,success,latency_ms,first_token_ms,method,credibility,details,created_by) VALUES(?,?,?,?,?,'manual',?,?,?)",
          ).bind(
            code,
            timestamp,
            success ? 1 : 0,
            latency,
            firstToken,
            credibility,
            details,
            admin.id,
          ),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'probe_manual',
            'relay',
            code,
            JSON.stringify({ success, latency, firstToken, credibility, details }),
            details,
            timestamp,
          ),
        ]);
        return json({ ok: true, code, observedAt: timestamp }, 201, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/markets' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const closesAtInput = typeof body.closesAt === 'string' ? body.closesAt : '';
        const closesAt = Number.isFinite(Date.parse(closesAtInput))
          ? new Date(closesAtInput).toISOString()
          : '';
        const evidence = typeof body.evidenceUrl === 'string' ? body.evidenceUrl : '';
        const options = Array.isArray(body.options) ? (body.options as unknown[]) : [];
        if (
          title.length < 8 ||
          title.length > 240 ||
          !Number.isFinite(Date.parse(closesAt)) ||
          Date.parse(closesAt) <= Date.now() ||
          !/^https?:\/\//i.test(evidence) ||
          options.length < 2 ||
          options.length > 8
        )
          return json({ error: 'invalid_market' }, 400, allowedOrigin);
        const normalized = options.map((option) =>
          typeof option === 'object' && option !== null ? (option as Record<string, unknown>) : {},
        );
        if (
          normalized.some(
            (option) =>
              typeof option.id !== 'string' ||
              !/^[a-z0-9_-]{1,24}$/.test(option.id) ||
              typeof option.label !== 'string' ||
              option.label.trim().length < 1 ||
              option.label.trim().length > 80,
          ) ||
          new Set(normalized.map((option) => option.id)).size !== normalized.length
        )
          return json({ error: 'invalid_market_options' }, 400, allowedOrigin);
        const relayCode = typeof body.relayCode === 'string' ? body.relayCode.toUpperCase() : null;
        if (
          relayCode &&
          !(await env.DB.prepare("SELECT code FROM relays WHERE code=? AND listing_status='listed'")
            .bind(relayCode)
            .first())
        )
          return json({ error: 'relay_not_found' }, 404, allowedOrigin);
        const id = crypto.randomUUID();
        const created = now();
        const statements = [
          env.DB.prepare(
            "INSERT INTO markets(id,title,relay_code,closes_at,status,evidence_url,created_by,created_at) VALUES(?,?,?,?,'open',?,?,?)",
          ).bind(id, title, relayCode, closesAt, evidence, admin.id, created),
          ...normalized.map((option) =>
            env.DB.prepare(
              'INSERT INTO market_options(market_id,option_id,label) VALUES(?,?,?)',
            ).bind(id, option.id, option.label),
          ),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'market_create',
            'market',
            id,
            JSON.stringify({ title, closesAt, evidence, options: normalized }),
            title,
            created,
          ),
        ];
        await env.DB.batch(statements);
        return json({ ok: true, id }, 201, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/settle' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const marketId = typeof body.marketId === 'string' ? body.marketId : '';
        const winningOption = typeof body.winningOption === 'string' ? body.winningOption : '';
        const evidence = typeof body.evidenceUrl === 'string' ? body.evidenceUrl : '';
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        if (
          !marketId ||
          !winningOption ||
          reason.length < 4 ||
          reason.length > 1000 ||
          !/^https?:\/\//i.test(evidence)
        )
          return json({ error: 'invalid_settlement' }, 400, allowedOrigin);
        const market = await env.DB.prepare('SELECT status,closes_at FROM markets WHERE id=?')
          .bind(marketId)
          .first<{ status: string; closes_at: string }>();
        const option = await env.DB.prepare(
          'SELECT option_id FROM market_options WHERE market_id=? AND option_id=?',
        )
          .bind(marketId, winningOption)
          .first();
        if (!market || !option)
          return json({ error: 'market_or_option_not_found' }, 404, allowedOrigin);
        if (market.status !== 'open' || Date.parse(market.closes_at) > Date.now())
          return json({ error: 'market_not_due' }, 409, allowedOrigin);
        const timestamp = now();
        const resultSql = `WITH active AS (
          SELECT b.*,SUM(b.amount) OVER(PARTITION BY b.market_id) AS pool,
            SUM(CASE WHEN b.option_id=? THEN b.amount ELSE 0 END) OVER(PARTITION BY b.market_id) AS winning_pool
          FROM bets b WHERE b.market_id=? AND b.status='active'
        ), scored AS (
          SELECT active.*,CASE WHEN winning_pool>0 AND option_id=? THEN CAST(amount*pool/winning_pool AS INTEGER) ELSE 0 END AS base_payout,
            ROW_NUMBER() OVER(PARTITION BY market_id ORDER BY CASE WHEN option_id=? THEN 0 ELSE 1 END,created_at,id) AS winner_rank
          FROM active
        ), totals AS (
          SELECT scored.*,SUM(base_payout) OVER(PARTITION BY market_id) AS paid FROM scored
        )
        INSERT INTO settlement_results(market_id,user_id,bet_id,amount,reason,created_at)
        SELECT market_id,user_id,id,
          CASE WHEN winning_pool=0 THEN amount WHEN option_id=? THEN base_payout+CASE WHEN winner_rank<=pool-paid THEN 1 ELSE 0 END ELSE 0 END,
          CASE WHEN winning_pool=0 THEN 'refunded' WHEN option_id=? THEN 'won' ELSE 'lost' END,?
        FROM totals`;
        await env.DB.batch([
          env.DB.prepare(resultSql).bind(
            winningOption,
            marketId,
            winningOption,
            winningOption,
            winningOption,
            winningOption,
            timestamp,
          ),
          env.DB.prepare(
            "UPDATE markets SET status='settled',settled_at=?,settled_option_id=? WHERE id=? AND status='open' AND closes_at<=?",
          ).bind(timestamp, winningOption, marketId, timestamp),
          env.DB.prepare(
            "UPDATE bets SET status=CASE WHEN EXISTS(SELECT 1 FROM settlement_results s WHERE s.bet_id=bets.id AND s.reason='won') THEN 'won' WHEN EXISTS(SELECT 1 FROM settlement_results s WHERE s.bet_id=bets.id AND s.reason='refunded') THEN 'refunded' ELSE 'lost' END,updated_at=? WHERE market_id=? AND status='active' AND EXISTS(SELECT 1 FROM settlement_results s WHERE s.bet_id=bets.id)",
          ).bind(timestamp, marketId),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'market_settle',
            'market',
            marketId,
            JSON.stringify({ winningOption, evidence }),
            reason,
            timestamp,
          ),
        ]);
        const result = await env.DB.prepare('SELECT status,settled_at FROM markets WHERE id=?')
          .bind(marketId)
          .first<{ status: string; settled_at: string | null }>();
        if (result?.status !== 'settled')
          return json({ error: 'market_not_settled' }, 409, allowedOrigin);
        return json(
          { ok: true, marketId, status: result.status, settledAt: result.settled_at },
          200,
          allowedOrigin,
        );
      }
      if (url.pathname === '/v1/admin/cancel' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const marketId = typeof body.marketId === 'string' ? body.marketId : '';
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        const evidence = typeof body.evidenceUrl === 'string' ? body.evidenceUrl : '';
        if (!marketId || reason.length < 4 || !/^https?:\/\//i.test(evidence))
          return json({ error: 'invalid_cancellation' }, 400, allowedOrigin);
        const market = await env.DB.prepare('SELECT status FROM markets WHERE id=?')
          .bind(marketId)
          .first<{ status: string }>();
        if (!market || !['open', 'locked'].includes(market.status))
          return json({ error: 'market_not_cancellable' }, 409, allowedOrigin);
        const timestamp = now();
        await env.DB.batch([
          env.DB.prepare(
            "INSERT OR IGNORE INTO settlement_results(market_id,user_id,bet_id,amount,reason,created_at) SELECT market_id,user_id,id,amount,'refunded',? FROM bets WHERE market_id=? AND status='active'",
          ).bind(timestamp, marketId),
          env.DB.prepare(
            "UPDATE markets SET status='refunded',settled_at=? WHERE id=? AND status IN ('open','locked')",
          ).bind(timestamp, marketId),
          env.DB.prepare(
            "UPDATE bets SET status='refunded',updated_at=? WHERE market_id=? AND status='active'",
          ).bind(timestamp, marketId),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'market_refund',
            'market',
            marketId,
            JSON.stringify({ evidence }),
            reason,
            timestamp,
          ),
        ]);
        return json({ ok: true, marketId, status: 'refunded' }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/reviews' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const reviewId = typeof body.reviewId === 'string' ? body.reviewId : '';
        const action = body.action;
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        const weight = Number(body.weight);
        if (
          !reviewId ||
          !['visible', 'hidden'].includes(String(action)) ||
          reason.length < 4 ||
          ![0, 0.25, 1].includes(weight)
        )
          return json({ error: 'invalid_moderation' }, 400, allowedOrigin);
        const before = await env.DB.prepare('SELECT status,weight FROM reviews WHERE id=?')
          .bind(reviewId)
          .first<{ status: string; weight: number }>();
        if (!before) return json({ error: 'review_not_found' }, 404, allowedOrigin);
        const timestamp = now();
        await env.DB.batch([
          env.DB.prepare('UPDATE reviews SET status=?,weight=? WHERE id=?').bind(
            action,
            weight,
            reviewId,
          ),
          env.DB.prepare(
            'INSERT INTO review_moderation_events(review_id,admin_id,action,reason,created_at) VALUES(?,?,?,?,?)',
          ).bind(reviewId, admin.id, action, reason, timestamp),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,before_json,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'review_moderation',
            'review',
            reviewId,
            JSON.stringify(before),
            JSON.stringify({ status: action, weight }),
            reason,
            timestamp,
          ),
        ]);
        return json({ ok: true, status: action, weight }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/relays' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const sourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl : '';
        const inviteUrl = typeof body.inviteUrl === 'string' ? body.inviteUrl.trim() : '';
        const disclosure = typeof body.disclosure === 'string' ? body.disclosure.trim() : '';
        const ownerUses = body.ownerUses === true;
        if (
          !/^[A-Z0-9_-]{2,20}$/.test(code) ||
          name.length < 2 ||
          name.length > 100 ||
          !/^https?:\/\//i.test(sourceUrl) ||
          (inviteUrl && (!/^https?:\/\//i.test(inviteUrl) || disclosure.length < 4))
        )
          return json({ error: 'invalid_relay' }, 400, allowedOrigin);
        const timestamp = now();
        try {
          await env.DB.batch([
            env.DB.prepare(
              'INSERT INTO relays(code,name,source_url,invite_url,disclosure,owner_uses,listing_status,listed_at) VALUES(?,?,?,?,?,?,\'listed\',?)',
            ).bind(code, name, sourceUrl, inviteUrl || null, disclosure || null, ownerUses ? 1 : 0, timestamp),
            env.DB.prepare(
              'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
            ).bind(
              admin.id,
              'relay_create',
              'relay',
              code,
              JSON.stringify({
                name,
                sourceUrl,
                inviteUrl: inviteUrl || null,
                disclosure: disclosure || null,
                ownerUses,
                listingStatus: 'listed',
              }),
              '登记公开目录中转站',
              timestamp,
            ),
          ]);
        } catch {
          return json({ error: 'relay_code_conflict' }, 409, allowedOrigin);
        }
        return json({ ok: true, code, status: 'unverified' }, 201, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/articles/pin' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const articleId = typeof body.articleId === 'string' ? body.articleId.trim() : '';
        const action = body.action === 'unpin' ? 'unpin' : body.action === 'pin' ? 'pin' : '';
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        if (!/^[a-z0-9][a-z0-9-]{0,119}$/i.test(articleId) || !action || reason.length < 4 || reason.length > 500)
          return json({ error: 'invalid_pin' }, 400, allowedOrigin);
        const timestamp = now();
        if (action === 'pin') {
          await env.DB.batch([
            env.DB.prepare(
              `INSERT INTO article_pins(article_id,pinned_at,pinned_by,created_at) VALUES(?,?,?,?)
               ON CONFLICT(article_id) DO UPDATE SET pinned_at=excluded.pinned_at,pinned_by=excluded.pinned_by,created_at=excluded.created_at`,
            ).bind(articleId, timestamp, admin.id, timestamp),
            env.DB.prepare(
              'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
            ).bind(admin.id, 'article_pin', 'article', articleId, JSON.stringify({ pinned: true }), reason, timestamp),
          ]);
        } else {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM article_pins WHERE article_id=?').bind(articleId),
            env.DB.prepare(
              'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?)',
            ).bind(admin.id, 'article_unpin', 'article', articleId, JSON.stringify({ pinned: false }), reason, timestamp),
          ]);
        }
        return json({ ok: true, articleId, pinned: action === 'pin', pinnedAt: action === 'pin' ? timestamp : null }, 200, allowedOrigin);
      }
      if (url.pathname === '/v1/admin/relay-event' && request.method === 'POST') {
        const admin = await currentUser(request, env.DB);
        if (!admin || admin.role !== 'admin')
          return json({ error: 'admin_required' }, 403, allowedOrigin);
        const body = await parseJson(request);
        const code = typeof body.code === 'string' ? body.code.toUpperCase() : '';
        const status = String(body.status);
        const fact = typeof body.fact === 'string' ? body.fact.trim() : '';
        const evidence = typeof body.evidenceUrl === 'string' ? body.evidenceUrl : '';
        if (
          !/^[A-Z0-9_-]{2,20}$/.test(code) ||
          !['normal', 'watch', 'alert', 'retired'].includes(status) ||
          fact.length < 4 ||
          fact.length > 1000 ||
          !/^https?:\/\//i.test(evidence)
        )
          return json({ error: 'invalid_status_record' }, 400, allowedOrigin);
        const relay = await env.DB.prepare(
          "SELECT code,retired_at FROM relays WHERE code=? AND listing_status='listed'",
        )
          .bind(code)
          .first<{ code: string; retired_at: string | null }>();
        if (!relay) return json({ error: 'relay_not_found' }, 404, allowedOrigin);
        const prior = await env.DB.prepare(
          'SELECT new_status FROM relay_events WHERE relay_code=? ORDER BY observed_at DESC,id DESC LIMIT 1',
        )
          .bind(code)
          .first<{ new_status: string }>();
        const observed = now();
        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO relay_events(relay_code,observed_at,old_status,new_status,fact,evidence_url,source,credibility,created_by) VALUES(?,?,?,?,?,? ,'owner','verified',?)",
          ).bind(code, observed, prior?.new_status ?? null, status, fact, evidence, admin.id),
          env.DB.prepare('UPDATE relays SET retired_at=? WHERE code=?').bind(
            status === 'retired' ? observed : null,
            code,
          ),
          env.DB.prepare(
            'INSERT INTO admin_audit_log(admin_id,action,object_type,object_id,before_json,after_json,reason,created_at) VALUES(?,?,?,?,?,?,?,?)',
          ).bind(
            admin.id,
            'relay_status',
            'relay',
            code,
            JSON.stringify({ status: prior?.new_status ?? 'unverified' }),
            JSON.stringify({ status, fact, evidence }),
            fact,
            observed,
          ),
        ]);
        return json({ ok: true, code, status, observedAt: observed }, 201, allowedOrigin);
      }
      return json({ error: 'not_found' }, 404, allowedOrigin);
    } catch (error) {
      console.error('public_api_failed', {
        path: url.pathname,
        reason: error instanceof Error ? error.name : 'unknown',
      });
      return json({ error: 'service_unavailable' }, 503, allowedOrigin);
    }
  },
};
