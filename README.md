# Be Happy

一个 Astro 静态博客，部署在 Cloudflare Pages，代码托管在 GitHub。零服务端、零数据库、零运维，push 即发布。

- 框架：Astro 5（纯静态输出）
- 样式：原生 CSS，支持深浅色主题、响应式
- 内容：Markdown + Content Collections（frontmatter 校验、标签、RSS、sitemap）
- 部署：Cloudflare Pages Git 集成，推送 `main` 自动构建

## 本地运行

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # 产物输出到 dist/
npm run preview    # 本地预览构建产物
npm run check      # 类型 / 语法检查
```

> Windows 上如果构建时报 `EPERM ... AppData\Roaming\astro`，先执行 `$env:ASTRO_TELEMETRY_DISABLED='1'`。

## 首次配置

打开 `src/site.config.ts`，把站点名、作者、描述、邮箱、线上地址、社交链接换成自己的。每一项有 `[必填]` / `[选填]` 注释，完整对照见 [CONTENT-CHECKLIST.md](CONTENT-CHECKLIST.md)。

另外记得：

1. 关于页正文已成稿，想换措辞直接编辑 `src/pages/about.astro`；
2. 绑定自定义域名后，把 `public/robots.txt` 里的 Sitemap 地址和 `src/site.config.ts` 的 `url` 同步改成正式域名；
3. 站点地址必须与实际域名一致，否则 sitemap、canonical、RSS 都是错的。

## 发布

改完内容保存后，在仓库目录执行：

```powershell
git add -A
git commit -m "填写站点信息"
git push
```

Cloudflare 会在 1 分钟左右自动构建并上线。构建日志在 Pages 项目的「部署」页。

只写文章也一样：放进 `src/content/blog/`，push 即可。

## 部署配置（已就绪）

- Cloudflare Pages 项目：`be-happy`
- 默认域名：https://be-happy-6ne.pages.dev
- 生产分支：`main`，自动部署已启用
- 框架预设：Astro，构建命令 `npm run build`，输出目录 `dist`

如果之后要换构建命令或 Node 版本，在 Pages 项目 → 设置 → 构建 / 变量和密钥里改；`.nvmrc` 已固定 Node 22。

### 备选：GitHub Actions

仓库里有 `.github/workflows/ci.yml`：push / PR 到 `main` 会跑 `npm run check` + `npm run build`，只做质量检查，不负责部署（部署仍走 Dashboard 的 Git 集成）。若想改成 Actions 部署：

1. 在 Cloudflare 创建 API Token（模板 `Edit Cloudflare Workers`，权限含 Pages），在仓库 Settings → Secrets and variables → Actions 添加 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`；
2. 新建 `.github/workflows/deploy.yml`，用 `cloudflare/wrangler-action@v3` 执行 `pages deploy dist --project-name=be-happy`；
3. 在 Pages 项目 → 设置 → 构建里断开 Git 连接，避免一次 push 构建两遍。

### 自定义域名

Pages 项目 → **自定义域名** → **设置自定义域名**，按提示添加 CNAME：

```text
soofun.icu  CNAME  be-happy-6ne.pages.dev
```

域名托管在 Cloudflare 时会自动建记录、自动签发证书。绑好后记得改 `src/site.config.ts` 的 `url` 和 `public/robots.txt`。当前 `soofun.icu` 与 `www.soofun.icu` 均已绑定，不做 www 跳转。

## 写作

在 `src/content/blog/` 新建 `.md` 文件，文件名即 URL 路径：

```yaml
---
title: '文章标题'
description: '一句话摘要'
pubDate: 2026-12-09
tags: ['标签']
draft: false # true 不出现在站点里
pinned: false # true 置顶
---
正文……
```

字段说明见 `src/content/blog/_template.md`，复制改名后把 `draft` 改成 `false` 即可发布。

## SEO

站点的 SEO 元数据全部在构建时生成，不需要额外配置：

- `src/layouts/BaseLayout.astro`：`<title>`、description、canonical、robots、Open Graph、Twitter Card、JSON-LD
- `src/lib/seo.ts`：WebSite / Person / BlogPosting / CollectionPage / BreadcrumbList 结构化数据，以及路径归一化
- `public/og.png`：1200×630 分享卡片，换图时保持同名同尺寸即可
- `public/robots.txt`：指向 `sitemap-index.xml`
- `@astrojs/sitemap`：每次构建自动生成 `sitemap-index.xml`，已排除 404\n- `astro.config.ts`：`trailingSlash: 'always'`，页面统一带尾斜杠，`/about` 由 Cloudflare 308 到 `/about/`，canonical 不会出现两个版本
- `public/_headers`：静态资源长缓存与基础安全头

Google Search Console 与 Bing Webmaster Tools 均已验证 `soofun.icu` 并提交 `https://soofun.icu/sitemap-index.xml`。新文章要写 `description`，它会成为搜索结果摘要和分享描述。

## 目录

```text
src/
  site.config.ts        全站信息（唯一需要经常改的配置）
  content.config.ts     文章 frontmatter 校验规则
  content/blog/         Markdown 文章
  layouts/BaseLayout    HTML 骨架、SEO、主题初始化
  components/           页头、页脚、文章列表
  pages/                路由：首页、文章、标签、关于、RSS、404
  lib/                   日期 / 阅读时长 / 排序工具
  styles/global.css     全站样式
public/                 favicon、robots.txt、图片
wrangler.jsonc          Pages 项目配置
```

## 许可

文章内容归作者所有；代码部分可自由取用。
