# Be Happy

一个 Astro 静态博客，部署在 Cloudflare Pages，代码托管在 GitHub。零服务端、零数据库、零运维，push 即发布。

- 框架：Astro 5（纯静态输出）
- 样式：原生 CSS，支持深浅色主题、响应式
- 内容：Markdown + Content Collections（frontmatter 校验、标签、RSS、sitemap）
- 部署：Cloudflare Pages（Git 集成或 GitHub Actions）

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

1. 改 `src/pages/about.astro` 的关于页正文；
2. 绑定自定义域名后，把 `public/robots.txt` 里的 Sitemap 地址同步改成正式域名；
3. 站点地址（`site.config.ts` 的 `url`）必须与实际域名一致，否则 sitemap、canonical、RSS 都是错的。

## 部署

### 方式一：Cloudflare Pages Git 集成（推荐）

1. 在 GitHub 建仓库并推送本仓库（见下方）。
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选中仓库。
3. 构建配置：Framework preset `Astro`，Build command `npm run build`，Output directory `dist`，环境变量 `NODE_VERSION=22`。
4. **Save and Deploy**。
5. 如果仓库里有 `.github/workflows/deploy.yml`，删掉它，避免重复构建；仓库里同时留着也不会影响页面，只是同一次 push 会构建两遍。

### 方式二：GitHub Actions

1. 在 Cloudflare 创建 API Token（模板 `Edit Cloudflare Workers`，权限含 Pages），并在仓库 Settings → Secrets and variables → Actions 添加：
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
2. 首次需要先在 Cloudflare 建一个同名 Pages 项目：`be-happy`（或改 workflow 和 `wrangler.jsonc` 里的 `project-name`）。
3. push 到 `main` 即自动构建部署。

### 推送仓库

```bash
git init
git add .
git commit -m "init: astro blog"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main
```

### 自定义域名

Pages 项目 → **Custom domains** → **Set up a custom domain**，按提示添加 CNAME：

```text
blog.example.com  CNAME  <项目名>.pages.dev
```

域名托管在 Cloudflare 时会自动建记录、自动签发证书。

## 写作

在 `src/content/blog/` 新建 `.md` 文件，文件名即 URL 路径：

```yaml
---
title: '文章标题'
description: '一句话摘要'
pubDate: 2026-12-09
tags: ['标签']
draft: false   # true 不出现在站点里
pinned: false  # true 置顶
---

正文……
```

完整语法见站内文章《写作速查：Markdown 与 frontmatter》。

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
.github/workflows/      Actions 部署（可选）
wrangler.jsonc          Pages 项目配置
```

## 许可

文章内容归作者所有；代码部分可自由取用。

