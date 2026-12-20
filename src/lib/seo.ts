import { site } from '../site.config';

export type JsonLdNode = Record<string, unknown>;

const ABSOLUTE = /^https?:\/\//i;
const HAS_EXTENSION = /\.[a-z0-9]+$/i;

/** 把站内路径转成绝对地址 */
export function absoluteUrl(path: string): string {
  if (ABSOLUTE.test(path)) return path;
  return new URL(path, `${site.url}/`).toString();
}

/**
 * 统一 canonical / sitemap 的路径形式：页面一律带结尾斜杠，
 * 静态文件（/rss.xml 之类）保持原样。
 */
export function normalizePath(pathname: string): string {
  if (pathname === '/') return '/';
  if (HAS_EXTENSION.test(pathname)) return pathname;
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

/** 过滤掉还没填的社交占位符，避免结构化数据里出现假链接 */
export function socialProfiles(): string[] {
  return site.social
    .map((link) => link.href)
    .filter((href) => ABSOLUTE.test(href) && !/YOUR_/i.test(href));
}

/** 邮箱仍是示例地址时不对外暴露 */
export function publicEmail(): string | undefined {
  const email = site.email?.trim();
  if (!email || /example\.(com|org|net)$/i.test(email)) return undefined;
  return email;
}

export function websiteLd(): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': `${site.url}/#website`,
    url: `${site.url}/`,
    name: site.title,
    description: site.description,
    inLanguage: site.lang,
    publisher: { '@id': `${site.url}/#person` },
  };
}

export function personLd(): JsonLdNode {
  const email = publicEmail();
  const sameAs = socialProfiles();
  return {
    '@type': 'Person',
    '@id': `${site.url}/#person`,
    name: site.author,
    url: `${site.url}/about/`,
    ...(email ? { email } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function blogPostingLd(input: {
  url: string;
  title: string;
  description: string;
  published: Date;
  modified?: Date;
  tags: string[];
  image?: string;
  words?: number;
  minutes?: number;
}): JsonLdNode {
  const modified = input.modified ?? input.published;
  return {
    '@type': 'BlogPosting',
    '@id': `${input.url}#article`,
    url: input.url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': input.url },
    headline: input.title,
    description: input.description,
    ...(input.image ? { image: [absoluteUrl(input.image)] } : {}),
    datePublished: input.published.toISOString(),
    dateModified: modified.toISOString(),
    author: { '@type': 'Person', '@id': `${site.url}/#person`, name: site.author },
    publisher: { '@type': 'Person', '@id': `${site.url}/#person`, name: site.author },
    isPartOf: { '@id': `${site.url}/#website` },
    inLanguage: site.lang,
    ...(input.tags.length > 0
      ? { keywords: input.tags.join(', '), articleSection: input.tags[0] }
      : {}),
    ...(input.words && input.words > 0 ? { wordCount: input.words } : {}),
    ...(input.minutes && input.minutes > 0 ? { timeRequired: `PT${input.minutes}M` } : {}),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(normalizePath(item.path)),
    })),
  };
}

export function collectionPageLd(input: {
  url: string;
  name: string;
  description: string;
  items: { name: string; path: string }[];
}): JsonLdNode {
  return {
    '@type': 'CollectionPage',
    '@id': `${input.url}#collection`,
    url: input.url,
    name: input.name,
    description: input.description,
    inLanguage: site.lang,
    isPartOf: { '@id': `${site.url}/#website` },
    // 空列表不输出 ItemList，避免结构化数据里出现 numberOfItems: 0 的空壳
    ...(input.items.length > 0
      ? {
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: input.items.length,
            itemListElement: input.items.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.name,
              url: absoluteUrl(normalizePath(item.path)),
            })),
          },
        }
      : {}),
  };
}

export function profilePageLd(): JsonLdNode {
  return {
    '@type': 'ProfilePage',
    '@id': `${site.url}/about/#profile`,
    url: `${site.url}/about/`,
    name: `关于 ${site.author}`,
    inLanguage: site.lang,
    isPartOf: { '@id': `${site.url}/#website` },
    mainEntity: { '@id': `${site.url}/#person` },
  };
}

/** 序列化 JSON-LD，转义 "<" 防止标题里出现 </script> 截断标签 */
export function serializeLd(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(
    /</g,
    '\\u003c',
  );
}
