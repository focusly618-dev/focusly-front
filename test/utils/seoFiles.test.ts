import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGES } from '@/pages/Public/Site/routes';

const read = (file: string) =>
  readFileSync(resolve(__dirname, '../../public', file), 'utf8');

const robots = read('robots.txt');
const sitemap = read('sitemap.xml');
const sitemapPaths = [
  ...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g),
].map((m) => m[1]);

describe('robots.txt', () => {
  it('keeps crawlers out of the app behind the sign-in', () => {
    for (const path of ['/dashboard', '/tasks', '/profile', '/login']) {
      expect(robots).toContain(`Disallow: ${path}\n`);
    }
  });

  it('points to the sitemap on the same site', () => {
    const site = sitemap.match(/<loc>(https?:\/\/[^/]+)\//)?.[1];
    expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);
  });
});

describe('sitemap.xml', () => {
  it('lists every public page of the site', () => {
    // A new page in routes.ts must be added to public/sitemap.xml too
    for (const { path } of Object.values(PAGES)) {
      expect(sitemapPaths).toContain(path);
    }
    for (const path of ['/', '/terms', '/privacy']) {
      expect(sitemapPaths).toContain(path);
    }
  });

  it('lists no page that robots.txt blocks', () => {
    const blocked = [...robots.matchAll(/^Disallow: (\S+)/gm)].map((m) => m[1]);
    for (const path of sitemapPaths) {
      expect(blocked.some((b) => path.startsWith(b))).toBe(false);
    }
  });
});
