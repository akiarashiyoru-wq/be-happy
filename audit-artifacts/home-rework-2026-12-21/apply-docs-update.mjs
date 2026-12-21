import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = 'E:/aws/be-happy/';
const read = (f) => readFileSync(ROOT + f, 'utf8');
const write = (f, s) => writeFileSync(ROOT + f, s, 'utf8');
const must = (cond, msg) => { if (!cond) throw new Error('ASSERT: ' + msg); };

// ---------- ACCEPTANCE.md ----------
{
  let s = read('ACCEPTANCE.md');
  const lines = s.split('\n');

  // 1) 顶部摘要
  let i = lines.findIndex((l) => l.startsWith('更新日期为 2026-12-21。返工后的前端已部署到生产'));
  must(i === 2, 'ACCEPTANCE line3 index ' + i);
  lines[i] = '更新日期为 2026-12-21。返工后的前端已部署到生产 `soofun.icu`，Cloudflare Pages 当前 Production/main 版本为 `3237febe`，版本专属地址为 [3237febe.be-happy-6ne.pages.dev](https://3237febe.be-happy-6ne.pages.dev/)。上线复验实测生产 `/v1/market`、`/v1/predictions` 返回 HTTP 200，`https://soofun.icu` 与 `https://www.soofun.icu` 均获精确 CORS 放行（www 放行是复验中发现并修复的缺陷，见「2026-12-21 上线复验（生产 soofun.icu）」）；当前 0 个在册中转站、0 个竞猜题，页面显示真实空状态。线上桌面 1440px 与移动 390px 逐路由检查 23 条页面（含 404）均无横向溢出、无 `pageerror`；首页刷新 5 次头条、统计、竞猜与大盘空状态签名一致，未出现“公开 API 暂时不可用”。生产 Worker 当前版本为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`，管理员为 `akiarashiyoru-wq`，新账号 300 初始积分保留。下注、撤销、结算、点评完整端到端流程仍因生产没有真实竞猜题与隔离测试数据而未验证，本记录不代表一期全部验收通过。';

  // 2) 预览环境表后的核对备注
  i = lines.findIndex((l) => l.startsWith('预览环境为独立 Pages、Worker 和 D1。'));
  must(i > 0, 'ACCEPTANCE preview note line');
  lines.splice(i + 1, 0, '', '> 注（2026-12-21 上线复验时核对）：上表为 2026-12-20 首次预览部署时的状态。其后预览已重建：固定地址改为 [articles-preview.be-happy-6ne.pages.dev](https://articles-preview.be-happy-6ne.pages.dev/)（当前版本 `b7daa102`，实测返回 200），预览 Worker 为 [soofun-api-preview.akiarashiyoru.workers.dev](https://soofun-api-preview.akiarashiyoru.workers.dev)（实测 `/health` 返回 `ok: true`、`environment: preview`），预览 D1 为 `soofun-api-preview`（ID `460f3655-c48c-4105-970f-bd270cd69d26`，已应用 `0001_initial` 与 `0002_content_metrics`）。旧的 `be-happy-preview.pages.dev` 与 `soofun-api-preview.lwmoonmoe.workers.dev` 属另一账号 `lwmoonmoe`，已弃用。详见 `PROGRESS.md`「2026-12-21 预览站部署（articles-preview）」。');

  const findPrefix = (prefix) => { const idx = lines.findIndex((l) => l.startsWith(prefix)); must(idx > 0, 'row not found: ' + prefix); return idx; };
  const setRow = (prefix, row) => { lines[findPrefix(prefix)] = row; };

  // 3) 验收状态表逐行更新
  setRow('| 预览 Pages 与 Worker |', '| 预览 Pages 与 Worker | 通过 | 首页和 Worker 健康检查在线返回 200（上线复验时再次核对：预览站返回 200、预览 Worker `/health` 返回 `environment: preview`） |');
  setRow('| SEO 基础元数据 |', '| SEO 基础元数据 | 通过 | 页面 layout 输出 title、description、canonical 与 JSON-LD，预览 sitemap 和 robots 可访问；生产 26 项 HTTP/SEO 核对与 `og:image` 缺项见「2026-12-21 上线复验（生产 soofun.icu）」 |');
  {
    const k = findPrefix('| GitHub OAuth 配置 |');
    must(lines[k].includes('`ec061010-96ce-4c76-a908-137d8442c3f9`'), 'oauth row worker id');
    lines[k] = lines[k].replace('Worker 版本 `ec061010-96ce-4c76-a908-137d8442c3f9`', '复验时 Worker 版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`（`/auth/github/start` 302 正常）');
  }
  setRow('| 首页 Lighthouse 移动端 |', '| 首页 Lighthouse 移动端（预览/本地） | 通过 | 2026-12-20 预览审计 Performance 100、Accessibility 96、Best Practices 100、SEO 100；2026-12-21 本地构建复核 94 / 96 / 96 / 100（CLS 0） |');
  setRow('| 首页 Lighthouse 桌面端 |', '| 首页 Lighthouse 桌面端（预览/本地） | 通过 | 2026-12-20 预览审计 Performance 100、Accessibility 96、Best Practices 100、SEO 100 |');
  const row390 = findPrefix('| 390px 移动布局 |');
  lines[row390] = '| 首页 Lighthouse 生产域（上线复验） | 受本机网络路径影响，分数波动 | 2026-12-21 从本机对 https://soofun.icu/ 连测 3 次：移动端 Performance 86 / 84 / 84，桌面端 72 / 100 / 71；Accessibility 96、Best Practices 96、SEO 100 稳定，CLS≈0。主因是本机到 Cloudflare 的 TTFB≈0.8 s（TLS 握手 0.57–0.62 s），页面仅 46 KiB、无渲染阻塞资源；本地基线见上两行 |\n| 390px 移动布局 | 通过 | 2026-12-21 上线复验：1440/390 各 23 条页面路由无横向溢出（scrollWidth ≤ innerWidth），移动底栏六项齐全；证据 `prod-final-checks.json` |\n| 上线复验（生产全量） | 通过（修复 1 项缺陷后） | 2026-12-21：26 项 HTTP/SEO、API/CORS/OAuth、23×2 浏览器路由、刷新 5 次一致性、交互均通过；发现并修复 `www.soofun.icu` CORS 未放行（Worker `9dbe3ff0-0b2c-4f02-b184-296180583f4b`）。详见「2026-12-21 上线复验（生产 soofun.icu）」 |';
  setRow('| 四种文章模板截图 |', '| 四种文章模板截图 | 部分完成 | 已有 3 篇活动帖上线（硅基流动 / 阿里云 / WorkBuddy）并截图验证；快报、教程、避坑模板仍无真实样本 |');

  s = lines.join('\n');
  write('ACCEPTANCE.md', s);
  console.log('ACCEPTANCE.md updated, lines', lines.length);
}