// Shared by the website (pageMeta) and the one-time DB upgrade in scripts/seed.mjs.
// 1) longTitle(): makes sure every Google title is at least 55 characters (ideal 55–60)
// 2) *Keywords(): builds the meta keywords for each kind of page when the admin left the box empty

export const TITLE_MIN = 55;
export const TITLE_IDEAL_MAX = 60;
export const TITLE_HARD_MAX = 66;

const BRAND = 'Edexo';
const brandRe = /\bedexo\b/i;
const tailBrandRe = /\s*[|–—-]\s*Edexo\s*$/i;

/** "Title" → the full title Google sees (adds " | Edexo" unless the brand is already in it). */
/** @param {string | null | undefined} title @returns {string} */
export function brandTitle(title) {
  const t = String(title || '').trim();
  if (!t) return t;
  return brandRe.test(t) ? t : `${t} | ${BRAND}`;
}

/**
 * Returns a full title of 55+ characters. Titles that are long enough are returned unchanged.
 * Short ones get the shortest brand ending that reaches 55 characters without repeating a word already in the title.
 */
/** @param {string | null | undefined} title @returns {string} */
export function longTitle(title) {
  const full = brandTitle(title);
  if (!full || full.length >= TITLE_MIN) return full;
  const hasBrandAtEnd = tailBrandRe.test(full);
  const core = hasBrandAtEnd ? full.replace(tailBrandRe, '').trim() : full;
  const has = (w) => new RegExp(`\\b${w}\\b`, 'i').test(core);

  // brand at the end (or no brand): " | Edexo Delhi", " | Edexo Language Institute" …
  // brand already inside the text ("Contact Edexo — …"): add a place/service ending without repeating the brand
  const endings = !hasBrandAtEnd && brandRe.test(core)
    ? [
      [', Delhi', ['Delhi']],
      [' in Delhi', ['Delhi']],
      [', Rohini, Delhi', ['Rohini', 'Delhi']],
      [' | Language Institute', ['Institute']],
      [' | Language Institute, Delhi', ['Institute', 'Delhi']],
      [' | German & Foreign Language Classes', ['Classes']],
      [' | Language Institute in Rohini, Delhi', ['Institute', 'Rohini', 'Delhi']],
      [' | German & Foreign Language Institute, Delhi', ['Institute', 'Delhi']],
      [' | Language Classes Online & in Delhi', ['Classes', 'Delhi', 'Online']],
    ]
    : [
      [' | Edexo Delhi', ['Delhi']],
      [' | Edexo Rohini', ['Rohini']],
      [' | Edexo Institute', ['Institute']],
      [' | Edexo Rohini, Delhi', ['Rohini', 'Delhi']],
      [' | Edexo Language Institute', ['Institute']],
      [' – Edexo Language Institute, Delhi', ['Institute', 'Delhi']],
      [' – Edexo Language Institute, Rohini', ['Institute', 'Rohini']],
      [' – Edexo Language Institute, Rohini, Delhi', ['Institute', 'Rohini', 'Delhi']],
      [' – Edexo Language Institute, Rohini, New Delhi', ['Institute', 'Rohini', 'Delhi']],
      [' – Online & Offline Classes | Edexo', ['Online', 'Offline']],
      [' – Online & Offline Classes | Edexo Delhi', ['Online', 'Offline', 'Delhi']],
      [' – Online & Offline Classes | Edexo Language Institute', ['Online', 'Offline', 'Institute']],
    ];
  const options = endings.filter(([, words]) => !words.some(has)).map(([e]) => core + e);
  return options.find((o) => o.length >= TITLE_MIN && o.length <= TITLE_IDEAL_MAX)
    || options.find((o) => o.length >= TITLE_MIN && o.length <= TITLE_HARD_MAX)
    || options.filter((o) => o.length >= TITLE_MIN).sort((a, b) => a.length - b.length)[0]
    || full;
}

/* ---------------- keywords ---------------- */

const clean = (s) => String(s || '').replace(/\s*[|–—]\s*Edexo.*$/i, '').replace(/\bEdexo\b/gi, '').replace(/[|–—]/g, ' ').replace(/\s+/g, ' ').trim();

/** Joins keyword phrases: lower-case, no duplicates, max ~300 characters. */
export function joinKeywords(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const k = String(raw || '').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim();
    if (!k) continue;
    const key = k.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(k === 'Edexo' || /^Edexo /.test(k) ? k : key);
    if (out.join(', ').length > 300) { out.pop(); break; }
  }
  return out.join(', ');
}

const EXAM_OF = {
  german: 'Goethe exam', french: 'DELF exam', spanish: 'DELE exam', japanese: 'JLPT', chinese: 'HSK', korean: 'TOPIK',
  italian: 'CILS exam', russian: 'TORFL exam',
};

/** Level course, e.g. title "German A1", language "German". */
/** @param {{ title?: string | null, language?: string | null, level?: string | null }} o */
export function courseKeywords({ title, language, level }) {
  const t = clean(title).replace(/\s+course$/i, '');
  const lang = String(language || '').trim();
  const lv = String(level || '').trim();
  const l = lang.toLowerCase();
  const exam = EXAM_OF[l.split(' ')[0]];
  return joinKeywords([
    `${t} course`, `${t} course in Delhi`, `${t} course fees`, `${t} classes online`, `${t} course in Rohini`,
    lang && `${lang} classes in Delhi`, lang && `${lang} language institute in Delhi`,
    exam && lv && `${exam} ${lv} preparation`, lang && `learn ${lang} online`, 'Edexo',
  ]);
}

/** Language program page, e.g. "German". */
/** @param {{ name?: string | null, title?: string | null }} o */
export function programKeywords({ name, title }) {
  const n = String(name || clean(title)).replace(/\s+language( course)?$/i, '').trim();
  const kids = /kids/i.test(n);
  return joinKeywords(kids ? [
    `${n}`, `${n} classes`, `${n} classes in Delhi`, `${n} online classes`, `${n} course in Rohini`, `${n} course fees`, 'Edexo',
  ] : [
    `${n} language course`, `${n} classes in Delhi`, `${n} course in Rohini`, `${n} language institute in Delhi`,
    `online ${n} classes`, `${n} course fees`, `learn ${n} in Delhi`, `${n} A1 to C2 course`, 'Edexo',
  ]);
}

/** Location page, e.g. "Pitampura". */
/** @param {{ place?: string | null }} o */
export function locationKeywords({ place }) {
  const p = String(place || '').trim();
  return joinKeywords([
    `language classes in ${p}`, `German classes in ${p}`, `German language course near ${p}`, `foreign language institute near ${p}`,
    `French classes in ${p}`, `IELTS coaching near ${p}`, `online language classes ${p}`, 'Edexo Rohini',
  ]);
}

/** Hand-written keywords for pages whose title alone does not make good keywords. */
const PAGE_KW = {
  about: 'about Edexo, Edexo language institute, German language institute in Delhi, language institute in Rohini, Edexo trainers, Edexo Rohini Dwarka',
  franchise: 'Edexo franchise, language institute franchise, German institute franchise India, education franchise opportunity, start a language training centre, coaching franchise in India',
  careers: 'Edexo careers, German trainer jobs Delhi, language trainer jobs, foreign language teacher vacancy Delhi, counsellor jobs Rohini, Edexo jobs',
  'ausbildung-in-germany': 'Ausbildung in Germany, Ausbildung for Indian students, vocational training in Germany, Ausbildung consultants Delhi, German B1 for Ausbildung, nursing Ausbildung Germany, Edexo',
  'study-in-germany': 'study in Germany, study in Germany from India, German university admission, APS certificate India, blocked account Germany, German language for study in Germany, Edexo',
  'german-for-work': 'German for work, business German course, workplace German classes, German for professionals Delhi, German B2 for job in Germany, Edexo',
  'international-students': 'online language classes for international students, learn German online from abroad, online German course worldwide, live online language classes, Edexo',
  'corporate-language-training': 'corporate language training, corporate German training Delhi, business English training, language training for companies, in-house language classes, Edexo',
  'german-online-classes': 'German online classes, online German course, live German classes online, German A1 online course, learn German online India, Edexo',
  'online-language-classes': 'online language classes, live online language course, online German classes, online French classes, online IELTS classes, learn languages online India, Edexo',
  'one-to-one-language-classes': 'one-to-one language classes, private German tutor, personal German classes online, one-on-one language course, private language tutor Delhi, Edexo',
  'group-language-classes': 'group language classes, German group classes Delhi, language batch classes Rohini, online group language classes, weekend language classes, Edexo',
};

/** Exam / service / landing / legal page or blog post — from its title (+ optional kind/category). */
/** @param {{ title?: string | null, kind?: string | null, category?: string | null, slug?: string | null }} o */
export function pageKeywords({ title, kind, category, slug }) {
  if (slug && PAGE_KW[slug]) return PAGE_KW[slug];
  const t = clean(title);
  const lower = t.toLowerCase();
  if (kind === 'legal' || /policy|terms|disclaimer/i.test(lower)) {
    return joinKeywords([`Edexo ${lower}`, lower, `Edexo language institute ${lower}`, 'Edexo Delhi']);
  }
  const raw = String(title || '').replace(/\s*[|–—-]\s*Edexo.*$/i, '').trim();
  const head = (raw.split(/\s+[|—–-]\s+|:\s+|,\s+/)[0] || t).replace(/\bEdexo\b/gi, '').replace(/\s*\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  const h = head.toLowerCase();
  const examMatch = /^(.*?)\s+(exam\s+)?preparation/i.exec(head);
  if (kind === 'exam' || examMatch) {
    const ex = examMatch ? examMatch[1].trim() : head.replace(/\s+preparation.*$/i, '');
    return joinKeywords([
      head, `${ex} coaching in Delhi`, `${ex} classes in Rohini`, `${ex} online classes`, `${ex} exam preparation Delhi`,
      `best ${ex} coaching`, 'Edexo',
    ]);
  }
  if (kind === 'post' || slug?.startsWith('blog/')) {
    return joinKeywords([h, lower.replace(/,/g, '') !== h ? lower.replace(/,/g, '') : '', category && `${String(category).toLowerCase()}`, 'learn German', 'study in Germany', 'Edexo blog']);
  }
  if (/\b(in|for|near)\b/i.test(h)) {
    // the heading already names a place ("German Classes in Pune") or audience
    return joinKeywords([h, `${h} online`, `best ${h}`, 'online German course', 'Edexo language institute']);
  }
  return joinKeywords([h, `${h} in Delhi`, `${h} in Rohini`, `${h} online`, 'Edexo language institute Delhi']);
}

/** Fallback used by pageMeta when a page has no keywords of its own. */
/** @param {string} title @returns {string} */
export function autoKeywords(title) {
  return pageKeywords({ title });
}
