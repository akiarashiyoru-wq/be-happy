/**
 * 全站信息配置 —— 部署后只需要改这个文件。
 * 每一项后面标了 [必填] / [选填]，对应交付清单里的编号。
 */

export interface SocialLink {
  label: string;
  href: string;
}

export const site = {
  /** [必填] 浏览器标签页和页头显示的站点名 */
  title: 'Be Happy',

  /** [必填] 首页大标题下的一句话，10~30 字 */
  tagline: '记录代码、生活，和一点不务正业的快乐。',

  /** [必填] 站点描述，用于 SEO / RSS / 分享卡片，50~160 字 */
  description:
    'Be Happy 是一个用 Astro 构建、部署在 Cloudflare Pages 上的个人博客，记录技术笔记与日常。',

  /** [必填] 作者署名，出现在文章页、页脚和 RSS */
  author: 'YOUR NAME',

  /** [选填] 公开邮箱，留空则不显示在页脚 */
  email: 'you@example.com',

  /** [必填] 线上地址，末尾不要斜杠。绑定自定义域名后改成自己的域名 */
  url: 'https://be-happy-6ne.pages.dev',

  /**
   * [必填] 站点语言：zh-CN / zh-TW / en / ja ...
   * 同时影响日期格式和 <html lang>
   */
  lang: 'zh-CN',

  /** [选填] 页脚版权行；{year} 会自动替换成当前年份，{author} 替换成上面的作者名 */
  copyright: '© {year} {author}. 保留所有权利。',

  /** [必填] 顶部导航，按顺序显示 */
  nav: [
    { label: '首页', href: '/' },
    { label: '文章', href: '/blog' },
    { label: '标签', href: '/tags' },
    { label: '关于', href: '/about' },
  ] as { label: string; href: string }[],

  /** [选填] 社交链接，显示在页脚；不需要的整行删掉即可 */
  social: [
    { label: 'GitHub', href: 'https://github.com/YOUR_GITHUB_USERNAME' },
    { label: 'X', href: 'https://x.com/YOUR_HANDLE' },
    { label: 'RSS', href: '/rss.xml' },
  ] as SocialLink[],

  /** [选填] 首页每页显示的最新文章数量 */
  homePostCount: 5,
};

export type Site = typeof site;
