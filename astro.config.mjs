import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

// Browser security rules sent with every page and file. The site loads nothing from other websites, so the browser
// is told to refuse anything that isn't ours: no outside scripts, no framing the site inside another page, and
// links out to Maps, Venmo or Unsplash only ever reveal "daveandnam.com", never the page (or invite code) you were on.
const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com", "font-src 'self' data:", "connect-src 'self'",
    "manifest-src 'self'", "media-src 'self'", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'",
    "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests',
  ].join('; '),
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
};
// The Vercel adapter writes its routing file at the end of the build; this adds the headers to the very first rule.
const securityHeaders = {
  name: 'security-headers',
  hooks: {
    'astro:build:done': () => {
      const file = new URL('./.vercel/output/config.json', import.meta.url);
      if (!existsSync(file)) return;
      const config = JSON.parse(readFileSync(file, 'utf-8'));
      config.routes = [{ src: '/(.*)', headers: SECURITY_HEADERS, continue: true }, ...(config.routes || []).filter((r) => !(r.headers && r.headers['X-Frame-Options']))];
      writeFileSync(file, JSON.stringify(config, null, 2));
    },
  },
};

// The private planner lives at /planner/ with no language prefix. Astro's language routing answers "not found" for
// any page outside /en/ or /vi/, except routes added by an integration, so the planner's pages are added here.
const planner = {
  name: 'planner-routes',
  hooks: {
    'astro:config:setup': ({ injectRoute }) => {
      injectRoute({ pattern: '/planner', entrypoint: './src/planner/Today.astro', prerender: false });
      injectRoute({ pattern: '/planner/sign-in', entrypoint: './src/planner/SignIn.astro', prerender: false });
      injectRoute({ pattern: '/planner/tasks', entrypoint: './src/planner/Tasks.astro', prerender: false });
      injectRoute({ pattern: '/planner/budget', entrypoint: './src/planner/Budget.astro', prerender: false });
      injectRoute({ pattern: '/planner/money', entrypoint: './src/planner/Money.astro', prerender: false }); // old link: redirects to Budget
      injectRoute({ pattern: '/planner/vendors', entrypoint: './src/planner/Vendors.astro', prerender: false });
      injectRoute({ pattern: '/planner/guests', entrypoint: './src/planner/Guests.astro', prerender: false });
    },
  },
};

export default defineConfig({
  site: 'https://daveandnam.com',
  // pages stay static; only /api/* runs on the server (RSVP needs to read and write the sheet)
  adapter: vercel(),
  integrations: [securityHeaders, planner],
  trailingSlash: 'always',
  // Destination photos are fetched from Unsplash once, at build time, and served from our own domain
  image: { domains: ['images.unsplash.com'] },
  i18n: {
    locales: ['en', 'vi'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
