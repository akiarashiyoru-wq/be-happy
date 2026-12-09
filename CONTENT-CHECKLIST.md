# 上线清单

站点已经部署好了，部署相关的信息我替你填在下面。剩下的按编号改文件、填你自己的内容，然后 push 就会自动上线。

## 0. 部署现状（已完成，不用动）

| 项 | 值 |
| --- | --- |
| 线上地址（默认域名） | https://be-happy-6ne.pages.dev |
| GitHub 仓库 | https://github.com/akiarashiyoru-wq/be-happy （Public） |
| Cloudflare Pages 项目 | `be-happy` |
| 部署方式 | Pages Git 集成：push 到 `main` 自动构建 |
| 构建配置 | 预设 Astro / `npm run build` / 输出 `dist` |
| 自定义域名 | 未绑定（选填，见第 20 项） |
| 仍未替换的占位 | 作者 `YOUR NAME`、邮箱 `you@example.com`、关于页、社交链接 |

下面「状态」列里，`已填` 是当前值，可以直接用也可以改；`待填` 需要你替换。

## A. 博客信息 → `src/site.config.ts`

| # | 字段 | 状态 | 说明 |
| --- | --- | --- | --- |
| 1 | `title` **[必填]** | 已填 `Be Happy` | 站点名，显示在页头、浏览器标签 |
| 2 | `tagline` **[必填]** | 已填 | 首页大标题，一句话，10~30 字 |
| 3 | `description` **[必填]** | 已填 | 站点描述，用于 SEO / RSS，50~160 字 |
| 4 | `author` **[必填]** | 待填 `YOUR NAME` | 作者署名 |
| 5 | `email` **[选填]** | 待填 `you@example.com` | 公开邮箱，留空则页脚不显示 |
| 6 | `url` **[必填]** | 已填 `https://be-happy-6ne.pages.dev` | 绑自定义域名后必须同步改，末尾不带 `/` |
| 7 | `lang` **[必填]** | 已填 `zh-CN` | 站点语言，影响日期格式 |
| 8 | `copyright` **[选填]** | 已填 | 页脚版权行，`{year}` `{author}` 自动替换 |
| 9 | `nav` **[必填]** | 已填 | 顶部导航，默认四项可直接用 |
| 10 | `social` **[选填]** | 待改 | 页脚社交链接，`YOUR_GITHUB_USERNAME` / `YOUR_HANDLE` 换成自己的，不用的删行 |
| 11 | `homePostCount` **[选填]** | 已填 `5` | 首页显示篇数 |

## B. 占位内容

| # | 位置 | 要改什么 |
| --- | --- | --- |
| 12 | `src/pages/about.astro` | 关于页正文，把 `YOUR NAME`、`you@example.com` 换成自己的 |
| 13 | `public/favicon.svg` | 想换图标就替换这个文件，保持文件名不变 |
| 14 | `src/content/blog/hello-world.md` | 示例文章，可改可删 |
| 15 | `src/content/blog/astro-cloudflare-github.md` | 部署说明文章，可保留 |
| 16 | `src/content/blog/write-with-markdown.md` | 写作速查，可保留 |

## C. 部署信息（已定，供核对）

| # | 项目 | 值 / 说明 |
| --- | --- | --- |
| 17 | GitHub 用户名 + 仓库名 | 已建：`akiarashiyoru-wq/be-happy`，Public |
| 18 | Cloudflare 账号 | 已在 `akiarashiyoru@gmail.com` 下完成部署 |
| 19 | Cloudflare Pages 项目名 | `be-happy`，默认域名 `https://be-happy-6ne.pages.dev` |
| 20 | 自定义域名 **[选填]** | 有就在 Pages 项目 → 自定义域名里绑定，再改第 6 项和 `public/robots.txt` |
| 21 | `CLOUDFLARE_API_TOKEN` | 仅 GitHub Actions 方式需要；当前用 Git 集成，不用填 |
| 22 | `CLOUDFLARE_ACCOUNT_ID` | 同上，不用填 |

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
