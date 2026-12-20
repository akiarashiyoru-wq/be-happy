import { getCollection, type CollectionEntry } from 'astro:content';

export function sortPosts(posts: CollectionEntry<'blog'>[]) {
  return [...posts].sort((a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime());
}

export async function publishedPosts() {
  return sortPosts(await getCollection('blog', ({ data }) => !data.draft && data.publishedAt.getTime() <= Date.now()));
}
