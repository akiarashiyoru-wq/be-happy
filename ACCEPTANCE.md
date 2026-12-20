# 老登开心点部署与验收记录

更新日期为 2026-12-20。审计修复已发布到预览，生产 Pages、Worker 与独立 D1 已创建并部署。当前生产 Pages 预览地址可访问，但 soofun.icu 尚未绑定到新项目，域名仍由旧站点响应。生产 OAuth Secrets 尚未配置，所以登录与账号流程未开放。本记录不代表一期全部验收通过。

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

## 验收状态

| 验收项 | 状态 | 证据或缺项 |
| --- | --- | --- |
| 预览 Pages 与 Worker | 通过 | 首页和 Worker 健康检查在线返回 200 |
| 独立预览 D1 与 migration | 通过 | 远程 migration 查询无待执行 migration，D1 ID 见上表 |
| SEO 基础元数据 | 通过 | 页面 layout 输出 title、description、canonical 与 JSON-LD，预览 sitemap 和 robots 可访问 |
| GitHub OAuth 与管理员登录 | 未完成 | Cloudflare `wrangler secret list` 实测为空。GitHub CLI 当前有效登录账号已通过 GitHub API 验证为 `soramoe`，与 `ADMIN_GITHUB_LOGIN` 配置一致。OAuth App Client ID 与 Secret 尚未创建/配置，故 OAuth start 仍不可用 |
| 登录至点评完整端到端 | 未完成 | OAuth 尚不可用，未创建或伪造远程测试会话，故无法通过真实 Worker HTTP 流程完成 |
| 首页 Lighthouse 移动端 | 通过 | Performance 100、Accessibility 96、Best Practices 100、SEO 100 |
| 首页 Lighthouse 桌面端 | 通过 | Performance 100、Accessibility 96、Best Practices 100、SEO 100 |
| 390px 移动布局 | 待复测 | 本轮增加首页分类入口和排行榜/空状态元素，需在预览部署后重新生成截图与溢出检查 |
| 小样视觉逐页对照 | 部分完成 | 附件只提供首页 HTML 小样，只有首页能直接对照。其余路由没有对应小样页面 |
| 四种文章模板截图 | 未完成 | 当前没有真实文章，详情页路由没有可供截图的文章样本 |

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
| Pages 项目 | `be-happy-production`，部署地址为 [最新部署](https://64156c6b.be-happy-production.pages.dev/) 和 [稳定 Pages 地址](https://be-happy-production.pages.dev/) |
| 生产构建 | canonical、sitemap 和 robots 使用 `https://soofun.icu/`，前端 API 指向生产 Worker，GitHub 登录保持关闭 |
| Worker API | [https://soofun-api-production.lwmoonmoe.workers.dev](https://soofun-api-production.lwmoonmoe.workers.dev)，健康检查返回 `ok: true` 且 environment 为 `production` |
| 生产 D1 | `soofun-api-production`，ID `ae0f052c-4a0c-4fa9-ba41-bf6958e2013d`，独立于预览库 |
| Migration | `0001_initial.sql` 已远程应用，后续 migration 查询返回无待执行项 |
| 自定义域名 | 尚未绑定。Cloudflare Pages 项目列表只显示 `be-happy-production.pages.dev`，没有 `soofun.icu` |
| 现有生产站 | `https://soofun.icu/` 仍返回 HTTP 200，响应 `Last-Modified` 为 2026-12-19 02:31:32 GMT，说明旧站响应未切换 |
| 授权范围 | Wrangler 当前账户为 `lwmoonmoe@gmail.com`，可见项目没有历史生产项目，Token scope 只有 `zone:read`，没有 DNS 写入权限 |
| OAuth | 生产 Worker Secrets 返回空数组，GitHub OAuth 登录未启用 |

生产资源配置保存在 [`worker/wrangler.production.jsonc`](./worker/wrangler.production.jsonc)。本次没有复用预览 Worker 或预览 D1。`be-happy-production.pages.dev` 已独立发布并返回 HTTP 200。`soofun.icu` 仍由既有服务响应。当前 Cloudflare 授权缺少管理生产 Zone DNS 所需的写入能力，且可见 Pages 项目列表没有现有生产项目，因此没有尝试覆盖原站 DNS 或把预览项目绑定为生产站。

继续切换域名需要使用管理 `soofun.icu` DNS Zone 的 Cloudflare 账户，并授予 Pages 项目管理及 DNS 记录编辑权限。绑定前需核对该 Zone 当前记录和现站项目归属，再将域名指向 `be-happy-production.pages.dev`。当前生产 Worker 的 OAuth Secrets 也需通过安全方式配置后才能开放登录。

## OAuth 与账户测试

OAuth 需要的 `GITHUB_CLIENT_ID` 和 `GITHUB_CLIENT_SECRET` 不存在于 Worker Secrets。远程 `wrangler secret list` 返回空数组。当前 GitHub OAuth App 尚未关联到 Worker，因此 OAuth 登录仍未配置。密钥没有写入仓库、前端构建产物或本地示例配置。

`worker/wrangler.jsonc` 中的 `ADMIN_GITHUB_LOGIN` 为 `soramoe`，已通过当前有效的 GitHub CLI 登录与 `gh api user` 验证为当前账号。身份核验通过，但不代表 OAuth 登录已成功。

生产 GitHub OAuth App 的回调地址应设置为 `https://soofun-api-production.lwmoonmoe.workers.dev/auth/github/callback`。预览环境如需单独测试，应使用独立 OAuth App 和回调地址 `https://soofun-api-preview.lwmoonmoe.workers.dev/auth/github/callback`。

创建或确认生产 OAuth App 后，将 Client ID 与 Client Secret 直接写入生产 Worker Secrets。Secret 不应通过聊天发送，也不应写入仓库。配置完成后才可创建隔离测试账号并记录登录、300 初始积分、下注、截止前撤销、管理员结算、点评提交与限频响应。当前没有对远程 D1 人工插入测试用户或会话。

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
