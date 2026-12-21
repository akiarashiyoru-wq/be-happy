import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const date = z.coerce.date();
const httpUrl = z.string().url().refine((value) => /^https?:\/\//i.test(value));
const blog = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/_*'], base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(1),
    category: z.enum(['deals','news','cloud','llm','guides','pitfalls']),
    tags: z.array(z.string()),
    publishedAt: date,
    updatedAt: date.optional(),
    summary: z.string().min(1),
    sourceUrl: httpUrl.optional(),
    sourceName: z.string().min(1).optional(),
    verifiedAt: date.optional(),
    expiresAt: date.optional(),
    deadlineUnannounced: z.boolean().default(false),
    featured: z.boolean().default(false),
    affiliate: z.boolean().default(false),
    affiliateUrl: httpUrl.optional(),
    ownerUsesRelay: z.boolean().default(false),
    draft: z.boolean().default(false),
    amount: z.string().optional(),
    verdict: z.string().optional(),
    steps: z.array(z.string()).default([]),
    cautions: z.array(z.string()).default([]),
    highlights: z.array(z.string()).default([]),
    comparisons: z.array(z.object({ claim: z.string(), actual: z.string() })).default([]),
    checks: z.array(z.string()).default([]),
    remedy: z.string().optional(),
    risk: z.enum(['注意','较高','高']).default('注意'),
    faq: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
    verificationLog: z.array(z.object({ at: date, fact: z.string(), url: httpUrl })).default([]),
    image: z.string().optional(),
    imageAlt: z.string().trim().min(1).optional(),
  }).superRefine((entry, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
    if (['deals','cloud','llm'].includes(entry.category)) {
      for (const field of ['sourceUrl','sourceName','verifiedAt'] as const) {
        if (!entry[field]) issue(field, `活动帖必须填写 ${field}`);
      }
      if (!entry.deadlineUnannounced && !entry.expiresAt) issue('expiresAt', '已公开截止日期的活动帖必须填写 expiresAt');
      if (entry.verifiedAt && entry.expiresAt && entry.verifiedAt > entry.expiresAt) issue('expiresAt','截止时间须晚于核实时间');
      if (entry.expiresAt && entry.publishedAt > entry.expiresAt) issue('expiresAt','截止时间须晚于发布时间');
    }
    if (entry.updatedAt && entry.updatedAt < entry.publishedAt) issue('updatedAt','更新时间不能早于发布时间');
    if (entry.image && !entry.imageAlt) issue('imageAlt','文章图片必须填写准确的替代文字');
    if (!entry.image && entry.imageAlt) issue('imageAlt','未配置图片时请移除 imageAlt');
    if (entry.affiliateUrl && !entry.affiliate) issue('affiliate','使用推广链接时必须披露');
    if (entry.category === 'llm' && entry.affiliateUrl && !entry.ownerUsesRelay) issue('ownerUsesRelay','仅推广站长在用的中转站');
  }).transform((entry) => ({
    ...entry,
    // An internal review placeholder must never be treated as an activity deadline.
    expiresAt: entry.deadlineUnannounced ? undefined : entry.expiresAt,
  })),
});
export const collections = { blog };
