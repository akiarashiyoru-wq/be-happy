export const site = {
  title: '老登开心点',
  tagline: '捡 AI 的便宜，先看这里',
  slogan: '来源、核实、截止一次看清',
  description: 'AI 羊毛与资讯、云主机、LLM 额度和中转站核实记录。',
  url: import.meta.env.PUBLIC_SITE_URL || 'https://soofun.icu',
  lang: 'zh-CN',
  author: '老登',
  email: import.meta.env.PUBLIC_EDITORIAL_EMAIL ?? '',
  ogImage: '/og.png',
  copyright: '© {year} {author}',
  nav: [] as { label: string; href: string }[],
  social: [] as { label: string; href: string }[],
};
