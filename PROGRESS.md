# 老登开心点一期实施进度

更新日期为 2026-12-21。当前工作树位于 `E:\aws\be-happy`。生产 Pages 的提交 `dd3dfb6` 已成功部署为 `e71c2d78`，并绑定 `soofun.icu` 与 `www.soofun.icu`。Cloudflare 构建日志已识别生产 `PUBLIC_API_URL` 与 `PUBLIC_AUTH_ENABLED=true`。生产登录页显示 GitHub OAuth 入口，个人中心实测显示已登录账号 `akiarashiyoru-wq` 与 300 初始积分流水。生产 `/v1/predictions` 当前返回空题目列表，大盘登记站点为 0。下注、撤销、结算、点评完整链路暂无法用真实生产数据验证，管理员配置已调整为当前已验证的 OAuth 账号 `akiarashiyoru-wq`。生产 D1 角色为 `admin`，登录 `/admin/` 实测显示“已验证站长会话”，Worker 版本为 `ec061010-96ce-4c76-a908-137d8442c3f9`。详见 [`ACCEPTANCE.md`](./ACCEPTANCE.md)。

## 已完成

- Astro 内容站已实现首页、分类、文章模板、归档、Pagefind 搜索、RSS、关于规则、市场、竞猜、登录、账号、后台和 404 路由。当前仓库没有真实文章或动态样本，空数据按空状态呈现。
- 首页视觉令牌、响应式布局、六项移动底栏和深浅主题已实现。样式与附件首页小样可对照，演示内容未作为真实数据复制。
- Worker、D1 schema 与 migration 已实现。支持 OAuth 入口、用户资料、积分流水、收藏、下注撤销、竞猜结算、排行榜、点评、手工核实和后台写操作。
- Pages 和 Worker 已部署到预览环境，预览 D1 已创建且 `0001_initial.sql` 已应用。公开首页和 Worker 健康检查实测可访问。正确账户 `akiarashiyoru@gmail.com` 中的 Pages 项目 `be-happy` 最新部署 `ca4e39b4`、Worker 健康检查及生产 D1 迁移已核验正常。
- SEO 已补齐 Open Graph、Twitter Card、BlogPosting、BreadcrumbList、图片 alt 与懒加载、sitemap lastmod，并部署到 Pages 预览。首页 Lighthouse 移动端与桌面端 Performance 均为 100。14 条已生成路由在 390px 下无横向溢出。
- 新账号初始积分 300 已保留。

## 尚未完成

- `soofun.icu` 和 `www.soofun.icu` 已通过 Cloudflare DNS 指向 `be-happy-6ne.pages.dev`，Pages 控制台显示自定义域活动且 SSL 已启用，两个入口均返回新版首页 HTTP 200。
- 生产 GitHub OAuth App「老登开心点」已创建，Client ID 与 Secret 已在 Cloudflare 生产 Worker 中保存为加密配置。`/auth/github/start` 已跳转到正确 GitHub 授权页。一次性 Secret 曝光后已轮换并撤销曝光及未使用的 Secret，值未写入仓库。
- 当前已验证的生产 OAuth 账号为 `akiarashiyoru-wq`，管理员配置已调整为同一账号。Worker 版本 `ec061010-96ce-4c76-a908-137d8442c3f9` 已部署，生产 D1 角色已核验为 `admin`，`/admin/` 实测显示“已验证站长会话”。
- OAuth 授权回调已抵达生产 `/account/`，生产账户 API 已连通，账号 `akiarashiyoru-wq` 与 300 初始积分流水已实测。下注、撤销、管理员结算、点评提交和限频仍未完成真实端到端测试，生产当前没有竞猜题目。
- 视觉截图覆盖当前 14 条代表路由，附件只提供首页小样，因此其他页面没有一一对应的小样对照。真实文章为空，四套文章详情模板没有截图验收。
- 自动采集与 Cron、签到、称号、投稿申诉、推广点击统计仍未实现。

## 证据位置

截图、首页样例截图、Lighthouse JSON 和移动布局测量均在 `audit-artifacts/preview-2026-12-20/`。详细 URL、测量值、差异记录与剩余验收项见 `ACCEPTANCE.md`。

SEO 逐项核对及第 12 节二期目录、行情、发文授权、模型探针和 AI 工具待办见 `ACCEPTANCE.md`。

## 2026-12-21 文章预览部署

- 将站长提供的 `siliconflow-free-credits.md`、`aliyun-ai-benefit.md`、`workbuddy-free-credits.md` 放入内容集合。三篇正文均与附件逐字比对一致，来源 URL、标题、标签与原推广关系文案保留。字段按 schema 映射，`description` 改用 `summary`，`promo` 改用 `affiliate`，并按入库日期补必需的 `publishedAt`。schema 中 `image` 可选，文章未设置图片。
- schema 要求活动帖提供 `expiresAt`，且不能接受空截止日期。阿里云和 WorkBuddy 附件中的 `2027-12-31` 占位仅存为内部复核值，并以 `deadlineUnannounced: true` 标记。内容 schema transform 将该日期从公开文章数据中剔除，首页和话题流不会据此筛选或显示倒计时，详情页只显示「截止时间以官方为准」。硅基流动按附件保留 `2026-12-31` 活动截止日和倒计时。
- Pages 预览分支 `articles-preview` 已部署，固定预览地址为 [文章预览站](https://articles-preview.be-happy-6ne.pages.dev/)，部署版本为 [41fb6665](https://41fb6665.be-happy-6ne.pages.dev/)。生产域名未改动。
- `npm run check` 通过，43 个文件 0 errors、0 warnings、0 hints。`npm run build` 成功，31 个页面生成，Pagefind 索引 3 篇文章和 805 个词。
- 部署后用桌面 Edge 和 390px 移动视口复测。首页显示 3 篇，羊毛分类 2 篇，云主机分类 1 篇，其余分类均为 0 篇。分别用「认证专享礼」「自动扣费」「日常活动」搜索，三次各返回对应文章一条。sitemap、全站 RSS、羊毛 RSS、云主机 RSS 均含对应 URL 且返回 HTTP 200。
- 文章详情实测来源链接、活动信息卡和推广披露正常。硅基流动显示 12 月 31 日截止及按日期计算的剩余天数。阿里云和 WorkBuddy 页面无 `2027-12-31` 或倒计时，显示「截止时间以官方为准」。三个来源与推广链接均保留原值。
- 部署截图保存在 [`audit-artifacts/preview-articles-2026-12-21/`](./audit-artifacts/preview-articles-2026-12-21/)，包括 [首页桌面截图](./audit-artifacts/preview-articles-2026-12-21/home-desktop.png)、[首页移动截图](./audit-artifacts/preview-articles-2026-12-21/home-mobile.png)、[硅基流动详情桌面截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-desktop.png)、[硅基流动详情移动截图](./audit-artifacts/preview-articles-2026-12-21/siliconflow-mobile.png)。
