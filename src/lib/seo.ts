import type { Metadata } from 'next';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { getSettings, s, on, imageId, type Settings } from './settings';
import { mediaUrl } from './format';
import { autoKeywords, longTitle } from './seo-auto.mjs';

export function siteUrl(): string {
  return (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
}

/** The Railway preview domain must never be indexed (it would compete with edexo.in). */
export function isStaging(): boolean {
  return /\.up\.railway\.app|localhost|127\.0\.0\.1/.test(siteUrl());
}

export function canIndex(st: Settings): boolean {
  return !isStaging() && on(st, 'robotsIndex');
}

export const abs = (path: string) => (/^https?:/.test(path) ? path : siteUrl() + (path.startsWith('/') ? path : '/' + path));

/** Builds full metadata for a page: title, description, canonical, Open Graph, Twitter. */
export async function pageMeta(opts: {
  title?: string | null; description?: string | null; keywords?: string | null; path: string; imageId?: number | null;
  type?: 'website' | 'article'; publishedTime?: Date | null; noindex?: boolean;
}): Promise<Metadata> {
  const st = await getSettings();
  const siteName = s(st, 'siteName', 'Edexo');
  const description = (opts.description || s(st, 'seoDescription')).slice(0, 300);
  // link previews (WhatsApp, Facebook, LinkedIn) show the Edexo logo card from Settings → Social share image;
  // only blog articles use their own cover photo
  const own = opts.type === 'article' ? mediaUrl(opts.imageId ?? null) : null;
  const img = own ?? mediaUrl(imageId(st, 'ogImageId'));
  const title = opts.title || s(st, 'seoTitle', siteName);
  const url = abs(opts.path);
  // titles that already carry the brand ("… | Edexo", "… – Edexo") must not get " | Edexo" appended again
  const branded = !!opts.title && new RegExp(`\\b${siteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(opts.title);
  const baseTitle = opts.title ? (branded ? opts.title : `${opts.title} | ${siteName}`) : title;
  // SEO audit: Google titles must be at least 55 characters — short ones get a brand/place ending
  const fullTitle: string = longTitle(baseTitle) || baseTitle;
  const keywords = (opts.keywords || '').trim() || (opts.path === '/' ? s(st, 'seoKeywords') : '') || autoKeywords(fullTitle);
  return {
    title: { absolute: fullTitle },
    description,
    keywords: keywords || undefined,
    alternates: { canonical: url },
    openGraph: {
      type: opts.type ?? 'website', url, siteName, title: fullTitle, description, locale: 'en_IN',
      images: img ? [{ url: abs(img), alt: opts.title ?? siteName }] : undefined,
      ...(opts.type === 'article' && opts.publishedTime ? { publishedTime: new Date(opts.publishedTime).toISOString() } : {}),
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: img ? [abs(img)] : undefined },
    ...(opts.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

async function lookupRedirect(path: string) {
  const clean = ('/' + path.replace(/^\/+/, '')).replace(/\/+$/, '') || '/';
  const candidates = [clean, clean + '/', clean.toLowerCase()];
  for (const c of candidates) {
    const [r] = await db.select().from(schema.redirects)
      .where(and(eq(schema.redirects.fromPath, c), eq(schema.redirects.active, true))).limit(1);
    if (r) return r;
  }
  return null;
}

/**
 * Looks up an admin-managed redirect for a path (with or without trailing slash).
 * Chains (A → B → C) are followed to the final URL so Google always sees a single hop.
 */
export async function findRedirect(path: string): Promise<{ to: string; permanent: boolean } | null> {
  const first = await lookupRedirect(path);
  if (!first) return null;
  db.update(schema.redirects).set({ hits: sql`${schema.redirects.hits} + 1` }).where(eq(schema.redirects.id, first.id)).catch(() => {});
  let to = first.toPath;
  let permanent = first.permanent;
  const seen = new Set([path.replace(/\/+$/, '') || '/']);
  for (let i = 0; i < 5 && to.startsWith('/') && !to.includes('?') && !seen.has(to); i++) {
    seen.add(to);
    const next = await lookupRedirect(to);
    if (!next) break;
    to = next.toPath;
    permanent = permanent && next.permanent;
  }
  // own-site absolute targets → path, so a redirect never sends Google to http:// or the bare domain
  to = to.replace(/^https?:\/\/(www\.)?edexo\.in(?=\/|$)/i, '') || '/';
  return { to, permanent };
}
