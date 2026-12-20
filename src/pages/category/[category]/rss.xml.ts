import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext, GetStaticPaths } from 'astro';
import { site } from '../../../site.config';
import { categories, categoryKeys } from '../../../lib/editorial';
export const getStaticPaths: GetStaticPaths = () => categoryKeys.map(category => ({params:{category}}));
export async function GET(context: APIContext) {
 const category=context.params.category as keyof typeof categories;
 const posts=await getCollection('blog',({data})=>!data.draft&&data.category===category&&data.publishedAt<=new Date());
 return rss({title:`${site.title} · ${categories[category]}`,description:`${categories[category]} 核实记录`,site:context.site!,items:posts.sort((a,b)=>b.data.publishedAt.getTime()-a.data.publishedAt.getTime()).map(post=>({title:post.data.title,description:post.data.summary,pubDate:post.data.publishedAt,link:`/blog/${post.id}/`,categories:post.data.tags}))});
}
