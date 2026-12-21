# 老登开心点部署与验收记录

更新日期为 2026-12-21。返工后的前端已部署到生产 `soofun.icu`，Cloudflare Pages 当前 Production/main 版本为 `3237febe`，版本专属地址为 [3237febe.be-happy-6ne.pages.dev](https://3237febe.be-happy-6ne.pages.dev/)。上线复验实测生产 `/v1/market`、`/v1/predictions` 返回 HTTP 200，`https://soofun.icu` 与 `https://www.soofun.icu` 均获精确 CORS 放行（www 放行是复验中发现并修复的缺陷，见「2026-12-21 上线复验（生产 soofun.icu）」）；当前 0 个在册中转站、0 个竞猜题，页面显示真实空状态。线上桌面 1440px 与移动 390px 逐路由检查 23 条页面（含 404）均无横向溢出、无 `pageerror`；首页刷新 5 次头条、统计、竞猜与大盘空状态签名一致，未出现“公开 API 暂时不可用”。生产 Worker 当前版本为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`，管理员为 `akiarashiyoru-wq`，新账号 300 初始积分保留。下注、撤销、结算、点评完整端到端流程仍因生产没有真实竞猜题与隔离测试数据而未验证，本记录不代表一期全部验收通过。

## 预览环境

| 项目 | 当前值与实测 |
| --- | --- |
| Pages 预览 | [稳定预览地址](https://be-happy-preview.pages.dev/) 返回 HTTP 200。最新部署地址为 [1062af0e.be-happy-preview.pages.dev](https://1062af0e.be-happy-preview.pages.dev/) |
| Worker API | [https://soofun-api-preview.lwmoonmoe.workers.dev](https://soofun-api-preview.lwmoonmoe.workers.dev) |
| Worker 健康检查 | `GET /health` 返回 `ok: true`，environment 为 `preview` |
| 预览 D1 | `soofun-api-preview`，ID `2037a331-7467-459a-a415-4b60ff88cbab` |
| Migration | `0001_initial.sql` 已应用。远程 `wrangler d1 migrations list` 返回 `No migrations to apply` |
| 当前数据 | 市场 API 返回 0 个在册站点、0 个预警、无指数快照。预览库未填入示例行情或文章 |
| 初始积分 | 保留每个新账号 300 站内积分的初始化逻辑，见 `worker/src/index.ts` 与 migration |

预览环境为独立 Pages、Worker 和 D1。此次未发布到生产域名，也未修改 DNS。

> 注（2026-12-21 上线复验时核对）：上表为 2026-12-20 首次预览部署时的状态。其后预览已重建：固定地址改为 [articles-preview.be-happy-6ne.pages.dev](https://articles-preview.be-happy-6ne.pages.dev/)（当前版本 `b7daa102`，实测返回 200），预览 Worker 为 [soofun-api-preview.akiarashiyoru.workers.dev](https://soofun-api-preview.akiarashiyoru.workers.dev)（实测 `/health` 返回 `ok: true`、`environment: preview`），预览 D1 为 `soofun-api-preview`（ID `460f3655-c48c-4105-970f-bd270cd69d26`，已应用 `0001_initial` 与 `0002_content_metrics`）。旧的 `be-happy-preview.pages.dev` 与 `soofun-api-preview.lwmoonmoe.workers.dev` 属另一账号 `lwmoonmoe`，已弃用。详见 `PROGRESS.md`「2026-12-21 预览站部署（articles-preview）」。

## 验收状态

| 验收项 | 状态 | 证据或缺项 |
| --- | --- | --- |
| 预览 Pages 与 Worker | 通过 | 首页和 Worker 健康检查在线返回 200（上线复验时再次核对：预览站返回 200、预览 Worker `/health` 返回 `environment: preview`） |
| 独立预览 D1 与 migration | 通过 | 远程 migration 查询无待执行 migration，D1 ID 见上表 |
| SEO 基础元数据 | 通过 | 页面 layout 输出 title、description、canonical 与 JSON-LD，预览 sitemap 和 robots 可访问；生产 26 项 HTTP/SEO 核对与 `og:image` 缺项见「2026-12-21 上线复验（生产 soofun.icu）」 |
| GitHub OAuth 配置 | 通过基础登录 | 生产 OAuth App 已创建，生产 Worker Secret 已保存为加密配置。根 `wrangler.jsonc` 已提供生产 Worker API 地址及 `PUBLIC_AUTH_ENABLED=true`，Cloudflare 构建日志确认加载两项变量。生产登录页显示 GitHub 登录链接，授权 callback 返回 `/account/`。账户 API 已连通并显示 `akiarashiyoru-wq` 和 300 积分。管理员配置已改为 `akiarashiyoru-wq`，生产 D1 角色为 `admin`，访问 `/admin/` 已显示“已验证站长会话”。复验时 Worker 版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`（`/auth/github/start` 302 正常） |
| 登录至点评完整端到端 | 部分完成 | 当前授权账号登录、账户资料和 300 初始积分已线上验证。生产 `/v1/predictions` 返回 `items: []`，大盘 API 返回 `listed: 0`，没有真实竞猜题目可用于下注与撤销。管理员配置已改为当前 OAuth 用户 `akiarashiyoru-wq`，生产 D1 角色已核验为 `admin`，且 `/admin/` 显示“已验证站长会话”。生产题目列表为空，管理员结算与完整流程仍未验证。未伪造题目、点评或远程测试会话 |
| 首页 Lighthouse 移动端（预览/本地） | 通过 | 2026-12-20 预览审计 Performance 100、Accessibility 96、Best Practices 100、SEO 100；2026-12-21 本地构建复核 94 / 96 / 96 / 100（CLS 0） |
| 首页 Lighthouse 桌面端（预览/本地） | 通过 | 2026-12-20 预览审计 Performance 100、Accessibility 96、Best Practices 100、SEO 100 |
| 首页 Lighthouse 生产域（上线复验） | 受本机网络路径影响，分数波动 | 2026-12-21 从本机对 https://soofun.icu/ 连测 3 次：移动端 Performance 86 / 84 / 84，桌面端 72 / 100 / 71；Accessibility 96、Best Practices 96、SEO 100 稳定，CLS≈0。主因是本机到 Cloudflare 的 TTFB≈0.8 s（TLS 握手 0.57–0.60 s），页面仅 46 KiB、无渲染阻塞资源；本地基线见上两行 |
| 390px 移动布局 | 通过 | 2026-12-21 上线复验：1440/390 各 23 条页面路由无横向溢出（scrollWidth ≤ innerWidth），移动底栏六项齐全；证据 `prod-final-checks.json` |
| 上线复验（生产全量） | 通过（修复 1 项缺陷后） | 2026-12-21：26 项 HTTP/SEO、API/CORS/OAuth、23×2 浏览器路由、刷新 5 次一致性、交互均通过；发现并修复 `www.soofun.icu` CORS 未放行（Worker `9dbe3ff0-0b2c-4f02-b184-296180583f4b`）。详见「2026-12-21 上线复验（生产 soofun.icu）」 |
| 小样视觉逐页对照 | 部分完成 | 附件只提供首页 HTML 小样，只有首页能直接对照。其余路由没有对应小样页面 |
| 四种文章模板截图 | 部分完成 | 已有 3 篇活动帖上线（硅基流动 / 阿里云 / WorkBuddy）并截图验证；快报、教程、避坑模板仍无真实样本 |

## 本轮审计修复记录

| 审计问题 | 修复内容 | 本地验证 |
| --- | --- | --- |
| 竞猜胜率榜无响应 | 将排行榜类型切换绑定移到 API 配置分支之外，点击会立即更新选中态。API 未配置、加载中、加载失败和无数据均显示明确提示；两个榜单共用真实 leaderboard API | 代码路径已修复，`npm run check` 通过。远程 API 切换交互需部署后复测 |
| 市场算法说明按钮低对比度 | 按钮在深色终端卡片内使用黄色底和深色文字，并增加悬停态 | 本地构建通过，需部署后截图确认最终配色 |
| 分类页和排行榜空白 | 空分类显示“这个分类暂时没有已发布文章”。排行榜设置加载、无数据与不可用提示 | `npm run check` 通过 |
| 搜索无 loading 且索引混入分类摘要 | 搜索提交后立即展示“正在搜索文章…”，并清空旧结果。Pagefind 仅处理 `dist/blog` 内含 `data-pagefind-body` 的文章详情页，布局和列表摘要不再可索引。空文章集合时构建脚本跳过索引并展示无文章空状态 | 清洁构建成功。当前文章集合为空，Pagefind 索引生成按设计跳过。需添加真实文章后确认实际索引只含文章 |
| sitemap 包含 robots 禁抓页面 | sitemap filter 统一去除尾斜杠后判断路径，排除 `/login/` 和 `/search/`，同时排除账号、后台及站点详情 | 本地生成的 `sitemap-0.xml` 不含 `/login/` 和 `/search/` |
| 首页缺云主机和教程入口 | 首页入口改为六类，与左栏一致，增加云主机与教程 | `npm run check` 与空文章构建通过 |

本地验证结果为 `npm run check` 0 errors、0 warnings、0 hints，`npm run build` 成功。构建期间 Astro 会提示当前博客集合为空，这是现有内容状态。用临时文章构建验证 Pagefind 只索引文章详情页，随后删除样稿并重新生成干净构建。改动已部署到 [最新预览版本](https://1062af0e.be-happy-preview.pages.dev/)，线上首页、市场、竞猜、搜索和六个分类路由返回 HTTP 200。线上 canonical 均指向稳定预览域，sitemap index 和子 sitemap 均返回 200，子 sitemap 不含 `/login/`、`/search/`、`/account/`、`/admin/` 或 `/market/relay/`。本轮没有重跑截图与 Lighthouse，视觉尺寸和性能指标仍沿用既有记录。

## SEO 文件与逐页元数据

- `/sitemap-index.xml` 从预览站返回 HTTP 200，子 sitemap 指向预览域名。登录、账号、后台、搜索、站点详情与 404 等页面按配置排除或标记为 noindex。本轮线上复核确认 `/login/` 与 `/search/` 均不在子 sitemap 中。预览 sitemap 和页面 canonical 均指向 `https://be-happy-preview.pages.dev/`。
- `/robots.txt` 从预览站返回 HTTP 200，包含 sitemap 绝对地址，并限制账号、后台、登录和搜索路径抓取。
- `BaseLayout.astro` 为共用页面输出独立 title、description、canonical、Open Graph 字段，以及 Schema.org `WebSite`、`Person` 和 `WebPage` JSON-LD。文章、市场和站点详情可附加页面专属类型。
- 预览构建的 canonical 与 sitemap 使用 `https://be-happy-preview.pages.dev/`，生产域名没有被误写进此次预览输出。

## 生产域名部署核对

| 项目 | 当前状态 |
| --- | --- |
| Cloudflare 账户 | `akiarashiyoru@gmail.com`，账户 ID `4281c3bc78b0a542dd651332dc0e16dd` |
| Pages 项目 | `be-happy`，稳定地址为 [be-happy-6ne.pages.dev](https://be-happy-6ne.pages.dev/)，当前生产部署为 [3237febe](https://3237febe.be-happy-6ne.pages.dev/) |
| 生产首页 | `https://soofun.icu/` 与 `https://www.soofun.icu/` 均返回 HTTP 200，新首页标题为「老登开心点 · 捡 AI 的便宜，先看这里」；两者 canonical 均为 `https://soofun.icu/` |
| Pages 自定义域 | `soofun.icu` 与 `www.soofun.icu` 均显示活动且 SSL 已启用 |
| DNS | apex 与 `www` 两条 CNAME 均指向 `be-happy-6ne.pages.dev` 且保持代理。`ai`、`ec2-preview`、Bing 验证和 Google 验证记录未修改 |
| sitemap 与 robots | `https://soofun.icu/sitemap-index.xml` 和 `/robots.txt` 均返回 HTTP 200 |
| Worker API | [生产 Worker 健康检查](https://soofun-api-production.akiarashiyoru.workers.dev/health) 返回 HTTP 200，`ok: true`、environment 为 `production`。`/v1/predictions` 返回 `items: []`，`/v1/market` 返回 `listed: 0`、`warnings: 0` |
| Worker 版本 | 当前生产版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`（上线复验时为放行 `www.soofun.icu` CORS 重新部署；此前为 `100b9318-190e-4fe7-b7c9-8ac239f32fac`）。绑定生产 D1 `3cb8fddd-9711-4ca9-aa00-e5a0f2640441`，回调主机为 `soofun-api-production.akiarashiyoru.workers.dev` |
| D1 迁移 | `soofun-api-production`，ID `3cb8fddd-9711-4ca9-aa00-e5a0f2640441`；迁移查询返回无待执行项 |
| Worker Secrets | 生产设置页显示 `GITHUB_CLIENT_ID` 与 `GITHUB_CLIENT_SECRET` 均为加密 Secret。Secret 值没有保存到仓库。OAuth callback、生产登录页和账户 API 基础连通已通过 |
| Pages 构建变量 | Cloudflare 构建日志识别 `PUBLIC_API_URL` 和 `PUBLIC_AUTH_ENABLED=true`。预览环境在 `wrangler.jsonc` 中单独指向预览 Worker 并关闭 OAuth |
| 账户基础验证 | `/account/` 显示 GitHub 用户 `akiarashiyoru-wq`、积分 300，以及 `signup +300` 流水。管理员配置现已改为该账号，生产 D1 角色为 `admin`，且 `/admin/` 显示“已验证站长会话” |

生产 Worker 配置保存在 [`worker/wrangler.production.jsonc`](./worker/wrangler.production.jsonc)。生产 Pages API 地址和 OAuth 开关保存在根 [`wrangler.jsonc`](./wrangler.jsonc)。DNS 已指向 Pages 项目，当前生产 Pages 部署 `3237febe` 绑定 apex 和 www 域；Worker 当前版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`。管理员身份已验证。完整业务端到端测试仍需真实或隔离竞猜题目，生产当前无题目。

## OAuth 与账户测试

生产 GitHub OAuth App「老登开心点」已创建并关联到 `soofun-api-production`。Client ID 与 Client Secret 通过 Cloudflare Worker 生产设置保存为加密值，未写入仓库、前端构建产物或本地示例配置。一次性 Secret 曾出现在浏览器辅助工具输出中，随后生成并部署了新 Secret，撤销了曝光和未使用的旧 Secret。此次执行没有在文档中记录任何 Secret 值。

`worker/wrangler.production.jsonc` 与 `worker/wrangler.jsonc` 中的 `ADMIN_GITHUB_LOGIN` 已调整为 `akiarashiyoru-wq`。该账号的生产 OAuth 登录、账户资料与 300 初始积分已验证。生产 D1 角色查询结果为 `admin`，登录 `/admin/` 实测显示“已验证站长会话”。Worker 当前版本为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`。

生产 GitHub OAuth App 的回调地址应设置为 `https://soofun-api-production.akiarashiyoru.workers.dev/auth/github/callback`。Cloudflare CLI 自身跳转到 `localhost:8976/oauth/callback` 是本机授权回调，与网站的 GitHub OAuth 回调不同。预览环境当前关闭登录（`PUBLIC_AUTH_ENABLED=false`）；若启用登录，应使用独立 OAuth App，并将回调地址设为 `https://soofun-api-preview.akiarashiyoru.workers.dev/auth/github/callback`。

生产 `/login/` 页面实测展示 GitHub 登录链接，OAuth 授权 callback 抵达 `/account/`。Pages 构建变量修复后，线上账户页实测显示 `akiarashiyoru-wq` 与初始 300 积分，最近流水为 `signup +300`。生产 `/v1/predictions` 当前无题目，`/v1/market` 当前在册站点为 0。完整下注、撤销、结算、点评和限频流程未测。管理员配置已调整为 `akiarashiyoru-wq`，生产 D1 角色为 `admin`，登录 `/admin/` 实测显示“已验证站长会话”。对应 Worker 版本为 `ec061010-96ce-4c76-a908-137d8442c3f9`。生产没有题目，未使用隔离测试账号，也未对远程 D1 人工插入题目或会话。

## 截图与小样差异记录

截图和报告存放于 [`audit-artifacts/preview-2026-12-20/`](./audit-artifacts/preview-2026-12-20/)。同一路由的桌面和移动截图使用 `*-desktop.png` 与 `*-mobile.png` 命名。附件小样首页截图为 `sample-home-desktop.png` 与 `sample-home-mobile.png`。

| 页面或视图 | 证据 | 对照结果 |
| --- | --- | --- |
| 首页桌面 | [实现截图](./audit-artifacts/preview-2026-12-20/home-desktop.png) / [小样截图](./audit-artifacts/preview-2026-12-20/sample-home-desktop.png) | 背景、主色、卡片边框、字号层级和导航形态接近。实现页保留顶栏、左栏、双动态条、头条区域、话题区和右栏状态卡。真实数据为空，因此小样中的行情、计数、文章、站点状态、推广与竞猜内容改为空状态，缺少小样中丰富的行情条与数据卡片。 |
| 首页移动 | [实现截图](./audit-artifacts/preview-2026-12-20/home-mobile.png) / [小样截图](./audit-artifacts/preview-2026-12-20/sample-home-mobile.png) | 主要色彩和卡片语言保持一致。实现页按当前数据展示空状态。移动端底栏六项可见，未产生横向溢出。 |
| 分类与文章列表 | [羊毛桌面](./audit-artifacts/preview-2026-12-20/category_deals-desktop.png) / [LLM 桌面](./audit-artifacts/preview-2026-12-20/category_llm-desktop.png) / [博客列表桌面](./audit-artifacts/preview-2026-12-20/blog-desktop.png) | 小样没有分类页或列表页，无法做逐页截图对照。预览为空内容状态，无文章卡片可检查。 |
| 市场、站点与竞猜 | [大盘桌面](./audit-artifacts/preview-2026-12-20/market-desktop.png) / [站点桌面](./audit-artifacts/preview-2026-12-20/relay-desktop.png) / [竞猜桌面](./audit-artifacts/preview-2026-12-20/predictions-desktop.png) | 小样没有对应页面。预览没有站点、行情或竞猜样本，状态明确显示空数据。 |
| 搜索、归档、关于、登录、账号、后台与 404 | 文件分别为 `search-*`、`archive-*`、`about-*`、`login-*`、`account-*`、`admin-*`、`not_found-*` | 小样没有对应页面。账号相关截图展示未登录或 OAuth 未配置的状态，不能作为已登录交互通过证据。 |

截图目录还包含各上述页面的移动版文件。当前没有文章详情截图，所以活动帖、快报、教程、避坑四模板均未完成视觉验收。

## Lighthouse 与移动布局

Lighthouse JSON 报告由 2026-12-20 的预览首页审计产生

- [移动端报告](./audit-artifacts/preview-2026-12-20/lighthouse-mobile-final.json)，Performance 100、Accessibility 96、Best Practices 100、SEO 100。
- [桌面端报告](./audit-artifacts/preview-2026-12-20/lighthouse-desktop-final.json)，Performance 100、Accessibility 96、Best Practices 100、SEO 100。
- [移动布局测量](./audit-artifacts/preview-2026-12-20/mobile-layout.json) 覆盖 14 条已生成路由，视口宽度为 390px。每页 `documentWidth` 和 `bodyWidth` 均为 390，`horizontalOverflow` 均为 false。首页六项底栏分别处于 x=5 至 x=385 范围内。

## 当前代码与 API 范围

Astro 静态页、Markdown Content Collections、Pagefind 搜索、RSS、归档、分类、通用元数据、深浅主题和移动导航已实现。当前文章集合为空，实际生成的是无内容首页、分类列表和博客列表。

Worker 实现 OAuth、用户信息、积分流水、收藏、竞猜下注与撤销、投票、排行榜、点评、站点核实、手工体检和管理员写操作路由。相关接口包括 `/health`、`/v1/market`、`/v1/relays`、`/v1/markets`、`/v1/leaderboard`、`/v1/me`、`/v1/bets`、`/v1/reviews`，以及 `/v1/admin/*`。实现存在不代表尚未登录验证的路径通过线上端到端测试。

自动模型采集、Cron 结算、签到、称号、投稿申诉和推广点击统计不在本次可验证结果中。预览大盘当前为空，不把空数据解释为正常状态。

## 复核命令

在 `E:\aws\be-happy` 执行以下本地检查

```powershell
npm run check
npx tsc --noEmit --skipLibCheck --target ES2022 --module ESNext --moduleResolution bundler --lib ES2022,DOM worker/src/index.ts
npm run build
git diff --check
```

本轮复核结果如下。

| 命令或检查 | 结果 |
| --- | --- |
| npm run check | 本轮复测通过，43 个文件，0 error、0 warning、0 hint |
| Worker TypeScript | 通过，无诊断 |
| npm run build | 通过，生成 19 页 |
| Pagefind | 旧版宽范围索引曾记录 13 页、751 词，已被本轮规则替换。临时本地文章详情验证只索引 1 页、119 词，分类页和博客列表未被索引。移除临时文章后的干净构建正确跳过索引，页面提示当前暂无可搜索文章 |
| 预览逐页元数据抽查 | 通过，19 个 HTML 页面均有 title、description、预览域 canonical、可解析 JSON-LD、OG 与 Twitter Card，每页一个 h1 |
| git diff --check | 通过。Git 另提示若干文件下次触碰时会转换 CRLF 为 LF |

本地检查只验证当前工作树，不替代 OAuth、远程交互或生产验收。本轮 Pagefind 范围验证使用过一篇本地临时文章，已删除源文件；干净构建确认该内容不在当前输出中。修改已部署到 Cloudflare Pages 预览，当前线上稳定地址为 `https://be-happy-preview.pages.dev/`，本次部署 URL 为 `https://1062af0e.be-happy-preview.pages.dev/`。后续审计需在 OAuth 配置后补上实际账号的脱敏测试记录，再确认部署版本与本地代码一致。

## 第 11 节 SEO 要求与实现核对

| 要求 | 当前实现与状态 |
| --- | --- |
| Astro 静态 HTML、语义标题与单一主标题 | 静态构建输出完整 HTML。主标题按页面组件提供，清洁构建后会对生成 HTML 检查每页 h1 数量 |
| 独立 title、description、canonical | `BaseLayout.astro` 统一生成，文章可使用独立摘要。已对预览 19 个静态路由抽查通过 |
| Open Graph 与 Twitter Card | 已补齐 og:type、og:url、og:title、og:description 以及 Twitter title、description、card。文章有本地配图时附加绝对 og:image 和 twitter:image |
| sitemap 与 lastmod | 既有预览记录为 13 个 URL 且带 lastmod。本轮本地构建确认 sitemap 不包含 `/login/`、`/search/`、`/account/`、`/admin/` 与 `/market/relay/`。当前 lastmod 为构建时间。文章 frontmatter 新增可选 `updatedAt`，会进入 BlogPosting 的 dateModified。逐页 lastmod 后续应根据内容更新时间建模，避免未变页面被当作最近更新 |
| robots.txt | 预览可访问，路径与 sitemap-index 地址正确。未禁止公开内容抓取 |
| JSON-LD | 通用 WebSite、Person、WebPage 已有。文章补 BlogPosting（Article 子类型）和 BreadcrumbList。活动页没有独立 Offer 或 Event 字段，只有在真实来源和活动数据足够时才输出相应结构，避免虚构价格或日期。竞猜和大盘使用 WebPage |
| 图片 alt 与懒加载 | 内容图片需配置 `imageAlt`，缺失时构建报错。文章图使用 `loading="lazy"` 和 `decoding="async"`。当前真实文章为空，所以没有线上文章图片可验 |
| URL 规则 | `trailingSlash: 'always'`，文章路由为 `/blog/{slug}/`。预览实测 `/blog/hello-world` 与带尾斜杠版本均 301 到 `/blog/`。新增旧 URL 迁移需逐条维护 redirect |
| 内链与面包屑 | 文章有分类、相关推荐和上下篇链接，文章及其它非首页页面输出 BreadcrumbList。当前没有真实文章，孤儿文章页为零无法据此验收 |
| 内容 SEO | 文章摘要必填，过期活动保留页面并标注结束。编辑要求标题包含真实查询意图和必要长尾词，禁止堆砌关键词、采集拼凑或未核实承诺 |
| 收录渠道 | 仓库现有 `README.md` 和 `CONTENT-CHECKLIST.md` 记载生产域名已验证 Google Search Console、Bing Webmaster Tools 并提交 sitemap。本轮无法核验后台状态，预览域名也未提交。这项不能算本轮在线验证通过 |
| Lighthouse 与 Core Web Vitals | 最新移动 Lighthouse Performance 100，LCP 1.0 秒、CLS 0、TBT 0 毫秒。桌面 Performance 100，LCP 0.3 秒、CLS 0、TBT 0 毫秒。Lighthouse 未提供 INP，仍需真实访问字段数据确认 |

新增元数据、文章 JSON-LD、图片规则与 sitemap lastmod 已部署到预览。本轮审计修复已部署到最新预览版本 `1062af0e`，canonical 与 sitemap 使用稳定预览域名。用临时本地新闻样稿验证 BlogPosting、BreadcrumbList、canonical、OG/Twitter 图片、alt 懒加载、lastmod 及文章自动加入 sitemap 后，样稿已删除，干净构建不含该内容。最终 Lighthouse 报告于 2026-12-20 10:33 UTC 和 10:34 UTC 生成。无真实内容时，活动 Offer/Event 和线上文章图片数据均保持空缺。

## 第 12 节二期目录与行情增强待办

以下内容属于二期，不作为本次空数据预览上线通过项。进入实现前沿用用户给出的真实性、隐私和披露规则。

### 中转站目录与大盘

- 目录提供注册赠金/签到、免费额度、模型品牌和计费类型筛选，支持指数最高、点评最好、最新核实排序，并支持列表/卡片视图。目录和大盘共用同一站点数据。仅站长核实通过的站进入正式列表，待确认站单独标注。
- 单站与大盘卡片提供可用率、延迟、验真/体检、点评和存活天数子指标，每项有数值、变化和 sparkline，最差项突出预警。走势显示 80 健康和 60 预警阈值，图例可切换。
- 指标聚合采用中位数或截尾均值。低于最小探测或点评样本门槛时显示“样本不足”，不显示 0 分。合成公式、权重、更新时间与细则公开。
- 今日掉线、降级和开奖事件流支持详情、匿名播报后可查看站点、关注站点和每日快照分享。
- “这家还健康吗”工具按站点和模型展示指数与分位。每个子指标说明检测方法、频率和误判情形。
- 健康指数上涨为绿、下跌为红，明确说明与金融价格颜色相反。异常百分比需封顶或改用百分点。页面区分持平、无数据与样本不足。
- 公共目录按消费与充值门槛分类，可收录有门槛站点，但显著标注签到调用、充值和加群等条件，并与无门槛站分开筛选。私人账号池的严格要求与公开目录数据隔离。

### 发文授权与审计

- 站长授权 Muse 代发新闻和快报。后台提供发文 API 或 Git Markdown 提交通道，密钥只进安全存储。文章状态为草稿、待审、已发布、已下架。
- 获授权的快报可直接发布。推广关系、站点降级或跑路判断、金额承诺必须站长确认。每篇文章保留来源和核实时间，支持一键下架与更正，并写入审计日志。

### 模型探针与 AI 工具

- 后续先做站长自测探针，使用站长自己的账号 Key，定时执行身份指纹、能力题和接口诚信检查，将结果用于健康子指数并生成脱敏公开报告。结论分为一致、存疑、不符、无法检测，附证据与相似度。
- 用户自带 Key 的公开验真后置。上线前落实 HTTPS 限制、内网地址拦截、Key 只在内存使用且不落盘不写日志、Turnstile 和限流。结论以概率和样本说明表达，附方法与免责声明，证据不足标为存疑。
- AI 工具作为大分类，按编程、写作、图像、视频、音频、办公、搜索/研究等用途分类。工具页说明用途、免费额度/价格、绑卡要求、国内可用性、替代品和站长实测结论及核实日期。工具页与羊毛文章互链，只收站长实测或有明确免费额度的工具。
- 下载只链接官方下载页或官方仓库，不托管安装包。GitHub Releases 标注版本与校验方法。第三方软件先核实官网与口碑，破解版和来源不明整合包不收录。

## 2026-12-21 文章预览部署

- 将站长提供的 `siliconflow-free-credits.md`、`aliyun-ai-benefit.md`、`workbuddy-free-credits.md` 放入内容集合。三篇正文均与附件逐字比对一致，来源 URL、标题、标签与原推广关系文案保留。字段按 schema 映射，`description` 改用 `summary`，`promo` 改用 `affiliate`，并按入库日期补必需的 `publishedAt`。schema 中 `image` 可选，文章未设置图片。
- schema 要求活动帖提供 `expiresAt`，且不能接受空截止日期。阿里云和 WorkBuddy 附件中的 `2027-12-31` 占位仅存为内部复核值，并以 `deadlineUnannounced: true` 标记。内容 schema transform 将该日期从公开文章数据中剔除，首页和话题流不会据此筛选或显示倒计时，详情页只显示「截止时间以官方为准」。硅基流动按附件保留 `2026-12-31` 活动截止日和倒计时。
- Pages 预览分支 `articles-preview` 已部署，固定预览地址为 [文章预览站](https://articles-preview.be-happy-6ne.pages.dev/)，部署版本为 [41fb6665](https://41fb6665.be-happy-6ne.pages.dev/)。生产域名未改动。
- `npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints。`npm run build` 成功，31 个页面生成，Pagefind 索引 3 篇文章和 805 个词。
- 部署后用桌面 Edge 和 390px 移动视口复测。首页显示 3 篇，羊毛分类 2 篇，云主机分类 1 篇，其余分类均为 0 篇。分别用「认证专享礼」「自动扣费」「日常活动」搜索，三次各返回对应文章一条。sitemap、全站 RSS、羊毛 RSS、云主机 RSS 均含对应 URL 且返回 HTTP 200。
- 文章详情实测来源链接、活动信息卡和推广披露正常。硅基流动显示 12 月 31 日截止及按日期计算的剩余天数。阿里云和 WorkBuddy 页面无 `2027-12-31` 或倒计时，显示「截止时间以官方为准」。三个来源与推广链接均保留原值。
- 部署截图保存在 [`audit-artifacts/preview-articles-2026-12-21/`](./audit-artifacts/preview-articles-2026-12-21/)，包括 [首页桌面截图](./audit-artifacts/preview-articles-2026-12-21/home-desktop.png)、[首页移动截图](./audit-artifacts/preview-articles-2026-12-21/home-mobile.png)、[硅基流动详情桌面截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-desktop.png)、[硅基流动详情移动截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-mobile.png)。

## 2026-12-21 小样返工本地验收（部署前记录）

本节记录部署前的本地工作树返工结果。按站长当时“先不部署”的指令，该阶段没有提交、推送或部署到 Cloudflare Pages。后续预览部署见下一节「articles-preview 预览部署」。

### P0 完成情况

| 项目 | 实现 | 本地验收结果 |
| --- | --- | --- |
| 1. 首页动态区稳定 | 头条优先使用已核实且未过期的 featured 文章。公开 API 失败时显示“公开 API 暂时不可用”和“重试”，不再静默回退为空状态。 | 强制 `/v1/market`、`/v1/predictions` 返回 503，桌面与移动端各刷新 5 次，头条始终为硅基流动文章；统计保持“可领取活动 1、已核实文章 3”；错误提示和重试按钮可见，点击重试后仍显示明确错误态。 |
| 2. 删除空占位 | 文章徽章后的空倒计时节点不再渲染。统计无数据时显示灰色“暂无”。 | 三篇详情与首页未出现孤立“—”；远程统计无数据时不使用红色破折号。 |
| 3. 真实活动额度 | 硅基流动显示“16 元代金券”，WorkBuddy 显示“2000 新用户积分”，阿里云没有具体额度字段，整行不渲染。 | 三篇详情逐一断言通过，页面不存在“活动额度：以原文为准”。 |
| 4. 分类入口重做 | 六张浅色小入口统一黄黑体系，包含线性图标、分类名、真实篇数、一句说明。 | 桌面与移动端均为 6 张入口；篇数来自内容集合。 |
| 5. 徽章统一 | 分类、推广、已核实、剩余天数均使用胶囊；剩余天数为橙字胶囊；三篇详情均补“已核实”。 | 三篇详情与列表样式一致。阿里云、WorkBuddy 显示“以官方为准”，不出现占位日期或倒计时。 |
| 6. 右栏去重 | 删除重复的“本周热门”；保留中转站状态、紧凑竞猜、今日福利简行；推广卡只在存在真实云主机活动时出现。 | 首页右栏无重复话题流；API 503 时状态卡和竞猜卡显示明确错误与重试，不占大块空白。 |

### P1 完成情况

| 项目 | 实现 | 本地验收结果 |
| --- | --- | --- |
| 7. 话题流密度与时间 | 标题 15px/700，摘要单行截断，元信息 12px 灰字；三篇 frontmatter 的 `publishedAt` 改为仅日期，避免伪造 00:00。 | 桌面行高约 110.67px，移动端约 131.36px；页面只显示来源提供的日期。 |
| 8. 黄黑主色 | 头条改为浅黄体系，统计数字改为黑黄层级，弱化无数据统计与蓝色链接。 | 首页桌面与移动端截图已核对。 |
| 9. 左栏 | 0 篇分类使用灰字弱化，竞猜链接对齐，保留站内原则卡。 | 分类计数与真实内容一致。 |
| 10. 搜索页 | 输入框撑满，结果使用独立卡片，显示分类、标题、摘要和日期，顶栏输入框保留关键词；Pagefind 只索引文章正文并读取 summary。 | 搜索“实名认证完成后”返回 1 条硅基流动文章，分类为“羊毛”，顶栏与页内输入框均保留查询词；桌面与 390px 移动端无横向溢出。 |
| 11. 详情页 | 邀请链接改为明确 CTA 并注明含邀请关系；删除“暂无其他公开核实记录”等死文案；相关阅读补徽章和日期；上下篇无内容时不占整宽空白。 | 三篇文章均保留原始 `sourceUrl`、标题、正文与推广披露。硅基流动显示 2026-12-31 截止与剩余天数；阿里云和 WorkBuddy 只显示“以官方为准”。 |
| 12. 页脚 | 增加 `© 2026 老登`、投稿与更正、更新日志、免责声明、RSS；深色页脚与浅色主体分离。 | 桌面与移动端页脚文案断言通过。 |

### 内容与数据边界

- 三篇附件正文、标题、来源链接、邀请链接与推广披露均未改动。frontmatter 仅调整 schema 映射与真实元数据：`publishedAt` 使用日期，不伪造时分；硅基流动补 `amount: 16 元代金券`，WorkBuddy 补 `amount: 2000 新用户积分`。
- 阿里云与 WorkBuddy 的 `2027-12-31` 仅保留为内部复核占位，并通过 `deadlineUnannounced: true` 从公开展示中排除。前台显示“截止时间以官方为准”，没有倒计时。
- 未新增行情、热度、浏览量、竞猜题或站点数据，也未实现新的动态功能。

### 自动化与构建结果

| 检查 | 结果 |
| --- | --- |
| `npm run check` | 通过，43 个文件，0 errors、0 warnings、0 hints |
| `npm run build` | 通过，生成 31 页；Pagefind 索引 3 篇文章、800 词 |
| `git diff --check` | 通过 |
| Playwright 本地验收 | 通过，无 `pageerror`；桌面 1440px 与移动 390px 各刷新首页 5 次结果一致；所有被测路由无横向溢出 |
| 移动端底栏 | 390px 下计算样式为 `display: grid`，桌面为 `none` |

### 截图

截图目录为 [`audit-artifacts/redesign-local-2026-12-21/`](./audit-artifacts/redesign-local-2026-12-21/)。

- [首页桌面](./audit-artifacts/redesign-local-2026-12-21/home-desktop.png) / [首页移动](./audit-artifacts/redesign-local-2026-12-21/home-mobile.png)
- [硅基流动详情桌面](./audit-artifacts/redesign-local-2026-12-21/siliconflow-free-credits-desktop.png) / [硅基流动详情移动](./audit-artifacts/redesign-local-2026-12-21/siliconflow-free-credits-mobile.png)
- [阿里云详情桌面](./audit-artifacts/redesign-local-2026-12-21/aliyun-ai-benefit-desktop.png) / [阿里云详情移动](./audit-artifacts/redesign-local-2026-12-21/aliyun-ai-benefit-mobile.png)
- [WorkBuddy 详情桌面](./audit-artifacts/redesign-local-2026-12-21/workbuddy-free-credits-desktop.png) / [WorkBuddy 详情移动](./audit-artifacts/redesign-local-2026-12-21/workbuddy-free-credits-mobile.png)
- [羊毛分类桌面](./audit-artifacts/redesign-local-2026-12-21/category-deals-desktop.png) / [羊毛分类移动](./audit-artifacts/redesign-local-2026-12-21/category-deals-mobile.png)
- [搜索桌面](./audit-artifacts/redesign-local-2026-12-21/search-desktop.png) / [搜索移动](./audit-artifacts/redesign-local-2026-12-21/search-mobile.png)

### 与小样逐页对照

附件只提供首页桌面与移动小样。首页可逐项对照，详情、分类与搜索页没有对应小样，只能按已确认的视觉令牌与组件规则验收。

| 页面 | 已对齐部分 | 差异与原因 |
| --- | --- | --- |
| 首页桌面 | 浅灰底、白卡细边框、亮黄选中导航、黄黑主色、左栏原则卡、右栏状态/竞猜/福利结构、紧凑话题行、深色页脚。 | 本地验收故意强制公开 API 503，因此状态卡和竞猜卡显示错误与重试，未展示小样中的行情和站点示例数据。当前只有 3 篇真实文章，分类计数和话题内容均为真实数据。头条按 P1 使用浅黄底，小样偏浅绿。话题行约 110.67px，因真实标题和徽章占两行，仍略高于小样密度。 |
| 首页移动 | 390px 无横向溢出，六项底栏显示并选中“首页”，分类入口为紧凑浅色卡片，行情/导航区域可横向滚动。 | 整页截图中固定底栏会被 Playwright 拼接在视口中段，这是 full-page 截图对 `position: fixed` 的表现；计算样式与视口检查确认底栏正常固定在底部。API 错误态、真实内容数量与浅黄头条的差异同桌面。 |
| 三篇详情（无对应小样） | 活动帖信息卡、真实额度、已核实与剩余天数胶囊、明确邀请 CTA、推广披露、相关阅读与分页均按提示词和视觉令牌实现。 | 阿里云和 WorkBuddy 官方未公示截止日，因此不显示倒计时，只显示“以官方为准”。附件没有具体时分，元信息只显示日期。 |
| 羊毛分类与搜索（无对应小样） | 卡片、徽章、日期、摘要、空状态和移动端布局按统一视觉系统实现。 | 小样没有这两页，无法做像素级对照；移动分类顶部导航为横向滚动，右端下一项在首屏边缘自然截断，页面主体无横向溢出。 |

### 当前交付状态

以上结果均为部署前的本地构建与本地浏览器验收。随后已按站长新指令部署到 `articles-preview` 预览分支，详见下一节。

## 2026-12-21 articles-preview 预览部署

- 本轮返工已直接上传到 Cloudflare Pages 项目 `be-happy` 的 `articles-preview` 分支。
- 固定预览地址：[https://articles-preview.be-happy-6ne.pages.dev/](https://articles-preview.be-happy-6ne.pages.dev/)
- 本次部署版本号：`51825f32`
- 版本专属地址：[https://51825f32.be-happy-6ne.pages.dev/](https://51825f32.be-happy-6ne.pages.dev/)
- 预览构建使用 `wrangler.jsonc` 的预览配置：`PUBLIC_API_URL=https://soofun-api-preview.lwmoonmoe.workers.dev`、`PUBLIC_AUTH_ENABLED=false`。构建生成 31 页，Pagefind 索引 3 篇文章、800 词。
- 该旧预览 Workers API 目前请求超时，因此线上首页会显示“公开 API 暂时不可用”和“重试”按钮。这是本轮要求的明确失败状态，页面没有静默回退为空，也没有把无数据伪装成正常。
- 线上 Playwright 验收在桌面 1440px 和移动 390px 下各刷新首页 5 次，头条始终为硅基流动文章，统计保持“可领取活动 1、已核实文章 3”，错误提示与重试按钮一致，无横向溢出、无 `pageerror`。三篇详情、羊毛分类与搜索页断言通过。
- 已从线上预览版本重新截取 12 张截图，位于 [`audit-artifacts/preview-redesign-2026-12-21/`](./audit-artifacts/preview-redesign-2026-12-21/)：
  - [首页桌面](./audit-artifacts/preview-redesign-2026-12-21/home-desktop.png) / [首页移动](./audit-artifacts/preview-redesign-2026-12-21/home-mobile.png)
  - [硅基流动详情桌面](./audit-artifacts/preview-redesign-2026-12-21/siliconflow-free-credits-desktop.png) / [硅基流动详情移动](./audit-artifacts/preview-redesign-2026-12-21/siliconflow-free-credits-mobile.png)
  - [阿里云详情桌面](./audit-artifacts/preview-redesign-2026-12-21/aliyun-ai-benefit-desktop.png) / [阿里云详情移动](./audit-artifacts/preview-redesign-2026-12-21/aliyun-ai-benefit-mobile.png)
  - [WorkBuddy 详情桌面](./audit-artifacts/preview-redesign-2026-12-21/workbuddy-free-credits-desktop.png) / [WorkBuddy 详情移动](./audit-artifacts/preview-redesign-2026-12-21/workbuddy-free-credits-mobile.png)
  - [羊毛分类桌面](./audit-artifacts/preview-redesign-2026-12-21/category-deals-desktop.png) / [羊毛分类移动](./audit-artifacts/preview-redesign-2026-12-21/category-deals-mobile.png)
  - [搜索桌面](./audit-artifacts/preview-redesign-2026-12-21/search-desktop.png) / [搜索移动](./audit-artifacts/preview-redesign-2026-12-21/search-mobile.png)
- 生产域名 `https://soofun.icu/` 未改动，仍返回旧版页面并使用生产 API 地址。本次没有推送 `main`，没有修改 DNS、Worker 或生产环境。

## 2026-12-21 生产部署（soofun.icu）

- 部署前预检生产 Workers API：`GET https://soofun-api-production.akiarashiyoru.workers.dev/v1/market` 返回 HTTP 200，`Access-Control-Allow-Origin: https://soofun.icu`，返回字段完整，当前 `listed: 0`、`relays: []`、`index: null`；`GET /v1/predictions` 返回 HTTP 200，CORS 同上，`items: []`。两个接口均为正常空数据，不是超时或接口错误。
- 生产构建使用 `PUBLIC_API_URL=https://soofun-api-production.akiarashiyoru.workers.dev`、`PUBLIC_AUTH_ENABLED=true`。`npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints；`npm run build` 生成 31 页，Pagefind 索引 3 篇文章、800 词。
- 通过 Wrangler 将 `dist` 直接部署到 Cloudflare Pages 项目 `be-happy` 的 `main` 分支。Cloudflare 部署列表确认当前 Production/main 为 `4908d038`，源提交显示为 `891d997`，版本专属地址为 [https://4908d038.be-happy-6ne.pages.dev/](https://4908d038.be-happy-6ne.pages.dev/)。生产域名为 [https://soofun.icu/](https://soofun.icu/)。
- 部署后静态与在线复核：生产首页返回 HTTP 200，HTML 含返工后的 `category-link` 结构，`data-api-base` 指向生产 Workers，HTML 不存在“公开 API 暂时不可用”。生产 API 再次实测均为 HTTP 200，CORS 为 `https://soofun.icu`。
- 线上浏览器验收使用桌面 1440px 与移动 390px，各刷新首页 5 次，全部达到 `data-home-status="ready"`、`data-home-prediction="empty"`。头条始终为硅基流动文章，统计保持“可领取活动 1”“已核实文章 3”，大盘显示“暂无可计算行情”，中转站状态显示“暂无已核实中转站”，竞猜显示“暂无进行中的竞猜”。错误提示与重试按钮均未出现，无横向溢出，无 `pageerror`。
- 硅基流动详情页线上断言通过：显示“16 元代金券”、2026-12-31 截止与按日期计算的剩余天数、“已核实”徽章、推广披露和注明“含邀请关系”的 CTA；不存在“活动额度：以原文为准”占位。
- 生产截图已重新在公开数据稳定后截取，位于 [`audit-artifacts/production-redesign-2026-12-21/`](./audit-artifacts/production-redesign-2026-12-21/)：
  - [首页桌面](./audit-artifacts/production-redesign-2026-12-21/home-desktop.png) / [首页移动](./audit-artifacts/production-redesign-2026-12-21/home-mobile.png)
  - [硅基流动详情桌面](./audit-artifacts/production-redesign-2026-12-21/siliconflow-free-credits-desktop.png) / [硅基流动详情移动](./audit-artifacts/production-redesign-2026-12-21/siliconflow-free-credits-mobile.png)
- 本次通过 Wrangler 直接上传构建产物，未执行 `git commit` 或 `git push`，本地返工改动仍保留在工作树。

## 2026-12-21 首页小样逐组件对齐（本地，未部署）

本轮按已确认小样 `soofun-icu-shou-ye-xiao-yang.html` 逐组件对齐首页。**只做了本地修改、构建与验证，未 commit、未 push、未部署，生产 soofun.icu 未动。**证据目录：[`audit-artifacts/home-rework-2026-12-21/`](./audit-artifacts/home-rework-2026-12-21/)。

### 代码改动

- `src/styles/editorial.css` 末尾追加「首页最终对齐层」（不改旧规则）：顶栏品牌/搜索金边/登录黑胶囊、动态条 1.25fr 双轨滚动（44s/62s、边缘渐隐、hover 暂停）、行情条 `.mkt-strip`、头条浅绿 `#EDF5F0` + QA 白卡、统计卡黄黑、话题流 Tab 黄色下划线 `.tab-ink` + 行密度、徽章统一胶囊、右栏状态/竞猜/福利/云推广（浅紫 `#EFF0FE`、蜜桃 `.w-first`）、热点浅色封面、分类入口三列浅色小卡、页脚 `#14161A` 三列、深色模式双通道（`:root[data-theme=dark]` + `prefers-color-scheme` 媒体查询）、响应式 1180/920/640/560/390。
- `src/lib/editorial-client.ts`：修复 6 处 TS 报错（sparkSvg 可选参数、health null 判断、auth link 类型、TopicFeed class:list）；结果数行加 `.show`；**修复关键排序 bug——`render()` 原先只切换 hidden、从不按排序重排 DOM，导致置顶/热门/即将过期/已核实排序对用户不可见；现按排序结果重新 append 行**；Tab 只用 `aria-selected`（`role=tab` 不允许 `aria-pressed`）。
- `src/pages/admin/index.astro`：新增「文章置顶」表单（slug/action pin|unpin/原因 minlength=4），提交走 `/v1/admin/articles/pin`（body `{articleId, action, reason}`）。
- `src/layouts/BaseLayout.astro`：页脚 `h4` → `h3`（标题层级顺序）。
- `src/pages/index.astro`：移除行情条与可见文本不符的 `aria-label`。

### 本轮发现并修复的缺陷

- 桌面横向溢出（scrollWidth 3434 > 1440）：根因是 `.tick-view` 为 inline `<span>`，`overflow:hidden` 对 inline 无效，滚动轨道撑宽文档。已加 `display:block`，修复后 1440/390 均无溢出。
- 热点第 2/3 张封面被旧规则 `.hot-grid a:nth-child(2/3) .hot-cover` 深色覆盖（特异性更高）：对齐层补同特异性 `.hot-grid a:nth-child(n)` 浅色覆盖（含深色模式双通道）。
- 话题流排序不生效（见上），置顶排序探针验证：置顶行跳到最前。

### 验证结果（机械断言，`interaction-checks.json` / `refresh-consistency.json` / `pinned-admin-check.json`）

- `npm run check`：44 文件 0 errors / 0 warnings / 0 hints；`npm run build` 通过，Pagefind 索引 3 篇文章、800 词。
- 三篇文章 SHA256 与基线一致（aliyun `a4c1348d…94bb3`、siliconflow `67db50e2…f9bb8`、workbuddy `6ef591e1…18ad5`）。
- 首页刷新 5 次：动态区签名（头条/竞猜/指数/涨跌/行情条/状态行/统计卡/核实轨）完全一致（`identical=true`）。
- 热门 Tab：`aria-selected=true`、按 data-views 降序（阅读 1 的阿里云排最前）；chips「免费额度」过滤 3 条全命中、计数「共 3 条」；问答「换一个」切换成功；深色切换写入 localStorage、头条变深绿 `rgb(27,41,33)`、还原浅色；文章页浏览量 POST 后首页显示「阅读 1」；搜索「百炼」命中正文；1440/390 无横向溢出；移动底栏六项（首页/羊毛/快报/云主机/LLM/大盘，首页黄底选中）；页面无红色技术报错文案。
- 置顶排序探针：置顶行重排到首位；`/v1/admin/articles/pin` 未登录返回 403 `admin_required`；后台置顶表单渲染（articleId/action/reason）。
- Lighthouse（本地 dist，[report.html](./audit-artifacts/home-rework-2026-12-21/lighthouse-home.report.html)）：Performance 97 / Accessibility 96 / Best-Practices 96 / SEO 100。a11y 从 90 提升到 96：修复 role=tab 的 aria-pressed、页脚标题层级、行情条可访问名三处。

### 截图与差异对照

全页：[现站桌面 1440](./audit-artifacts/home-rework-2026-12-21/site-desktop-full.png)、[现站移动 390](./audit-artifacts/home-rework-2026-12-21/site-mobile-full.png)、[390×844 含六项底栏](./audit-artifacts/home-rework-2026-12-21/site-mobile-viewport-bottombar.png)、[小样桌面](./audit-artifacts/home-rework-2026-12-21/sample-desktop-full.png)、[小样移动](./audit-artifacts/home-rework-2026-12-21/sample-mobile-full.png)。「小样 | 现站」并排（左小样右现站）：[动态条](./audit-artifacts/home-rework-2026-12-21/pair-ticker.png)、[头条+统计](./audit-artifacts/home-rework-2026-12-21/pair-hero.png)、[话题流](./audit-artifacts/home-rework-2026-12-21/pair-topics.png)、[右栏](./audit-artifacts/home-rework-2026-12-21/pair-rail.png)、[热点](./audit-artifacts/home-rework-2026-12-21/pair-hot.png)、[页脚](./audit-artifacts/home-rework-2026-12-21/pair-footer.png)、[左栏导航](./audit-artifacts/home-rework-2026-12-21/pair-leftnav.png)、[分类入口（现站单侧）](./audit-artifacts/home-rework-2026-12-21/site-categories.png)。

差异逐条：

1. 热点卡数量：小样 4 张（示例数据），现站 3 张——当前只有 3 篇真实文章，按铁律不补第 4 张。封面风格（wire/bars/table 浅色示意）与小样一致。
2. 分类入口：小样无此区块，属本轮新增（六张浅色黄黑小卡，0 篇分类灰字弱化），无对照面。
3. 右栏数据：结构（状态→竞猜→福利→云推广）、顺序、配色、密度与小样一致；现站无中转站数据时显示灰字诚实空态「暂无已核实中转站」「暂无进行中的竞猜」，福利区只列真实文章（2 行 + 蜜桃首卡），小样为示例数据（5 站/4 选项/5 行）。
4. 话题行：现站 3 行（真实文章），小样约 20 行示例；行密度、徽章胶囊（分类/已核实/剩余天数/含推广）、相对时间格式一致。
5. 已知偏差（未修，需用户决策）：Lighthouse 对比度未达 AA 的项（元信息灰 `#9AA0AA` 2.63:1、彩底徽章 3.9–4.4:1、页脚灰字 3.8:1）全部来自已确认小样的配色；若要全站 AA 需整体调深灰阶与徽章色，会改变小样视觉，本轮未动。
6. 文案类差异：现站统计卡为真实数据（3/3/0/0，昨日无记录显示灰字「较昨日 —」），小样为示例口径。

### 环境说明

- 本地验证用构建产物（`PUBLIC_API_URL=http://localhost:8787`）由静态服务器提供在 `http://localhost:4321/`；本地 Worker（含 0002 迁移）跑在 `http://127.0.0.1:8787`，CORS 白名单仅允许 `http://localhost:4321` 来源。
- 审计脚本：`capture-home-rework.mjs`（CDP 截图+断言）、`probe-pin-admin.mjs`（置顶/后台探针）、`static-server.mjs`、`stitch-pairs.ps1`（并排拼接）。

## 2026-12-21 预览站部署（articles-preview.be-happy-6ne.pages.dev）

按用户指令将本轮首页对齐成果推到 Cloudflare 预览站。**生产 soofun.icu 未动。**

### 部署内容与版本

- 前端 Pages：项目 `be-happy`、分支 `articles-preview`，构建配置 `PUBLIC_API_URL=https://soofun-api-preview.akiarashiyoru.workers.dev`、`PUBLIC_AUTH_ENABLED=false`。`npm run check` 0 errors / 0 warnings / 0 hints。本轮共 3 个版本：`f7045ebe`（首版）→ `988efb7d`（修客户端兜底）→ **`24e08620`（当前线上版）**，固定地址 [https://articles-preview.be-happy-6ne.pages.dev/](https://articles-preview.be-happy-6ne.pages.dev/)。
- 预览 Worker：`soofun-api-preview`（版本 `479bf3e9`），现部署在 [https://soofun-api-preview.akiarashiyoru.workers.dev](https://soofun-api-preview.akiarashiyoru.workers.dev)，含本轮新端点（`/v1/market`、`/v1/content-stats`、`POST /v1/articles/:id/view`、`/v1/admin/articles/pin`）。
- 远程 D1：发现配置中的预览库 id `2037a331…` 在账号内不存在（旧预览 Worker 位于另一账号 `lwmoonmoe`，与当前 wrangler 认证账号不一致），已新建 `soofun-api-preview` 库（id `460f3655-c48c-4105-970f-bd270cd69d26`）并更新 `worker/wrangler.jsonc`，`0001_initial` 与 `0002_content_metrics` 迁移均已应用到远程。Worker 部署使用 `--keep-vars` 保留控制台密钥配置。

### 部署中发现并修复的客户端缺陷

- 预览首版线上动态区停在 `data-state="loading"`：预览 Worker 对 `articles-preview` 来源不返回 CORS 头且缺少新端点，四个 loader 全部失败；同时 `loadMarket`/`loadPredictions` 的 catch 里 `grayEmpty` 被 `childElementCount === 0` 守卫挡住，容器有静态兜底文案时 `data-state` 永远不离开 `loading`。已修复 catch 无条件置空态（保留原静态文案不重复），随 `988efb7d` 上线。

### 线上复验（`preview-deploy-checks.json` + 截图）

- 动态区到达 `status=ready / prediction=empty / strip=ready`；页面无「公开 API 暂时不可用」等红色技术报错，错误只进 console。
- 桌面 1440px 刷新 5 次签名完全一致（`refreshIdentical=true`）：头条问答、指数（暂无）、行情条（0 币）、统计（3/3/暂无/暂无 + 灰「较昨日 —」）、话题 3 行全部稳定。
- 桌面 1440px 与移动 390px 均无横向溢出；移动六项底栏（首页/羊毛/快报/云主机/LLM/大盘）正常。
- 详情页抽查：活动信息卡存在、无「以原文为准：」类占位死文案、含「已核实」徽章。
- Worker CORS 实测：`/v1/market` 带 `Origin: https://articles-preview.be-happy-6ne.pages.dev` 返回 200 且 `Access-Control-Allow-Origin` 精确匹配；`/v1/content-stats?ids=…` 返回 200 真实 JSON（views 0，迁移生效）。
- 线上截图：[桌面整页](./audit-artifacts/home-rework-2026-12-21/preview-desktop-full.png)、[移动整页](./audit-artifacts/home-rework-2026-12-21/preview-mobile-full.png)、[390×844 视口含底栏](./audit-artifacts/home-rework-2026-12-21/preview-mobile-viewport-bottombar.png)。

### 遗留说明

- `wrangler.jsonc` 的 `GITHUB_REDIRECT_URI` 仍指向旧 `lwmoonmoe` 域名：预览前端按既有配置用 `PUBLIC_AUTH_ENABLED=false` 构建（登录入口停用），该值暂不生效；后续若在预览启用 OAuth，需同步更新该值与 GitHub OAuth App 回调注册。
- 旧账号 `lwmoonmoe` 下的旧预览 Worker 未做任何改动，现已无前端引用。
- 本轮仅执行 `wrangler pages deploy` / `wrangler deploy`，未执行 `git commit` 或 `git push`。

## 2026-12-21 第三轮：线上实测差异逐项修正（预览站）

针对预览站线上实测反馈逐项修复。证据目录 [`audit-artifacts/home-rework-2026-12-21/`](./audit-artifacts/home-rework-2026-12-21/)，机械断言见 [`round3-checks.json`](./audit-artifacts/home-rework-2026-12-21/round3-checks.json)。

### 逐项修复

1. **中栏右栏高度失衡**：热点区移入 body-grid 左栏（`.main-col`）紧跟话题流（实测间距 22px），右栏四卡压缩（内边距/字号/行距按小样收紧），紫色推广卡整体移除（用户二选一授权），整页不再出现整屏空白。
2. **动态条过高过糙**：根因是 `.tick` 缺 `display:flex`（内容竖排两行 58px）且旧 `.ticker>div` 特异度更高压住 padding；补 `.ticker>.tick{display:flex;align-items:center}`（0,2,0）后实测 40px。滚动减速至 64s/88s；无真实动态时轨道加 `.is-static` 停止动画、不复制同句；右端重复的「核实日期」行删除（站长动态保留 API 真实「更新于 HH:mm」到分钟）；左右卡同行等高基线对齐。
3. **内容四处重复**：分配规则——今日福利取最近核实的 2 条，热点从剩余活跃池取（不足则少显示），推广卡移除。实测：福利 2 条、热点 1 张、交集为空（`dedupOverlap: []`），同一文章最多出现 2 处（话题流为全量 feed 本就包含全部）。
4. **左侧菜单**：详情页按文章分类传 `activeCategory` 修复选中态丢失（实测 /blog/aliyun-ai-benefit/ 左栏 `/category/cloud/` 选中）；站务入口 2 列网格第三项跨列对齐；0 计数与空入口统一弱化；原则卡按小样改「·」列表、12px 13px 内边距、#F7E7A8 边框。
5. **文章布局**：摘要改两行截断（自动省略号）；阅读数 API 全量回填（含 0，`阅读 0/1` 全行统一）；详情页 `.tag` 徽章配色与列表 `.cat/.verified/.days` 同体系；信息卡删除「核实时间」行（头部已有「核实于」）、CTA 存在时删除卡内「来源」行（唯一主入口），活动类文章头部不再重复推广徽章（卡内保留披露段）。
6. **右侧与底部**：竞猜免责小字压缩（11px/1.6）；页脚「友情链接暂未配置」整块删除、「投稿邮箱暂未配置」回退文案删除（无邮箱时整项隐藏）；版权行间距收紧；分类区 `margin-bottom:0`、页脚 `margin-top:28px`。
7. **头条问题句**：问题库改人工句式（「云主机试用怎么开，抵扣怎么算？」「16 元代金券怎么领，什么时候截止？」等），不再拼接标题；摘要两行截断带省略号。
8. **占位跳变**：远端统计值（在册/预警/指数/导航迷你指数/较昨日）改为 `data-pending` 骨架屏（脉冲灰块，宽度按 `ch` 贴近最终文本，CLS 0.167→0），API 失败时解析为灰字「暂无/—/较昨日 —」，不再出现「暂无→0」「—→无指数」文字跳变。
9. **标签选中态全站统一**：分类页 chips 选中改黑底白字（实测 `rgb(25,27,30)`），与首页一致。
10. **分类页补右栏**：`[category].astro` 套 `body-grid` 加 DynamicSidebar，消除大片空白；热点三卡封面统一为小样数据表式（cover-table：活动额度/活动截止/推广关系）。
11. **「AI益站」官方名称**：经查证 aliyun.com/benefit/ai/aistar 官方活动名为「智启AI · 邀新有礼」，文章内三处「AI益站」已更正（标题与邀请链接未动）。**哈希变更**：aliyun `3E55CBF3…A39AB6`（旧 `A4C1348D…94BB3`）；siliconflow、workbuddy 哈希不变。

### 令牌映射表（小样 → 现站 CSS）

| 令牌 | 小样值 | 现站位置 |
| --- | --- | --- |
| 底色/卡/描边 | `#F4F5F7 / #fff / #E7E9EE` | `:root` 变量 `--bg/--card/--line` |
| 主黄/悬停 | `#FFC91A / #FFD23D` | `--yellow`、`.strip-cta/.btn-yellow` hover |
| 头条底/描边 | `#EDF5F0 / #DCEEE6` | 对齐层 `.headline` |
| 问答卡 | `#fff / #E3EDE7` r12 | 对齐层 `.qa` |
| 福利首卡 | `#FDEBDD` r12 | 对齐层 `.w-first` |
| 推广卡（已移除） | `#EFF0FE / #DCDFF8` | 结构移除，样式保留备用 |
| 分类徽章 | deals `#E7F6EC/#128A43`、news `#E6F1FF/#0B6FD6`、cloud `#ECE9FF/#5B4BC4`、llm `#FBE7EF/#A4133C`、guides `#E2F4F4/#0E7C7B`、pitfalls `#FDECEC/#C62828` | `.cat-*` 与第二轮 `.tag[data-category]` 同值 |
| 状态徽章 | ok/watch/alert/dead 四色 | `.st-*` 同值 |
| 动态条节奏 | 44s/62s → 实测过快 | 调整为 64s/88s |
| 布局栅格 | 195px + 1fr，右栏 340px，gap 18–22px | `.layout/.body-grid` 同值 |
| 页脚 | `#14161A`、`.foot-in` 1.4fr/1fr/1fr | 对齐层 `.footer/.foot-in` |

### 组件清单（首页，均对齐小样）

顶栏（品牌+域名+搜索金边+登录黑胶囊+主题钮）· 动态条双轨（紧凑单行 40px）· 行情条（指数+币价轨+CTA）· 头条问答（换一个+人工句式）· 统计四卡（真实数据+骨架）· 话题流（Tab 下划线+chips 黑底+两行摘要+统一徽章行）· 右栏三卡（中转站状态/本周竞猜/今日福利，诚实空态）· 热点（数据表封面，紧跟话题流）· 分类入口六卡 · 页脚三栏+版权行（无未配置暴露）。附：左栏导航（分类选中态+迷你指数骨架）、详情页（统一徽章+去重信息卡）、分类页（补右栏）。

### 验证结果

- `npm run check` 0 errors / 0 warnings / 0 hints；Lighthouse Performance 96 / Accessibility 96 / Best-Practices 96 / SEO 100 / **CLS 0**。
- 刷新 5 次：settled 签名完全一致；早期探针（600ms）5 次一致，远端值只有骨架→真实值一种形态，无文字占位跳变。
- 断言全过：动态条 40px、热点紧跟话题流 22px、福利∩热点=∅、推广卡不存在、页脚无「暂未配置」、阅读数全行显示、摘要两行截断、详情页分类选中、分类页右栏+黑底 chips、1440/390 无横向溢出、移动底栏六项。
- 并排对照图（左小样右现站）：[左菜单](./audit-artifacts/home-rework-2026-12-21/pair-leftnav.png)、[动态条](./audit-artifacts/home-rework-2026-12-21/pair-ticker.png)、[头条统计](./audit-artifacts/home-rework-2026-12-21/pair-hero.png)、[话题流](./audit-artifacts/home-rework-2026-12-21/pair-topics.png)、[右栏](./audit-artifacts/home-rework-2026-12-21/pair-rail.png)、[热点](./audit-artifacts/home-rework-2026-12-21/pair-hot.png)、[页脚](./audit-artifacts/home-rework-2026-12-21/pair-footer.png)；全页 [现站桌面](./audit-artifacts/home-rework-2026-12-21/site-desktop-full.png)、[现站移动](./audit-artifacts/home-rework-2026-12-21/site-mobile-full.png)、[390×844 底栏](./audit-artifacts/home-rework-2026-12-21/site-mobile-viewport-bottombar.png)。
- 诚实性：统计/状态/竞猜均为真实 API 值或骨架→真实值；热点 1 张、福利 2 条为真实文章数，不凑数。
- 已随验证通过部署预览站：Pages 版本 `1201896d`（[https://articles-preview.be-happy-6ne.pages.dev/](https://articles-preview.be-happy-6ne.pages.dev/)），线上复验 settled=true、动态区 ready/empty/ready、刷新 5 次一致、1440/390 无溢出、无红色报错；线上截图（[桌面](./audit-artifacts/home-rework-2026-12-21/preview-desktop-full.png)/[移动](./audit-artifacts/home-rework-2026-12-21/preview-mobile-full.png)）已更新。生产 soofun.icu 未动，未 `git commit` / `git push`。

## 2026-12-21 第四轮：左菜单逐字还原 + 字号令牌对齐（预览站）

针对第四轮线上实测反馈逐项修复。依据为小样 HTML 源码（左栏 `aside.rail`、原则卡、动态条、热点栅格段），非截图仿制。断言见 [`round4-checks.json`](./audit-artifacts/home-rework-2026-12-21/round4-checks.json)。

### 逐项修复

1. **左菜单逐字还原**（源码 `aside.rail` 段）：顺序 = 首页、羊毛[HOT]、云主机[NEW]、LLM 额度、跑路币大盘[娱乐+老登指数行]、竞猜[娱乐]、快报、教程、避坑、归档（实测 `round4-checks.nav.order` 逐项一致）；HOT 红 `#E5392E` / NEW 橙 `#FF7A00` / 娱乐黑底黄字 `badge-fun` 徽章按源码令牌；图标逐项替换为小样同款 SVG path（首页房/羊毛礼盒/云主机双机/LLM 芯片/大盘折线/竞猜靶心/快报闪电/教程书本/避坑三角/归档箱）；菜单字号 14.5px/600、色 `#2A2E34`、行高 40px、计数 11.5px/`min-width:22px` 按源码；导航指数行 `老登指数 <b>暂无</b>` 带 `data-nav-change` 涨跌位（真实 API 值，骨架防跳变）；快捷筛选组（2 列网格）与底部链接（全部竞猜/归档/关于规则/RSS）、`rail-note` 按源码结构补齐。
2. **字号层级**：见下方字号对照表，全站对齐小样令牌；`w-first .w-title` 16.5px→**15px**（用户规则：不得大于主栏文章标题 15px，实测两者相等）。
3. **原则卡**：标题「本站原则」，6 条原文逐字还原（不卖账号 / 中转站只推自己在用的 / 推广 / 邀请链接会标注 / 跑路预警置顶 / 跑路币只是娱乐指数，不上链、不可交易 / 每条写明来源与核实日期），实测逐条一致。
4. **热点区**：栅格改 `repeat(auto-fit, minmax(250px,1fr))`——不足四卡时等宽铺满不塌陷（实测 1 卡宽度比 1.0），`td` 无裁字（scrollWidth≤clientWidth）；随福利去重规则当前 1 张全宽显示。
5. **头条答文**：`.qa-a` 三行截断 + 规范省略号（内容不足三行时完整显示），CTA 按钮可达全文。
6. **大面积空白**：分类页页头并入左栏、右栏去掉竞猜卡（`hidePrediction`，状态+福利两卡）后，主栏与右栏高度差从 **491px 收敛到 ~148px**（余差源于该分类仅 2 篇文章，随文章增长自然消失——如实记录为已知余量）；首页左右栏高度基本持平（话题+热点 ≈ 右栏三卡）。
7. **重复与一致性**：福利统一 2 条（首页与分类页同源同数，实测两侧 welfareCount=2）；去重规则统一：今日福利 = 最近核实 2 条，热点 = 活跃池减福利（不足则少显示/隐藏），推广卡已移除；动态条为核实事件日志、头条为问答摘要，属内容形态不参与文章位去重（说明性缺项）。
8. **细节**：话题行悬停按小样 `#F7F8FA`（`:hover` 伪类无法用合成事件断言，CSS 规则核对）；首页/分类页徽章组合同源（同一 Topic 组件 + 统一 `.tag` 配色）；占位文案排查——全站 placeholder 均已是「…」，未发现「..」；空态文案收敛（「暂无站长动态」「暂无已核实中转站」「暂无可领福利」「暂无行情」，导航空指数为「暂无」）。

### 字号对照表（小样值 vs 实现值）

| 元素 | 小样 | 实现 |
| --- | --- | --- |
| 菜单项 | 14.5px/600 #2A2E34 | 同 |
| 菜单计数 | 11.5px #9AA0AA | 同 |
| 快捷筛选 | 13px #3C424B | 同 |
| 原则卡标题/条目 | 13px/800、12.5px | 同 |
| 品牌名/域名 | 22px/800、10.5px | 同 |
| 动态条 | 13px；时间 12px | 同 |
| 头条 h1 / 问句 / 答文 | 19px/800、16.5px/700、13.5px | 同 |
| 统计 lab/值/k/delta | 12.5px、23px/800、11.5px、11.5px | 同 |
| 区块标题 more | 17px/800、12.5px | 同 |
| Tab/chips/结果数 | 14.5px、12.5px、12px | 同 |
| 文章标题/摘要/元信息 | 15px/700、13px、12px | 同 |
| 徽章（cat/verified/days） | 11px/700 | 同 |
| 福利首卡标题 | 16.5px | **15px**（用户规则覆盖） |
| 福利 kicker/条目/注 | 12px、13.5px、11.5px | 同 |
| 状态卡 risk/行/foot | 12.5px、13px、11.5px | 同 |
| 热点 h3/p/meta/表 | 14.5px、12.5px、12px、11px | 同 |
| 页脚 brand/正文/栏标题/清单/版权 | 19px、12.5px、13px、13px、12px | 同 |

### 令牌映射表（本轮新增部分）

| 令牌 | 小样值 | 实现 |
| --- | --- | --- |
| HOT 徽章 | `#E5392E` 9.5px/800 r3 | `.badge-hot` 同值 |
| NEW 徽章 | `#FF7A00` | `.badge-new` 同值 |
| 娱乐徽章 | 黑底 `#191B1E` 黄字 `#FFC91A` | `.badge-fun` 同值 |
| 菜单 hover | `#ECEEF2` | 同（`:hover`） |
| 快捷筛选 hover | `#ECEEF2` | 同 |
| 原则卡 | `#FFF8DC` 边 `#F7E7A8` r12 padding 12px 13px | 同 |
| 菜单悬停行/选中 | `#FFC91A` 底 + `.cnt` `#6B5A00` | 同 |
| 老登指数行 | 11px、padding-left 27px | `.nav-idx` 同值 |
| 话题行悬停 | `#F7F8FA`、按下 `#EFF1F5` | 同 |
| 热点栅格 | 4 列 → 内容不足时 | `auto-fit minmax(250px,1fr)` 等宽不塌陷 |

### 组件清单（本轮变更项）

左栏导航（10 项含徽章与指数行）· 快捷筛选组（8 项 2 列）· 本站原则卡（6 条）· 站务链接组（4 项）· rail-note · 热点栅格（auto-fit）· 分类页双栏（页头入左栏 + 双卡右栏）· 问答答文截断。

### 缺项与偏差说明（如实）

1. 快捷筛选组：小样的「免绑卡/学生专区/官方活动/今日更新」在站内无对应标签或数据（现有标签为 免费额度/云服务器/AI工具/API/阿里云/腾讯 等），为不伪造链接，用真实标签占同结构；「即将过期/已核实」为真实 Tab 预置（`/?tab=soon|verified` 可用，实测 `tabSoon:["soon"]`、`chipFree` 过滤 3 条全命中）。
2. 分类页左右栏余差 ~148px：该分类仅 2 篇文章，右栏（状态+福利）高于主栏属内容量差距，随文章增长收敛。
3. `w-first .w-title` 15px vs 小样 16.5px：按用户「不得大于主栏文章标题」规则覆盖，已在上表标注。
4. 悬停底色的自动化断言：`:hover` 伪类不受合成事件触发，已改以 CSS 规则核对（`#F7F8FA`）。
5. 热点当前 1 张（福利 2 条去重后剩余池为 1），auto-fit 下全宽显示；四卡栅格在文章 ≥4 时恢复小样形态。

### 验证与部署

- `npm run check` 0 errors / 0 warnings / 0 hints；Lighthouse Performance 94 / Accessibility 96 / Best-Practices 96 / SEO 100 / CLS 0。
- 刷新 5 次 settled 签名一致；`?tab=` / `?chip=` 预置筛选可用；移动底栏六项不变（首页/羊毛/快报/云主机/LLM/大盘）；1440/390 无横向溢出；无红色技术报错。
- 并排图更新（[左菜单](./audit-artifacts/home-rework-2026-12-21/pair-leftnav.png)/[动态条](./audit-artifacts/home-rework-2026-12-21/pair-ticker.png)/[头条统计](./audit-artifacts/home-rework-2026-12-21/pair-hero.png)/[话题流](./audit-artifacts/home-rework-2026-12-21/pair-topics.png)/[右栏](./audit-artifacts/home-rework-2026-12-21/pair-rail.png)/[热点](./audit-artifacts/home-rework-2026-12-21/pair-hot.png)/[页脚](./audit-artifacts/home-rework-2026-12-21/pair-footer.png)），全页 [现站桌面](./audit-artifacts/home-rework-2026-12-21/site-desktop-full.png)/[移动](./audit-artifacts/home-rework-2026-12-21/site-mobile-full.png)。
- 已部署预览站：Pages 版本 **`b7daa102`**（[https://articles-preview.be-happy-6ne.pages.dev/](https://articles-preview.be-happy-6ne.pages.dev/)），线上复验 settled=true、动态区 ready/empty/ready、刷新 5 次一致、1440/390 无溢出、无红色报错（[线上桌面截图](./audit-artifacts/home-rework-2026-12-21/preview-desktop-full.png)）。生产 soofun.icu 未动，未 `git commit` / `git push`。

## 2026-12-21 上线复验（生产 soofun.icu）

复验对象为当时生产 Pages `3237febe`、生产 Worker `100b9318-190e-4fe7-b7c9-8ac239f32fac` 与生产 D1 `soofun-api-production`。复验发现 `https://www.soofun.icu` 未在 Worker 的 `PUBLIC_ORIGINS` 中，导致页面虽然返回 200，但所有公开 API 请求被浏览器 CORS 拦截；修复并重新部署 Worker 后完成全量复测。最终生产 Worker 版本为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`（2026-12-21T10:06:09Z）。

### 1. 发现并修复：www.soofun.icu CORS 未放行

- 修复前（`prod-final-checks.json`）：`https://www.soofun.icu/` 页面 `settled=true`，但 `states=["empty","empty","empty"]`，浏览器记录 12 条 console 错误（4 个公开 API 请求的 CORS blocked、`net::ERR_FAILED` 及对应 loader 失败日志）和 4 条 `failedRequests`；apex 正常。
- 根因：`worker/wrangler.production.jsonc` 的 `PUBLIC_ORIGINS` 仅包含 `https://soofun.icu` 与 `http://localhost:4321`，没有 `https://www.soofun.icu`。
- 修复：在 `PUBLIC_ORIGINS` 增加 `https://www.soofun.icu`，执行 `npx wrangler deploy --config wrangler.production.jsonc --keep-vars`，生产 Worker 版本更新为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`。
- 修复后（`prod-postfix-checks.json`）：apex 与 www 的首页均为 `status=ready`、`prediction=empty`、`strip=ready`，四项统计文案逐字一致（可领取活动 3、已核实文章 3、在册中转站 0、观察与预警 0），三篇文章均显示「阅读 1」，话题 3 条、热点 1 条；`consoleErrors=[]`、`pageErrors=[]`、`failedRequests=[]`，HTTP 仅余未登录 `/v1/me` 的预期 401。
- CORS 复测：Origin 为 `https://soofun.icu` 时返回 `Access-Control-Allow-Origin: https://soofun.icu`；Origin 为 `https://www.soofun.icu` 时返回精确的 `https://www.soofun.icu`；两者均有 `Vary: Origin`。未授权 `https://evil.example` 不返回 ACAO。

### 2. HTTP、SEO、RSS、sitemap 与 robots

- 共核对 26 项：23 条页面路由（22 条 200，`/does-not-exist-xyz/` 返回 404）+ `/rss.xml`、`/sitemap-index.xml`、`/robots.txt` 均 200。
- 所有 HTML 页面均有独立 title、description、指向 `https://soofun.icu` 的 canonical、`og:title`、`twitter:card=summary`、单 h1 与可解析 JSON-LD graph。
- `/account/`、`/admin/`、`/login/`、`/market/relay/`、`/search/` 与 404 页面带 `noindex`。全站仍无 `og:image`（三篇文章未设置图片，记为已知缺项）。
- `sitemap-index.xml` 指向 `https://soofun.icu/sitemap-0.xml`，子 sitemap 共 25 个 URL（含 3 篇文章与 9 个标签页）；`rss.xml` 含 3 条 item，链接使用 apex；www 域名访问 RSS 也含 3 条且链接指回 apex。
- `robots.txt` 放行 `/`，禁止抓取 `/account/`、`/admin/`、`/login/`、`/search/`，并声明 `Sitemap: https://soofun.icu/sitemap-index.xml`。

### 3. API、CORS 与 OAuth

| 检查 | 生产实测 |
| --- | --- |
| `GET /health` | 200，`ok: true`、`environment: production` |
| `GET /v1/market` | 200，`listed: 0`、`warnings: 0`、`index: null`、`relays: 0` |
| `GET /v1/predictions` | 200，`items: []`，免责声明存在 |
| `GET /v1/relays` | 200，0 条 |
| `GET /v1/leaderboard?type=points` | 200，1 人 `akiarashiyoru-wq`，300 分 |
| `GET /v1/leaderboard?type=winrate` | 200，空列表 |
| `GET /v1/me`（未登录） | 401，`authentication_required` |
| `POST /v1/admin/articles/pin`（未登录） | 403，`admin_required` |
| `GET /auth/github/start` | 302 到 github.com，含 `client_id`、`state` cookie，`redirect_uri` 指向生产 Worker 回调 |

复验访问后，三篇文章的内容统计均回填为「阅读 1」，`views_today` 为 3，说明浏览量上报与读取链路在新 Worker 上正常。

### 4. 浏览器、刷新一致性与交互

- 桌面 1440px 与移动 390px 各检查 23 条页面路由：全部 `settled=true`，`scrollWidth <= innerWidth`（桌面首页 1425/1440，移动 390/390），`pageErrors=0`、`failedRequests=0`、无红色错误提示；console 仅保留未登录 `/v1/me` 401 与 404 路由自身的预期记录。移动底栏六项为「首页 / 羊毛 HOT / 快报 / 云主机 NEW / LLM 额度 / 大盘 娱乐」。
- 首页稳定状态为 `status=ready`、`prediction=empty`、`strip=ready`（动态条高 40.14px）；连续刷新 5 次后头条 QA、指数空态、积分 0、四项统计 3/3/0/0、话题 3 条、三篇阅读数签名完全一致（`signaturesIdentical=true`），未出现“公开 API 暂时不可用”。
- 交互断言：问答切换成功；`?tab=soon` 显示 1 条；`?chip=免费额度` 显示 3 条；深色模式切换后刷新保持并可还原；搜索「认证专享礼」返回 1 条结果并命中硅基流动文章；文章页含活动信息、已核实徽章、倒计时、无占位文案，CTA 为「前往活动页 · 含邀请关系/推广链接 →」；登录页链接指向生产 `/auth/github/start`；未登录 `/account/` 显示「尚未登录或账户服务暂不可用」。

### 5. 生产域 Lighthouse

从本机对 `https://soofun.icu/` 连续运行 3 次移动端与 3 次桌面端审计：

| 运行 | Performance | FCP | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 移动 run1 | 86 | 3.2 s | 3.2 s | 120 ms | 0 |
| 移动 run2 | 84 | 3.3 s | 3.4 s | 100 ms | 0 |
| 移动 run3 | 84 | 3.4 s | 3.4 s | 0 ms | 0 |
| 桌面 run1 | 72 | 2.5 s | 2.6 s | 0 ms | 0.003 |
| 桌面 run2 | 100 | 0.5 s | 0.5 s | 0 ms | 0.003 |
| 桌面 run3 | 71 | 2.6 s | 2.6 s | 0 ms | 0.003 |

- 6 次审计的 Accessibility 均为 96、Best Practices 均为 96、SEO 均为 100；页面传输体积 46 KiB，Lighthouse 记录 9 个请求，无布局剧变或明显脚本阻塞。
- 分数波动随 FCP/LCP 同步变化：本机直接探测到 TTFB 约 0.80–0.87 s（TLS 握手约 0.57–0.60 s），Lighthouse 记录的 root document 响应为 240–280 ms；命中快路径的桌面 run2 为 0.5 s → 100 分。该波动主要来自本机到 Cloudflare 的网络路径与审计环境，不等同于页面资源本身变重。
- Accessibility 96 的对比度扣分来自已确认的小样配色，仍待站长决定是否调整；`errors-in-console` 对应未登录 `/v1/me` 的预期 401。

### 6. 尚未验证或仍缺项

- 本轮复核了 `/auth/github/start` 302 与既有账号验证记录；带 GitHub 授权回调的已登录端到端流程需人工授权后再走一遍。
- 生产仍无真实竞猜题目，下注、撤销、结算、点评与管理员完整流程未做真实端到端验证。
- 全站无 `og:image`；Accessibility 对比度未达 AA；文章模板仅 3 篇活动帖有真实样本，快报、教程、避坑模板仍无样本。
- 本轮未 `git commit`、未 `git push`；Pages 与 Worker 为直接部署当前工作树构建/产物。

### 7. 证据文件

全部位于 [`audit-artifacts/home-rework-2026-12-21/`](./audit-artifacts/home-rework-2026-12-21/)：

- 全量脚本与报告：`verify-production-full.mjs`、`prod-final-checks.json`；截图 `prod-final-desktop-full.png`、`prod-final-mobile-viewport.png`、`prod-final-mobile-full.png`、`prod-final-search.png`、`prod-final-article.png`。
- CORS 修复后脚本与报告：`verify-production-postfix.mjs`、`prod-postfix-checks.json`；截图 `prod-postfix-apex-full.png`、`prod-postfix-www-full.png`。
- Lighthouse 报告：`prod-lighthouse-mobile.report.json/.html`、`prod-lighthouse-mobile-run2.report.json/.html`、`prod-lighthouse-mobile-run3.report.json`、`prod-lighthouse-desktop.report.json/.html`、`prod-lighthouse-desktop-run2.report.json/.html`、`prod-lighthouse-desktop-run3.report.json`。
