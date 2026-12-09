# 上线清单

按编号把值填进去。**[必填]** 的项不填，站点会出现空白标题、错误链接或 SEO 问题；**[选填]** 不需要就留空或删行。

## A. 博客信息 → `src/site.config.ts`

| # | 字段 | 说明 | 示例 |
| --- | --- | --- | --- |
| 1 | `title` **[必填]** | 站点名，显示在页头、浏览器标签 | `晚风笔记` |
| 2 | `tagline` **[必填]** | 首页大标题，一句话，10~30 字 | `写点代码，也写点生活。` |
| 3 | `description` **[必填]** | 站点描述，用于 SEO / RSS，50~160 字 | `一个记录技术笔记与日常的个人博客。` |
| 4 | `author` **[必填]** | 作者署名 | `张三` |
| 5 | `email` **[选填]** | 公开邮箱，留空则页脚不显示 | `hi@example.com` |
| 6 | `url` **[必填]** | 线上地址，末尾不带 `/`；绑定域名后改成正式域名 | `https://blog.example.com` |
| 7 | `lang` **[必填]** | 站点语言，影响日期格式 | `zh-CN` / `en` |
| 8 | `copyright` **[选填]** | 页脚版权行，`{year}` `{author}` 自动替换 | `© {year} {author}.` |
| 9 | `nav` **[必填]** | 顶部导航，默认四项可直接用 | — |
| 10 | `social` **[选填]** | 页脚社交链接，不用的删行 | GitHub / X / RSS |
| 11 | `homePostCount` **[选填]** | 首页显示篇数，默认 5 | `5` |

## B. 占位内容

| # | 位置 | 要改什么 |
| --- | --- | --- |
| 12 | `src/pages/about.astro` | 关于页正文，把 `YOUR NAME`、邮箱换成自己的 |
| 13 | `public/favicon.svg` | 想换图标就替换这个文件，保持文件名不变 |
| 14 | `src/content/blog/hello-world.md` | 示例文章，可改可删 |
| 15 | `src/content/blog/astro-cloudflare-github.md` | 部署说明文章，可保留 |
| 16 | `src/content/blog/write-with-markdown.md` | 写作速查，可保留 |

## C. 部署前要准备

| # | 项目 | 说明 |
| --- | --- | --- |
| 17 | GitHub 用户名 + 仓库名 | 仓库建议 **Public**，Private 也能用但 Pages 免费额度限制不同 |
| 18 | Cloudflare 账号 | 已注册即可，需要能进 Dashboard |
| 19 | Cloudflare Pages 项目名 | 决定默认域名 `<项目名>.pages.dev`，只能小写字母、数字、连字符 |
| 20 | 自定义域名 **[选填]** | 有就填，域名可以托管在任意注册商 |
| 21 | `CLOUDFLARE_API_TOKEN` **[仅 Actions 方式]** | Cloudflare → My Profile → API Tokens → 模板 `Edit Cloudflare Workers`，权限加到 Pages |
| 22 | `CLOUDFLARE_ACCOUNT_ID` **[仅 Actions 方式]** | Cloudflare Dashboard 右侧栏的 Account ID |

> 走 **Cloudflare Pages 的 Git 集成**（推荐）就不需要 21、22，也不需要 workflow 文件。

## D. 填完自检

- [ ] `npm run build` 无报错
- [ ] 首页标题、页脚、关于页里没有 `YOUR NAME` / `you@example.com` 残留
- [ ] `src/site.config.ts` 的 `url` 和实际访问地址一致
- [ ] 没有把密钥写进仓库（`.env` 已在 `.gitignore` 里）
