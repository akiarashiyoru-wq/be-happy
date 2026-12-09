import type { CollectionEntry } from 'astro:content';

/** 置顶优先，其次按发布日期倒序 */
export function sortPosts(posts: CollectionEntry<'blog'>[]): CollectionEntry<'blog'>[] {
  return [...posts].sort((a, b) => {
    if (!!a.data.pinned !== !!b.data.pinned) return a.data.pinned ? -1 : 1;
    return b.data.pubDate.getTime() - a.data.pubDate.getTime();
  });
}
