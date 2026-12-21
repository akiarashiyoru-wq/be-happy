# 老登开心点一期实施进度

更新日期为 2026-12-21。当前工作树位于 `E:\aws\be-happy`。返工后的前端已部署到生产 `soofun.icu`，Cloudflare Pages 当前 Production/main 版本为 `3237febe`，版本专属地址为 [https://3237febe.be-happy-6ne.pages.dev/](https://3237febe.be-happy-6ne.pages.dev/)。上线复验发现并修复 `www.soofun.icu` 的 CORS 未放行，生产 Worker 当前版本为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`；修复后 apex/www 页面数据、23 条页面路由（1440/390）、刷新 5 次一致性与交互均复测通过。当前 0 个在册中转站、0 个竞猜题，页面显示真实空状态。管理员仍为 `akiarashiyoru-wq`，300 初始积分保留。详见 [`ACCEPTANCE.md`](./ACCEPTANCE.md)。

## 已完成

- Astro 内容站已实现首页、分类、文章模板、归档、Pagefind 搜索、RSS、关于规则、市场、竞猜、登录、账号、后台和 404 路由。当前已上线 3 篇活动帖；大盘、竞猜等无数据区域按真实空状态呈现。
- 首页视觉令牌、响应式布局、六项移动底栏和深浅主题已实现。样式与附件首页小样可对照，演示内容未作为真实数据复制。
- Worker、D1 schema 与 migration 已实现。支持 OAuth 入口、用户资料、积分流水、收藏、下注撤销、竞猜结算、排行榜、点评、手工核实和后台写操作。
- Pages 和 Worker 已部署到生产环境：生产 Pages 当前版本 `3237febe`，生产 Worker 当前版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`，健康检查、生产 D1 迁移和自定义域均已核验正常。
- SEO 已补齐 Open Graph、Twitter Card、BlogPosting、BreadcrumbList、sitemap 等；上线复验 26 项 HTTP/SEO 通过，`og:image` 仍缺。首页 Lighthouse 预览/本地基线为 Performance 100；生产域 6 次复测受本机网络路径影响波动（移动 86/84/84，桌面 72/100/71），Accessibility 96、Best Practices 96、SEO 100 稳定。
- 新账号初始积分 300 已保留。

## 当前状态与尚未完成

- `soofun.icu` 和 `www.soofun.icu` 已通过 Cloudflare DNS 指向 `be-happy-6ne.pages.dev`，Pages 控制台显示自定义域活动且 SSL 已启用，两个入口均返回新版首页 HTTP 200。
- 生产 GitHub OAuth App「老登开心点」已创建，Client ID 与 Secret 已在 Cloudflare 生产 Worker 中保存为加密配置。`/auth/github/start` 已跳转到正确 GitHub 授权页。一次性 Secret 曝光后已轮换并撤销曝光及未使用的 Secret，值未写入仓库。
- 当前已验证的生产 OAuth 账号为 `akiarashiyoru-wq`，管理员配置已调整为同一账号。生产 D1 角色已核验为 `admin`，`/admin/` 曾实测显示“已验证站长会话”；Worker 当前版本 `9dbe3ff0-0b2c-4f02-b184-296180583f4b` 的 `/auth/github/start` 返回 302 正常。
- OAuth 授权回调已抵达生产 `/account/`，生产账户 API 已连通，账号 `akiarashiyoru-wq` 与 300 初始积分流水已实测。下注、撤销、管理员结算、点评提交和限频仍未完成真实端到端测试，生产当前没有竞猜题目。
- 视觉截图覆盖当前 23 条代表路由；首页有附件小样，其余页面没有一一对应小样。3 篇活动帖已上线并截图验证，快报、教程、避坑三套文章模板仍无真实样本。
- 自动采集与 Cron、签到、称号、投稿申诉、推广点击统计仍未实现。

## 证据位置

截图、首页样例截图、Lighthouse JSON 和移动布局测量分布在 `audit-artifacts/preview-2026-12-20/`、`audit-artifacts/production-redesign-2026-12-21/` 与 `audit-artifacts/home-rework-2026-12-21/`；最新上线复验证据位于 `audit-artifacts/home-rework-2026-12-21/`。详细 URL、测量值、差异记录与剩余验收项见 `ACCEPTANCE.md`。

SEO 逐项核对及第 12 节二期目录、行情、发文授权、模型探针和 AI 工具待办见 `ACCEPTANCE.md`。

## 2026-12-21 文章预览部署

- 将站长提供的 `siliconflow-free-credits.md`、`aliyun-ai-benefit.md`、`workbuddy-free-credits.md` 放入内容集合。三篇正文均与附件逐字比对一致，来源 URL、标题、标签与原推广关系文案保留。字段按 schema 映射，`description` 改用 `summary`，`promo` 改用 `affiliate`，并按入库日期补必需的 `publishedAt`。schema 中 `image` 可选，文章未设置图片。
- schema 要求活动帖提供 `expiresAt`，且不能接受空截止日期。阿里云和 WorkBuddy 附件中的 `2027-12-31` 占位仅存为内部复核值，并以 `deadlineUnannounced: true` 标记。内容 schema transform 将该日期从公开文章数据中剔除，首页和话题流不会据此筛选或显示倒计时，详情页只显示「截止时间以官方为准」。硅基流动按附件保留 `2026-12-31` 活动截止日和倒计时。
- Pages 预览分支 `articles-preview` 已部署，固定预览地址为 [文章预览站](https://articles-preview.be-happy-6ne.pages.dev/)，部署版本为 [41fb6665](https://41fb6665.be-happy-6ne.pages.dev/)。生产域名未改动。
- `npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints。`npm run build` 成功，31 个页面生成，Pagefind 索引 3 篇文章和 805 个词。
- 部署后用桌面 Edge 和 390px 移动视口复测。首页显示 3 篇，羊毛分类 2 篇，云主机分类 1 篇，其余分类均为 0 篇。分别用「认证专享礼」「自动扣费」「日常活动」搜索，三次各返回对应文章一条。sitemap、全站 RSS、羊毛 RSS、云主机 RSS 均含对应 URL 且返回 HTTP 200。
- 文章详情实测来源链接、活动信息卡和推广披露正常。硅基流动显示 12 月 31 日截止及按日期计算的剩余天数。阿里云和 WorkBuddy 页面无 `2027-12-31` 或倒计时，显示「截止时间以官方为准」。三个来源与推广链接均保留原值。
- 部署截图保存在 [`audit-artifacts/preview-articles-2026-12-21/`](./audit-artifacts/preview-articles-2026-12-21/)，包括 [首页桌面截图](./audit-artifacts/preview-articles-2026-12-21/home-desktop.png)、[首页移动截图](./audit-artifacts/preview-articles-2026-12-21/home-mobile.png)、[硅基流动详情桌面截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-desktop.png)、[硅基流动详情移动截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-mobile.png)。

## 2026-12-21 小样返工本地完成（未部署）

- 完成首页动态区稳定性修复：有已核实未过期活动时头条不再为空；公开 API 失败显示错误与重试，不再静默回退空状态。
- 删除空倒计时和红色破折号占位，统一分类、推广、已核实与剩余天数胶囊；三篇详情补齐真实额度、已核实徽章和明确邀请 CTA。
- 重做六个分类入口与右栏结构，压缩话题流，强化黄黑主色，弱化 0 篇分类，补齐页脚版权与联系方式。
- 重做搜索页卡片和顶栏关键词同步；Pagefind 只索引文章正文。
- 三篇附件只调整 frontmatter 元数据，正文、标题、原始链接和推广披露未改动。阿里云与 WorkBuddy 的占位日期不进入前台展示。
- `npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints。`npm run build` 通过，31 页，Pagefind 索引 3 篇文章、800 词。
- Playwright 本地验收通过。桌面 1440px 与移动 390px 各刷新首页 5 次，头条、统计、错误提示与重试一致；所有被测页面无横向溢出和 `pageerror`。
- 桌面与移动截图共 12 张，位于 [`audit-artifacts/redesign-local-2026-12-21/`](./audit-artifacts/redesign-local-2026-12-21/)。详细逐项结果和小样差异见 `ACCEPTANCE.md` 同名章节。
- 部署前按站长当时指令保持本地状态。随后已按新指令部署到 `articles-preview`，见下一节。

## 2026-12-21 articles-preview 预览部署

- 本轮返工已上传到 Cloudflare Pages 的 `articles-preview` 分支，未推送 `main`，未修改生产域名、DNS 或 Worker。
- 固定预览地址：https://articles-preview.be-happy-6ne.pages.dev/
- 本次部署版本：`51825f32`，版本地址：https://51825f32.be-happy-6ne.pages.dev/
- 预览构建沿用预览环境配置，生成 31 页，Pagefind 索引 3 篇文章、800 词。旧预览 Workers API 当前超时，页面按预期显示明确错误与重试。
- 线上桌面 1440px 与移动 390px 各刷新首页 5 次通过，无横向溢出和页面异常；三篇详情、分类和搜索断言通过。
- 线上截图共 12 张，位于 `audit-artifacts/preview-redesign-2026-12-21/`。生产站 `https://soofun.icu/` 仍为旧版，等待站长线上复验后再决定是否上生产。

## 2026-12-21 生产部署（soofun.icu）

- 部署前预检生产 Workers API：`/v1/market` 与 `/v1/predictions` 均返回 HTTP 200，CORS 允许 `https://soofun.icu`。大盘当前 `listed: 0`、`relays: []`、`index: null`，竞猜当前 `items: []`，均为正常空数据。
- 使用生产 API 环境构建：`npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints；`npm run build` 生成 31 页，Pagefind 索引 3 篇文章、800 词。
- 通过 Wrangler 部署到 Cloudflare Pages 项目 `be-happy` 的 `main` 分支。部署列表确认当前 Production/main 版本为 `4908d038`，版本地址：https://4908d038.be-happy-6ne.pages.dev/ ，生产域名：https://soofun.icu/ 。
- 部署后复核生产首页 HTTP 200、返工结构存在、`data-api-base` 指向生产 Workers，页面无“公开 API 暂时不可用”。桌面 1440px 与移动 390px 各刷新首页 5 次，头条、统计、空状态一致；无横向溢出和 `pageerror`。
- 生产截图共 4 张，位于 [`audit-artifacts/production-redesign-2026-12-21/`](./audit-artifacts/production-redesign-2026-12-21/)：首页桌面/移动与硅基流动详情桌面/移动。截图已等待公开数据进入稳定空状态后再截取。
- 本次为 Wrangler 直接上传构建产物，未执行 `git commit` 或 `git push`。

## 2026-12-21 首页小样逐组件对齐（本地，未部署）

- 按已确认小样完成首页最终对齐层（`editorial.css` 末尾追加，不改旧规则）：顶栏、动态条双轨滚动、行情条、浅绿头条+QA、黄黑统计、话题流 Tab 下划线+行密度、徽章胶囊、右栏四卡、热点浅色封面、分类入口、深色页脚、深浅双通道深色模式、1180/920/640/560/390 响应式。
- 修复三个本轮发现的缺陷：`.tick-view` inline 元素 overflow 失效导致桌面横向溢出；热点第 2/3 张封面被旧深色规则压过；话题流排序只切 hidden 不重排 DOM（置顶/热门等排序此前对用户不可见）。
- 修复 6 处 TS 报错；Tab 改用 `aria-selected`；页脚 h4→h3；移除行情条不匹配的 aria-label。Lighthouse a11y 90→96，整页 Performance 97 / SEO 100。
- 后台新增「文章置顶」表单（`/v1/admin/articles/pin`），未登录实测 403 `admin_required`。
- 本地机械验证全过：刷新 5 次动态区签名一致、Tab/chips/置顶排序、问答切换、深色切换+记忆、文章浏览量回填「阅读 1」、搜索命中正文、1440/390 无横向溢出、六项移动底栏、无红色技术报错。三篇文章 SHA256 与基线一致。
- 截图与「小样|现站」并排对照图存 [`audit-artifacts/home-rework-2026-12-21/`](./audit-artifacts/home-rework-2026-12-21/)，差异逐条记录（热点 3 张 vs 小样 4 张、分类入口为新增区块、右栏为诚实空态、对比度未达 AA 项来自小样配色待用户决策）见 `ACCEPTANCE.md` 同名章节。
- `npm run check` 44 文件 0 errors / 0 warnings / 0 hints。本轮未 commit、未 push、未部署，生产 soofun.icu 未动。

## 2026-12-21 预览站部署（articles-preview）

- 按用户指令将首页对齐成果部署到 Cloudflare Pages 预览：项目 `be-happy`、分支 `articles-preview`，固定地址 https://articles-preview.be-happy-6ne.pages.dev/ ，当前版本 `24e08620`，构建指向预览 API `soofun-api-preview.akiarashiyoru.workers.dev`，`PUBLIC_AUTH_ENABLED=false`。
- 同步部署了预览 Worker `soofun-api-preview`（版本 `479bf3e9`，含 `/v1/market`、`/v1/content-stats`、浏览量、置顶端点）并新建远程预览 D1（旧配置的 database_id 在账号内不存在——旧预览 Worker 位于另一账号 `lwmoonmoe`），`0001_initial` 与 `0002_content_metrics` 迁移已应用。`--keep-vars` 保留控制台密钥。
- 部署中发现并修复客户端兜底缺陷：API 失败时容器因静态文案存在导致 `data-state` 停在 `loading`；catch 现无条件置空态。修复随 `988efb7d` 上线。
- 线上复验通过：动态区 `ready/empty/ready`、刷新 5 次签名一致、1440/390 无横向溢出、六项底栏正常、无红色技术报错（错误只进 console）、详情页无占位死文案；Worker CORS 对 `articles-preview` 来源精确匹配。截图存 `audit-artifacts/home-rework-2026-12-21/preview-*.png`。
- 生产 soofun.icu 与生产 Worker、生产 D1 未动；`GITHUB_REDIRECT_URI` 仍指旧 lwmoonmoe 域名（预览登录停用中，暂不生效）。未 `git commit` / `git push`。

## 2026-12-21 第三轮：线上实测差异逐项修正

- 版式：热点区并入左栏紧跟话题流（间距 22px）、右栏压缩去推广卡，整页无整屏空白；动态条修复 `.tick` 缺 flex 的竖排问题（58→40px）、减速至 64s/88s、空动态停跑马灯不复制同句、删除重复日期行。
- 去重：福利取最近核实 2 条、热点取剩余池（交集实测为空）、紫色推广卡移除；同一文章最多话题+一处推荐。
- 菜单/详情页：详情页左栏分类选中态修复（activeCategory）；站务入口对齐；原则卡按小样；摘要两行截断；阅读数全量回填（含 0）；详情页徽章与列表同体系、信息卡去重（删核实时间行/CTA 存在时删来源行/活动类头部去推广徽章）。
- 细节：QA 问题库人工句式不拼标题；远端统计值骨架屏（CLS 0.167→0），失败解析灰字，无占位跳变；分类页 chips 选中改黑底与全站统一；分类页补右栏；热点封面统一数据表式；「AI益站」更正为官方名「智启AI · 邀新有礼」（aliyun 文章三处，标题与链接未动，新哈希 3E55CBF3…）。
- 页脚：友链「暂未配置」整块删除、邮箱回退文案删除、与分类区间距收紧。
- 验证：check 0/0/0；Lighthouse 96/96/96/100 CLS 0；刷新 5 次签名一致+早期骨架一致；逐组件并排图与全页截图更新于 `audit-artifacts/home-rework-2026-12-21/`；令牌映射表与组件清单见 ACCEPTANCE.md。

## 2026-12-21 第四轮：左菜单逐字还原 + 字号令牌对齐

- 左菜单按小样源码逐字还原：10 项顺序（首页/羊毛HOT/云主机NEW/LLM额度/大盘娱乐+指数行/竞猜娱乐/快报/教程/避坑/归档）、同款 SVG 图标、徽章令牌、14.5px/600 菜单字号；快捷筛选组（8 项）、站务链接（全部竞猜/归档/关于规则/RSS）、rail-note 补齐；导航指数行带涨跌位（真实 API + 骨架防跳变）。
- 原则卡换回小样 6 条原文（标题「本站原则」）；字号全站按令牌对齐（对照表见 ACCEPTANCE.md）；福利首卡标题 16.5→15px 不大于主栏标题。
- 热点栅格 auto-fit（内容不足等宽不塌陷无裁字）；QA 答文三行截断省略号；分类页页头入左栏+右栏去竞猜卡，高度差 491→148px；福利统一 2 条（两页一致）；空态文案收敛。
- 快捷筛选可预置首页排序/标签（`/?tab=soon`、`/?chip=免费额度` 实测可用）；小样中站内不存在的四个筛选项用真实标签替代（缺项如实记录）。
- 验证：check 0/0/0；Lighthouse 94/96/96/100 CLS 0；刷新 5 次一致；并排图与全页截图更新。

## 2026-12-21 上线复验（生产 soofun.icu）

- 复验基线：生产 Pages `3237febe`，生产 Worker `100b9318-190e-4fe7-b7c9-8ac239f32fac`，生产 D1 `soofun-api-production`；预览站 `articles-preview.be-happy-6ne.pages.dev`（`b7daa102`）与预览 Worker `/health` 也复核在线。
- 发现并修复缺陷：`https://www.soofun.icu` 返回 200，但因 `worker/wrangler.production.jsonc` 的 `PUBLIC_ORIGINS` 未包含 www，公开 API 被 CORS 拦截（`states=["empty","empty","empty"]`、12 条 console 错误、4 条 failedRequests）。加入 `https://www.soofun.icu` 后以 `--keep-vars` 重新部署，生产 Worker 版本更新为 `9dbe3ff0-0b2c-4f02-b184-296180583f4b`。
- 修复后复测：apex 与 www 首页均为 `ready/empty/ready`，四项统计与三篇「阅读 1」逐字一致；`consoleErrors=[]`、`pageErrors=[]`、`failedRequests=[]`，仅余未登录 `/v1/me` 预期 401。CORS 对 apex/www 精确回显并带 `Vary: Origin`，未授权来源不放行。
- HTTP/SEO：26 项通过（23 条页面路由含 404 + RSS/sitemap/robots）；全站 title、description、canonical、og:title、twitter、单 h1、JSON-LD 齐全；sitemap 25 URL、RSS 3 条；`og:image` 仍缺。
- API：`/health` ok production；market listed 0；predictions items []；relays []；积分榜 1 人 300 分、胜率榜空；未登录 `/v1/me` 401、置顶管理接口 403；`/auth/github/start` 302 到 GitHub 且参数、state cookie、生产回调正确。
- 浏览器：1440/390 各 23 条路由全部 settled、无横向溢出、无 `pageerror`/failedRequests；首页刷新 5 次签名一致；问答、Tab/chip、深色记忆、搜索、文章 CTA/倒计时、登录链接、未登录账户提示均通过。
- 生产域 Lighthouse 6 次：移动 Performance 86/84/84，桌面 72/100/71；Accessibility 96、Best Practices 96、SEO 100 稳定，CLS 0–0.003，页面 46 KiB。波动随 FCP/LCP 变化，本机探测 TTFB≈0.8 s、TLS≈0.57–0.60 s；快路径桌面 run2 为 0.5 s → 100 分。
- 仍未验证/缺项：本轮未人工重走 GitHub 授权回调；生产无竞猜题，下注/撤销/结算/点评未端到端；全站无 `og:image`；对比度按小样配色尚未达 AA；快报/教程/避坑模板无真实样本。
- 证据：`audit-artifacts/home-rework-2026-12-21/` 下 `verify-production-full.mjs`、`prod-final-checks.json`、`verify-production-postfix.mjs`、`prod-postfix-checks.json`、`prod-final-*.png`、`prod-postfix-*.png` 与 6 份 `prod-lighthouse-*.report.json`。
- 本轮未 `git commit`、未 `git push`；上线复验结论与完整表格见 `ACCEPTANCE.md` 同名章节。
