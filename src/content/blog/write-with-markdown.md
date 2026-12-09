---
title: '写作速查：Markdown 与 frontmatter'
description: '这个博客支持的全部写作语法：文章元信息、标题、代码块、引用、表格、图片和标签。'
pubDate: 2026-12-08
tags: ['写作', 'Markdown']
---

这篇文章是留给未来的自己的速查表。写新文章时复制下面的 frontmatter 即可。

## Frontmatter

```yaml
---
title: '文章标题'
description: '一句话摘要，会显示在列表和 RSS 里'
pubDate: 2026-12-08
updatedDate: 2026-12-09 # 可选
tags: ['标签一', '标签二']
draft: false # true 时不会出现在任何页面
pinned: false # true 时置顶到列表最前
---
```

## 正文语法

### 标题

用 `##` 到 `####`。`#` 一级标题保留给页面本身，正文里不要用。

### 强调与链接

_斜体_、**粗体**、`行内代码`，以及 [链接](https://astro.build)。

### 代码块

````markdown
```ts
export function greet(name: string): string {
  return `hello, ${name}`;
}
```
````

渲染效果：

```ts
export function greet(name: string): string {
  return `hello, ${name}`;
}
```

### 引用

> 把复杂的事情做简单，把简单的事情做对。
>
> —— 某个忘了出处的工程师

### 表格

| 语法                     | 作用 |
| ------------------------ | ---- |
| `**文字**`               | 加粗 |
| `[文字](url)`            | 链接 |
| `![说明](/images/a.png)` | 图片 |

### 图片

把图片放进 `public/images/`，然后用绝对路径引用：

```markdown
![海边](/images/sea.jpg)
```

### 分隔线

---

## 标签

frontmatter 里的每个标签会自动生成一个 `/tags/<标签>/` 页面，也会出现在文章底部。标签名支持中文。
