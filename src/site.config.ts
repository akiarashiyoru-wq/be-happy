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
  title: '老登开心点',

  /** [必填] 首页大标题下的一句话，10~30 字 */
  tagline: '老登的奇妙冒险，向一事无成的三十岁致以崇高的敬意。',

  /** [必填] 站点描述，用于 SEO / RSS / 分享卡片，50~160 字 */
  description:
    '老登开心点，老登的个人博客：记录技术笔记、读书与生活，向一事无成的三十岁致以崇高的敬意。用 Astro 构建，托管在 Cloudflare Pages。',

  /** [选填] 分享卡片图（Open Graph），放在 public/ 下，建议 1200×630 PNG */
  ogImage: '/og.png',

  /** [必填] 作者署名，出现在文章页、页脚和 RSS */
  author: '老登',

  /** [选填] 公开邮箱，留空则不显示在页脚 */
  email: 'you@example.com',

  /** [必填] 线上地址，末尾不要斜杠。绑定自定义域名后改成自己的域名 */
  url: 'https://soofun.icu',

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
