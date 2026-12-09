import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(''),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    /** 可选：文章分享图，放在 public/ 下，例如 /images/cover.png */
    image: z.string().optional(),
    /** 可选：置顶到首页最前面 */
    pinned: z.boolean().default(false),
  }),
});

export const collections = { blog };
