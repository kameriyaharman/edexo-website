import { buildLlms } from '@/lib/llms';

export const dynamic = 'force-dynamic';

/** /llms-full.txt — Markdown guide to the website for AI assistants (llmstxt.org). */
export async function GET() {
  try {
    return new Response(await buildLlms(true), {
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex' },
    });
  } catch {
    return new Response('# Edexo\n\n> German and foreign language institute in Delhi, India — https://www.edexo.in\n', {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
}
