import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const siteUrl = process.env.PUBLIC_SITE_URL?.trim() || 'https://signtoscale.in';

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
      serialize(item) {
        // Match <link rel="canonical"> (no trailing slash on subpages; keep root '/').
        const u = new URL(item.url);
        if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
          u.pathname = u.pathname.slice(0, -1);
          item.url = u.toString();
        }
        return item;
      },
    }),
  ],
  vite: {
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  },
});
