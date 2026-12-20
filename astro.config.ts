import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/site.config';

const configuredSiteUrl = process.env.PUBLIC_SITE_URL || site.url;
const sitemapBuildTime = new Date();
const excludedSitemapPaths = new Set([
  '/404',
  '/account',
  '/admin',
  '/login',
  '/search',
  '/market/relay',
]);

export default defineConfig({
  site: configuredSiteUrl,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      lastmod: sitemapBuildTime,
      filter: (page) => {
        const pathname = new URL(page, configuredSiteUrl).pathname.replace(/\/$/, '') || '/';
        return !excludedSitemapPaths.has(pathname);
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: false,
    },
  },
});
