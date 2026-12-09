---
title: '用 Astro + Cloudflare Pages + GitHub 搭一个博客'
description: '从零到上线：Astro 静态站点、GitHub 版本管理、Cloudflare Pages 自动构建，以及自定义域名的完整流程。'
pubDate: 2026-12-05
tags: ['Astro', 'Cloudflare', 'GitHub']
pinned: true
---

这套组合的核心只有一句话：**GitHub 存代码，Cloudflare 每次 push 后自动构建并发布**。没有服务器要维护，没有数据库要备份，成本是零。

## 整体结构

```text
本地编辑 → git push → GitHub → Cloudflare Pages 构建 → 全球 CDN
```

Astro 默认输出纯静态 HTML，所以不需要任何服务端运行时。Cloudflare Pages 直接托管 `dist/` 目录。

## 一、本地开发

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # 产物在 dist/
```

## 二、推送到 GitHub

```bash
git init
git add .
git commit -m "init: astro blog"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

## 三、接入 Cloudflare Pages

1. 打开 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 授权 GitHub，选中刚推送的仓库。
3. 构建设置：

   | 项目                   | 值                                 |
   | ---------------------- | ---------------------------------- |
   | Framework preset       | Astro                              |
   | Build command          | `npm run build`                    |
   | Build output directory | `dist`                             |
   | Node version           | `22`（环境变量 `NODE_VERSION=22`） |

4. 点 **Save and Deploy**，几十秒后就能拿到 `https://<项目名>.pages.dev`。

> 如果仓库里带有 `.github/workflows/deploy.yml`，并且你用的是 Pages 的 Git 集成，建议删掉这个 workflow，避免同一份代码被构建两次。

## 四、绑定自定义域名

在 Pages 项目 → **Custom domains** → **Set up a custom domain**，输入域名后按提示在 DNS 里加一条 CNAME：

```text
blog.example.com  CNAME  <项目名>.pages.dev
```

如果域名本身就托管在 Cloudflare，这一步会自动完成，证书也会自动签发。

## 五、日常写作

```bash
# 新建 src/content/blog/my-post.md，写好 frontmatter
git add .
git commit -m "post: my-post"
git push
```

推上去就完事了。构建日志、回滚、预览环境都在 Cloudflare 面板里。
