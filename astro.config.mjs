import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const siteUrl = process.env.PUBLIC_SITE_URL?.trim() || 'https://signtoscale.com';

export default defineConfig({
  site: siteUrl,
  output: 'static',
  trailingSlash: 'ignore',
  compressHTML: true,
  security: {
    checkOrigin: true,
  },
  build: {
    inlineStylesheets: 'auto',
    assets: '_astro',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/review/submitted') && !page.includes('/404'),
    }),
  ],
  vite: {
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  },
});
