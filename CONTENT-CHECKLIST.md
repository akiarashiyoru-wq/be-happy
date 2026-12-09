# 上线清单

站点已经部署好了，部署相关的信息我替你填在下面。剩下的按编号改文件、填你自己的内容，然后 push 就会自动上线。

## 0. 部署现状（已完成，不用动）

| 项                     | 值                                                                  |
| ---------------------- | ------------------------------------------------------------------- |
| 线上地址（默认域名）   | https://be-happy-6ne.pages.dev                                      |
| GitHub 仓库            | https://github.com/akiarashiyoru-wq/be-happy （Public）             |
| Cloudflare Pages 项目  | `be-happy`                                                          |
| 部署方式               | Pages Git 集成：push 到 `main` 自动构建                             |
| 构建配置               | 预设 Astro / `npm run build` / 输出 `dist`                          |
| 线上地址（自定义域名） | https://soofun.icu ／ https://www.soofun.icu（2026-12-09 实测 200） |
| 自定义域名             | soofun.icu + www，已绑定 Pages 项目并验证通过（见 F 节）            |
| 剩余可选项             | 公开邮箱（留空即不显示）、社交链接（占位地址已自动过滤）            |

下面「状态」列里，`已填` 是当前值，可以直接用也可以改；`待填` 需要你替换。

## A. 博客信息 → `src/site.config.ts`

| #   | 字段                       | 状态                      | 说明                                                                                 |
| --- | -------------------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| 1   | `title` **[必填]**         | 已填 `老登开心点`         | 站点名，显示在页头、浏览器标签                                                       |
| 2   | `tagline` **[必填]**       | 已填                      | 首页大标题，一句话，10~30 字                                                         |
| 3   | `description` **[必填]**   | 已填（约 80 字）          | 站点描述，用于 SEO / RSS，50~160 字                                                  |
| 4   | `author` **[必填]**        | 已填 `老登`               | 作者署名                                                                             |
| 5   | `email` **[选填]**         | 已留空 `'`                | 想公开就填；留空时页脚和结构化数据都不输出                                           |
| 6   | `url` **[必填]**           | 已填 `https://soofun.icu` | 已切到自定义域名，末尾不带 `/`                                                       |
| 7   | `lang` **[必填]**          | 已填 `zh-CN`              | 站点语言，影响日期格式                                                               |
| 8   | `copyright` **[选填]**     | 已填                      | 页脚版权行，`{year}` `{author}` 自动替换                                             |
| 9   | `nav` **[必填]**           | 已填                      | 顶部导航，默认四项可直接用                                                           |
| 10  | `social` **[选填]**        | 待填真实地址              | 把 `YOUR_GITHUB_USERNAME` / `YOUR_HANDLE` 换成自己的；占位地址会自动隐藏，不用的删行 |
| 11  | `homePostCount` **[选填]** | 已填 `5`                  | 首页显示篇数                                                                         |

## B. 占位内容

| #   | 位置                            | 要改什么                                                                                                            |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 12  | `src/pages/about.astro`         | 已成稿：简介 + 本站说明，署名/邮箱读取 `site.config`；想改措辞直接编辑此文件                                        |
| 13  | `public/favicon.svg`            | 想换图标就替换这个文件，保持文件名不变                                                                              |
| 14  | 示例文章（已删除）              | 2026-12-09 删掉了 `hello-world` / `astro-cloudflare-github` / `write-with-markdown`，需要时从 commit `01d53e4` 取回 |
| 15  | `src/content/blog/_template.md` | 新文章模板，自带 `draft: true`（不会出现在站点上）；复制改名后把 `draft` 改成 `false`                               |

## C. 部署信息（已定，供核对）

| #   | 项目                    | 值 / 说明                                                       |
| --- | ----------------------- | --------------------------------------------------------------- |
| 17  | GitHub 用户名 + 仓库名  | 已建：`akiarashiyoru-wq/be-happy`，Public                       |
| 18  | Cloudflare 账号         | 已在 `akiarashiyoru@gmail.com` 下完成部署                       |
| 19  | Cloudflare Pages 项目名 | `be-happy`，默认域名 `https://be-happy-6ne.pages.dev`           |
| 20  | 自定义域名 **[选填]**   | 已用 `soofun.icu`：zone 已激活、已绑定 Pages、实测 200，见 F 节 |
| 21  | `CLOUDFLARE_API_TOKEN`  | 仅 GitHub Actions 方式需要；当前用 Git 集成，不用填             |
| 22  | `CLOUDFLARE_ACCOUNT_ID` | 同上，不用填                                                    |

## D. 填完自检

- [ ] `npm run build` 无报错
- [ ] 首页标题、页脚、关于页里没有 `YOUR NAME` / `you@example.com` 残留
- [ ] `src/site.config.ts` 的 `url` 和实际访问地址一致
- [ ] 没有把密钥写进仓库（`.env` 已在 `.gitignore` 里）

## E. 填完怎么发布

在仓库目录（`E:\_project\be happy`）执行：

```powershell
git add -A
git commit -m "填写站点信息"
git push
```

约 1 分钟后自动上线。改了 `src/site.config.ts`、`about.astro`、favicon 都要走这一步，否则线上不变。

## F. 自定义域名 soofun.icu（已完成）

2026-12-09 已完成全流程，`https://soofun.icu` 与 `https://www.soofun.icu` 均实测 200，证书由 Cloudflare 自动签发，`www` 与根域都挂在同一个 Pages 项目上。下面的信息留档，以后换域名或迁移时对照。

| 项              | 值                                                           |
| --------------- | ------------------------------------------------------------ |
| Cloudflare zone | `soofun.icu`（Free，状态：活动 / Active）                    |
| Cloudflare NS   | `viddy.ns.cloudflare.com` / `virginia.ns.cloudflare.com`     |
| DNS 记录        | 根域与 `www` 均为 CNAME → `be-happy-6ne.pages.dev`（已代理） |
| Pages 自定义域  | `soofun.icu`、`www.soofun.icu`，状态均 active                |
| SSL             | Cloudflare Universal SSL 自动签发，无需手动续期              |

统一跳转：未加。根域与 `www` 各自出站，不做 301（2026-12-09 决定）。

已验证项：

- 首页 200，标题 `老登开心点 · 老登的奇妙冒险，向一事无成的三十岁致以崇高的敬意。`
- `/robots.txt` 与 `/sitemap-0.xml` 中所有地址均为 `https://soofun.icu/...`
- `src/site.config.ts` 的 `url` 已是 `https://soofun.icu`

以后如果换域名，只需：在 Cloudflare 新增 zone 并把 Registrar 的 NS 指过去 → zone 激活后到 Pages 项目的「自定义域」加新域名 → 改 `src/site.config.ts` 的 `url` 和 `public/robots.txt` 的 Sitemap 行 → push。

## G. SEO（已完成）

| 项                            | 状态                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| canonical / OG / Twitter Card | 每页自动生成，路径统一带尾斜杠                                                                              |
| 结构化数据                    | WebSite、Person、BlogPosting、CollectionPage、BreadcrumbList；空列表不再输出空 ItemList（`src/lib/seo.ts`） |
| 分享卡片                      | `public/og.png`，1200×630，换图保持文件名                                                                   |
| sitemap                       | 构建时生成 `/sitemap-index.xml`，已排除 404                                                                 |
| robots.txt                    | `Allow: /`，指向 sitemap 绝对地址                                                                           |
| 缓存与安全头                  | `public/_headers`：`/_astro/*` 一年 immutable，nosniff、Referrer-Policy、HSTS、Permissions-Policy           |
| 站点验证                      | Google Search Console（网域属性）与 Bing Webmaster Tools 均已验证，sitemap 已提交                           |

SEO 不需要额外填表；以后每篇文章把 frontmatter 的 `description` 写清楚即可。
