# jindu.md — soofun.icu 首页小样返工进度交接

更新时间：2026-12-21（本地，未提交、未推送、未部署）
工作区：`E:\aws\be-happy`（branch: main）
接手 AI 先读本文件与《小样 HTML》和现有源码，再继续，不要从零开始。

---

## 1. 当前任务

按已确认小样（`C:\Users\14055\Downloads\soofun-icu-shou-ye-xiao-yang.html`）逐组件返工首页，对齐结构、尺寸、配色、密度和交互。数据必须真实，无数据时显示紧凑灰色诚实空状态，不得在前台出现红色技术报错（「公开 API 暂时不可用」等一律删除，错误只进 console）。

本轮交付边界：只做本地修改、构建、验证和截图。**不 commit、不 push、不部署、不动生产域名 soofun.icu**。截图与验收记录更新 `ACCEPTANCE.md` / `PROGRESS.md`。

验收要求（用户原话摘要）：

- 1440px 桌面整页截图、390px 移动整页截图、390×844 含固定六项底栏截图。
- 动态条/头条/统计/话题流/右栏三卡/热点/分类入口/页脚，每项生成「小样 | 现站」并排图，差异逐条说明。
- 首页刷新 5 次动态区一致（头条、竞猜、热门、统计不得刷新后变空或自相矛盾）。
- 三篇文章内容哈希不变（基线见 §6）。
- 逐项落实用户 P0/P1 清单（见 §7 完整清单）。

## 2. 已完成（本轮，代码已改但尚未构建验证）

### src/lib/editorial-client.ts（1258 行，客户端全部逻辑）

已重写 TopicFeed 控制（文件前 130 行）：

- 排序修复：`Date.parse()` 解析 expires/verified/published，不再用 `Number(ISO)` 得到 NaN。
- 置顶优先：`data-pinned === 'true'` 置顶排最前；hot 按 `data-views` 降序；soon 按 expires 升序；verified 按 verifiedAt 降序；latest 按 published 降序。
- Tab 点击更新 `class="on"`、`aria-pressed`、`aria-selected`，并移动 `.tab-ink`（宽度+位移）；resize 时重新对齐。
- chips 点击更新 `class="on"` 与 `aria-pressed`。
- 结果数显示「共 N 条」；分页保留。
- 监听 `soofun:content-stats` 事件重新渲染（供内容统计回填后排序置顶/热门）。

已重写公开数据层（约 189–638 行）：

- 拆成 4 个独立 loader：`loadMarket()`、`loadPredictions()`、`loadContentStats()`、`loadMe()`，各自 try/catch，失败只 `console.error`，互不覆盖；60 秒可见时自动重试；首次失败给中性灰空状态（`暂无行情 · 稍后自动重试` / `暂无进行中的竞猜` 等），**无红色报错**。
- `loadMarket()`：更新老登指数、24h 涨跌、在册数、预警数、昨日环比（无昨日数据灰字「较昨日 —」）、导航迷你指数、`[data-market-updated]`；重建行情条 `[data-market-strip]`（逐币 chip：代码+价格+涨跌+mini sparkline，无样本显示灰字「暂无行情」）；重建大盘页表格 `[data-market-rows]`；重建右栏中转站状态 `[data-home-status]`（`.relay-row` 结构：站名+状态徽章、status_fact 说明、sparkline、最近核实时间、存活天数，样本 <2 画灰「—」不画假线）；重建动态条第二轨 `[data-activity-track]`（真实 activity，状态词 `.ok` 绿字 + `displayTime` 时分，无动态保留诚实文案），更新 `[data-activity-time]`。
- `loadPredictions()`：重建 `[data-home-prediction]` / `[data-market-bets]`，开题显示标题+截止+奖池，无题显示「暂无进行中的竞猜」并给 `[data-prediction-card]` 加 `is-empty`。
- `loadContentStats()`：`/v1/content-stats?ids=...` 回填每张话题卡的 `data-views`、`data-pinned`、阅读数文本、置顶徽章，然后 dispatch `soofun:content-stats`。
- `loadMe()`：`/v1/me` 401 视为未登录不报错；登录成功把顶栏 `[data-auth-link]` 改为用户名并指向 `/account/`，加 `logged-in` 类。
- 文章页加载后自动 POST 一次 `/v1/articles/:id/view`（sessionStorage 去重，失败静默）产生真实阅读量。
- 问答切换：`[data-qa-card]` 内 `[data-qa-slide]` + `[data-qa-next]` 点击轮换。

注意：`editorial-client.ts` 之后仍有账号页 `[data-account]`、竞猜、点评等逻辑，**全部保留，不要删**。

### 组件改动

- `src/components/Topic.astro`：`[data-topic-views]` 初始 `hidden`（不再默认显示「阅读 —」），API 回填后才显示真实阅读数。
- `src/components/TopicFeed.astro`：初始「最新」Tab 加 `class="on"` + `aria-selected="true"`；「全部」chip 加 `class="on"`。
- `src/layouts/BaseLayout.astro`：Logo 改为小样结构（`.brand-name`：黄底「老登」+「开心点」+ `.wm-dot`；`.brand-domain`：SOOFUN.ICU 等宽小字）。顶栏 `[data-auth-link]` 保持 class `top-login`（CSS 层做黑色胶囊）。
- `src/pages/index.astro`：行情条初始文案改为灰字「暂无行情」；统计卡「在册中转站/观察与预警」初始 `—` 红占位改为灰字「暂无」（去掉 `is-pending`）。

### 未改但已确认可用

- Worker 已实现：`GET /v1/market`、`GET /v1/content-stats?ids=`、`POST /v1/articles/:id/view`、`GET /v1/predictions`、`GET /v1/me`、`GET /v1/leaderboard?type=`、`POST /v1/admin/articles/pin`（worker/src/index.ts:1182–1211，body `{articleId, action: pin|unpin, reason}`）。
- 迁移文件 `worker/migrations/0002_content_metrics.sql` 已存在（article_views / article_metrics）。

## 3. 下一步（按序执行）

1. **编译验证**：`cd E:\aws\be-happy; npm run check`，修 `editorial-client.ts` 的 TS 报错（类型/引号/换行问题），再 `npm run build`。
2. **补后台置顶表单** `src/pages/admin/index.astro`：目前没有 pin 表单与提交分支。加 `<h2>文章置顶</h2>` 表单（slug / action select pin|unpin / 原因 textarea minlength=4），后台脚本 `if (form.dataset.adminAction === 'pin')` 走 `/v1/admin/articles/pin`。参照现有表单样式与提交逻辑。
3. **CSS 最终对齐层**：在 `src/styles/editorial.css`（现 127 行，压缩+覆盖）**末尾追加**「首页最终对齐层」，不回头改旧规则以免破坏文章/大盘页。必须覆盖：
   - `.side-prediction.is-empty { display:none }` → 显示紧凑空状态
   - `.cloud-promo` 浅紫 `#EFF0FE` 边框 `#DCDFF8`（现被 #fff9e6 覆盖）
   - `.footer { display:flex }` → `display:block`，背景 `#14161A`
   - `.ticker { grid-template-columns:1fr 1fr }` → `1.25fr 1fr` + 滚动轨道 `.tick-track`（44s / 62s、边缘渐隐、hover 暂停）
   - `.topic { display:grid }` → `display:flex` 行、行高压缩、摘要一行截断、元信息 12px
   - `.headline` 浅绿 `#EDF5F0` 边框 `#DCEEE6`；`.qa` 白卡 `#E3EDE7` 边框
   - `.hot-cover` 浅色 `#FAFAFB`（现深色 #1a2228）
   - 顶栏：`.topbar-in` max-width 1650px、`.brand-name` 22px/800、`.brand-domain` 10.5px 等宽、搜索框高 40px 金黄边框 `#F5B800` 聚焦 `#D99A00`+浅黄光晕、未登录 `.top-login` 黑色胶囊白字
   - 布局：`.layout` max-width 1650px、`.rail` 195px、`.body-grid` 1fr+340px、间距 18–22px
   - 头条/统计：`.hero` 1.55fr 1fr、`.headline h1` 19px/800、`.stat-v` 23px/800、`.delta` 11.5px 灰字、黄黑主色（统计数字黑/黄，链接蓝收敛）
   - 话题流：`.tabs` 下划线 3px 黄色、`.tab-ink`、chips 12.5px、`.topic` padding 14px 10px、`.avatar` 38px、`.t-title` 15px/700
   - 右栏：`.relay-row`（`.r-name`/`.st` 徽章/`.r-note`/`.spark` 64×24/`.r-check` 86px/`.r-days` 64px）、`.w-first` 蜜桃底 `#FDEBDD`、`.predict-item`
   - 行情条 `.mkt-strip`：flex、`.strip-coin` 左侧边框、`.strip-cta` 黄底黑字
   - 热点 `.hot-grid` 4 列 gap 14px、`.hot-card` min-height 196px（当前只有 3 篇真实文章，显示 3 张，不补第 4 张）
   - 分类入口六张浅色小卡：图标+分类名+篇数+一句话，色相统一黄黑体系，0 篇分类灰字弱化
   - 页脚：`.foot-in` 1.4fr 1fr 1fr、友链区与投稿邮箱展示（无配置保留诚实 fallback）
   - 深色模式：`:root[data-theme=dark]` 与 `@media (prefers-color-scheme: dark)`（深灰底、亮黄保留、无霓虹）
   - 响应式：1180px / 920px / 640px / 560px；390px 无横向溢出；移动端六项底栏（首页/羊毛/快报/云主机/LLM/大盘，选中黄底）+ 安全区 + 页面底部 padding
   - `prefers-reduced-motion`；焦点环可见；徽章统一胶囊（分类/推广/已核实/剩余天数/置顶）
4. **本地联调**（见 §5），修布局与空状态。
5. **交互验证**：刷新 5 次动态区一致；问答「换一个」；Tab/chips/热门/置顶排序；搜索命中正文；深色切换记忆；390px 无横向溢出；三篇文章 SHA256 不变（§6）。
6. **截图**：桌面 1440、移动 390、390×844 底栏、各组件「小样|现站」并排图，存 `audit-artifacts\home-rework-2026-12-21\`。
7. **更新 `ACCEPTANCE.md` 与 `PROGRESS.md`**：如实记录本轮（未 commit/push/deploy），附差异对照表与 Lighthouse。

## 4. 关键设计约束（铁律）

- 不改三篇文章标题、正文、邀请链接与推广披露（基线哈希 §6）。
- 不伪造数据：浏览量/置顶/昨日统计/时分秒/站点状态必须来自真实 API；frontmatter 只有日期时不得补时分；API 有完整时间才显示时分。
- 无数据用紧凑灰字诚实空状态，前台任何区块不得出现红色技术报错；错误只进 console。
- 热点区最多显示真实文章数（当前 3 张），不编第 4 张。
- 友链/投稿邮箱未配置时保留诚实 fallback。
- 初始积分 300、既有账号/竞猜/点评逻辑不动。
- 跑路币为站内健康指数，不上链不可交易；竞猜积分无现金价值——相关文案保留。

## 5. 本地运行与验证命令（PowerShell）

```powershell
cd E:\aws\be-happy
# Worker：先应用本地 D1 迁移，再启动
npx wrangler d1 migrations apply soofun-api-preview --local --config worker/wrangler.jsonc
npx wrangler dev --port 8787 --config worker/wrangler.jsonc

# 另开终端：前端
$env:PUBLIC_API_URL='http://localhost:8787'
npm run dev -- --port 4321

# 构建/类型检查
$env:PUBLIC_API_URL='http://localhost:8787'
npm run check
npm run build
npx wrangler deploy --dry-run --config worker/wrangler.jsonc
```

Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`
CDP 截图脚本参考：`audit-artifacts\production-redesign-2026-12-21\capture-production.mjs`

## 6. 三篇文章 SHA256 基线（不得改变）

```text
src/content/blog/aliyun-ai-benefit.md
A4C1348D7CAF5620E033AFF09272CE29E3D87E0872C061156872CCD4C0494BB3

src/content/blog/siliconflow-free-credits.md
67DB50E25899D99482A494DC4A376FCAA1E39668FF297DDE27ED75B86D4F59BB

src/content/blog/workbuddy-free-credits.md
6EF591E136467F69A2E64095DC1EAAFED26E14BA6237E5290A2379F58C818AD5
```

## 7. 用户 P0/P1 清单（逐项已/待）

P0：动态区刷新一致性（已：独立 loader+重试+灰空态；待：实测 5 次刷新）；文章行孤立灰「—」（已删初始占位+隐藏阅读数；待：核实详情页/统计卡）；详情页信息卡「以原文为准」占位（待核对 `[...slug].astro`，无字段整行不显示）；分类入口六卡浅色小卡（待 CSS）；徽章统一胶囊+阿里云已核实徽章+剩余天数橙胶囊（部分结构已备，待 CSS/详情页核对）；右栏去重（结构已是状态/竞猜/福利/推广，待 CSS 与无数据整卡隐藏）。

P1：话题行密度+真实发布时间（相对日期已有，待 CSS）；黄黑主色（待 CSS）；左栏 0 篇弱化+竞猜并列（EditorialNav 已有入口，待 CSS）；搜索页（search.js 已有改动，待构建核对）；详情页 CTA/删除死文案/相关阅读徽章（待核对 `[...slug].astro`）；页脚年份与联系方式（BaseLayout 已有，待 CSS）。

## 8. 参考材料

```text
小样 HTML：      C:\Users\14055\Downloads\soofun-icu-shou-ye-xiao-yang.html
格式化小样 CSS： E:\aws\_sample_pretty.css
现有 CSS 美化版：E:\aws\_editorial_pretty.css
上一轮本地截图： audit-artifacts\redesign-local-2026-12-21\home-desktop.png
上一轮预览/生产截图：audit-artifacts\preview-redesign-2026-12-21\、audit-artifacts\production-redesign-2026-12-21\
本轮验收目录（建议）：audit-artifacts\home-rework-2026-12-21\
```

## 9. 交接警告

- 工作区有大量**未提交改动**（git status 见上），涉及文章 schema、搜索、SEO、Worker 等上一轮成果。**禁止 reset / checkout / 清理 / 覆盖无关内容**；只追加和定点修改。
- 本轮完成后**不 commit、不 push、不部署、不动生产**，等用户下一指令。
