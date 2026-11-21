// /llms.txt and /llms-full.txt (https://llmstxt.org): a plain Markdown map of the website for AI assistants
// (ChatGPT, Claude, Perplexity, Gemini…). Built live from the database, so new courses, fees and pages appear automatically.
import { getBranches, getFaqs, getLocations, getPagesByKind, getPosts, getPrograms, fromPrice, type CourseRow } from './data';
import { getSettings, s } from './settings';
import { siteUrl } from './seo';
import { inr } from './format';

const one = (t: string | null | undefined, max = 220) => {
  const x = String(t ?? '').replace(/[#*_>`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  return x.length > max ? x.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : x;
};
const link = (title: string, path: string, note?: string | null) => `- [${title}](${siteUrl()}${path})${note ? `: ${one(note)}` : ''}`;

function fee(c: CourseRow): string {
  const on = c.price, off = c.priceOffline;
  if (on && off && on !== off) return `${inr(on)} online / ${inr(off)} offline`;
  if (on || off) return `${inr(on || off)}`;
  return 'fee on enquiry';
}

export async function buildLlms(full: boolean): Promise<string> {
  const st = await getSettings();
  const custom = s(st, full ? 'llmsFullCustom' : 'llmsCustom').trim();
  if (custom) return custom.endsWith('\n') ? custom : custom + '\n';

  const name = s(st, 'siteName', 'Edexo');
  const [programs, branches, posts, locations, faqs] = await Promise.all([getPrograms(), getBranches(), getPosts(), getLocations(), getFaqs()]);
  const kinds = ['exam', 'service', 'pathway', 'city', 'special', 'page', 'legal'] as const;
  const pages = Object.fromEntries(await Promise.all(kinds.map(async (k) => [k, await getPagesByKind(k)] as const))) as Record<(typeof kinds)[number], Awaited<ReturnType<typeof getPagesByKind>>>;
  const langs = programs.filter((p) => p.category !== 'kids').map((p) => p.name);

  const L: string[] = [];
  L.push(`# ${name}`, '');
  L.push(`> ${one(s(st, 'seoDescription') || `${name} is a German and foreign language institute in Delhi, India, offering online and classroom courses.`, 400)}`, '');
  const intro = s(st, 'llmsIntro').trim();
  if (intro) L.push(intro, '');
  L.push(
    `${name} is a language institute in Delhi, India. It teaches ${langs.join(', ')} — from beginner to advanced levels (CEFR A1–C2, JLPT N5–N1, HSK 1–6, TOPIK 1–6) — as live online classes for students anywhere and as classroom (offline) classes at its Delhi centre${branches.length > 1 ? 's' : ''}. It also offers exam preparation (Goethe, telc, ÖSD, TestDaF, IELTS, PTE, TOEFL, DELF/DALF, DELE, JLPT, HSK), Study in Germany and Ausbildung guidance, corporate training, one-to-one and group batches, and a free demo class.`,
    '',
  );
  L.push('Key facts:');
  for (const b of branches) L.push(`- Centre — ${b.name}: ${one(b.address, 300)}${b.phones ? ` (phone ${one(String(b.phones).split(/[\n,;/]+/).map((x) => x.trim()).filter(Boolean).join(", "), 80)})` : ''}`);
  if (s(st, 'primaryPhone')) L.push(`- Phone: ${s(st, 'primaryPhone')}`);
  if (s(st, 'whatsapp')) L.push(`- WhatsApp: +${s(st, 'whatsapp').replace(/\D/g, '')}`);
  if (s(st, 'email')) L.push(`- Email: ${s(st, 'email')}`);
  L.push('- Class modes: live online (worldwide) and classroom in Delhi; group and one-to-one batches; weekday, weekend and fast-track timings.');
  L.push(`- Fees are listed per level on ${siteUrl()}/courses and confirmed at enrolment.`, '');

  L.push('## Language programs', '');
  for (const p of programs) {
    const from = fromPrice(p);
    L.push(link(p.title || p.name, `/${p.slug}`, `${one(p.intro || p.tagline, 160)}${from ? ` Fees from ${inr(from)}.` : ''}`));
  }
  L.push('');

  L.push('## Course levels and fees', '');
  for (const p of programs) {
    if (!p.courses.length) continue;
    if (full) {
      L.push(`### ${p.title || p.name}`, '');
      for (const c of p.courses) L.push(link(c.title, `/${c.slug}`, `${c.level ? `level ${c.level}; ` : ''}${c.duration ? `${c.duration}; ` : ''}${fee(c)}`));
      L.push('');
    } else {
      L.push(`- ${p.name}: ${p.courses.map((c) => `[${c.level || c.title}](${siteUrl()}/${c.slug}) (${fee(c)})`).join(', ')}`);
    }
  }
  if (!full) L.push('');

  if (pages.exam.length) {
    L.push('## Exam preparation', '');
    for (const p of pages.exam) L.push(link(p.title, `/${p.slug}`, p.subtitle));
    L.push('');
  }
  const services = [...pages.service, ...pages.pathway];
  if (services.length) {
    L.push('## Classes, services and study abroad', '');
    for (const p of services) L.push(link(p.title, `/${p.slug}`, p.subtitle));
    L.push('');
  }

  L.push('## Useful pages', '');
  L.push(link('Courses & Fees', '/courses', 'All programs and levels with online and offline fees'));
  L.push(link('Upcoming batches', '/upcoming-batches', 'Start dates, days, timings and seats of new batches'));
  L.push(link('German Language Course in Rohini', '/german-language-course-in-rohini', 'German A1–B2 classes at the Rohini centre'));
  L.push(link('Enroll', '/enroll', 'Choose a course and level, online or offline, and pay online'));
  L.push(link('Contact', '/contact', 'Phone, WhatsApp, email and centre addresses; book a free demo class'));
  L.push(link('About Edexo', '/about'));
  L.push(link('FAQs', '/faqs', 'Common questions about courses, fees, online classes and exams'));
  L.push(link('Areas We Serve', '/areas-we-serve', 'Delhi-NCR areas whose students join Edexo classes'));
  for (const p of [...pages.special, ...pages.city]) L.push(link(p.title, `/${p.slug}`, p.subtitle));
  L.push('');

  if (full && locations.length) {
    L.push('## Areas served (location pages)', '');
    for (const l of locations) L.push(link(`Language classes in ${l.name.replace(/ \(.*\)$/, '')}`, `/${l.slug}`));
    L.push('');
  }

  if (posts.length) {
    L.push('## Blog', '');
    for (const p of posts.slice(0, full ? 100 : 15)) L.push(link(p.title, `/blog/${p.slug}`, p.excerpt));
    L.push('');
  }

  if (full && faqs.length) {
    L.push('## Frequently asked questions', '');
    for (const f of faqs) L.push(`### ${one(f.question, 200)}`, '', one(f.answer, 1200), '');
  }

  L.push('## Optional', '');
  for (const p of [...pages.page.filter((x) => x.slug !== 'about'), ...pages.legal]) L.push(link(p.title, `/${p.slug}`));
  L.push(link('Sitemap', '/sitemap.xml', 'Every page of the website'));
  if (!full) L.push(link('Full version of this file', '/llms-full.txt', 'All course levels with fees, location pages and FAQs'));
  L.push('');
  return L.join('\n');
}
