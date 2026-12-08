// Google Search Console HTML-file verification (client, 8 Dec 2026) — must stay online for the site to stay verified.
export const dynamic = 'force-static';

export function GET() {
  return new Response('google-site-verification: google263dd84e54463b74.html', {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}
