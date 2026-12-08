// Seeds Edexo content on first start (only when the settings row does not exist yet)
// and makes sure an admin user exists. Safe to run on every start.
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';

const url = process.env.DATABASE_URL;
if (!url) { console.error('[seed] DATABASE_URL is not set'); process.exit(1); }
const client = new pg.Client({ connectionString: url });
await client.connect();

const IMG_DIR = path.join(process.cwd(), 'seed', 'images');

async function addImage(file, alt = '') {
  const buf = fs.readFileSync(path.join(IMG_DIR, file));
  const meta = await sharp(buf).metadata();
  const mime = meta.format === 'png' ? 'image/png' : 'image/jpeg';
  const { rows } = await client.query(
    'insert into media (filename, mime, width, height, size, alt, data) values ($1,$2,$3,$4,$5,$6,$7) returning id',
    [file, mime, meta.width, meta.height, buf.length, alt, buf],
  );
  return rows[0].id;
}

async function insert(table, row) {
  const keys = Object.keys(row);
  const { rows } = await client.query(
    `insert into ${table} (${keys.map((k) => `"${k}"`).join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`,
    keys.map((k) => row[k]),
  );
  return rows[0].id;
}

async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@edexo.in').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const { rows } = await client.query('select id from admin_users limit 1');
  if (rows.length) return;
  if (!password) {
    console.warn('[seed] No admin user and ADMIN_PASSWORD not set — skipping admin creation');
    return;
  }
  await insert('admin_users', { email, name: 'Admin', password_hash: await bcrypt.hash(password, 12) });
  console.log(`[seed] created admin user ${email}`);
}

// Password reset from Railway variables (keeps the password out of git).
// ADMIN_RESET_PASSWORD = new password; ADMIN_RESET_EMAIL = which admin (default: first admin).
// Only updates when the stored hash doesn't already match, so restarts are harmless.
async function resetAdminPassword() {
  const password = process.env.ADMIN_RESET_PASSWORD;
  if (!password) return;
  const email = (process.env.ADMIN_RESET_EMAIL || '').toLowerCase().trim();
  const { rows } = email
    ? await client.query('select id, email, password_hash from admin_users where lower(email) = $1', [email])
    : await client.query('select id, email, password_hash from admin_users order by id limit 1');
  if (!rows.length) { console.warn(`[seed] password reset: no admin found${email ? ` for ${email}` : ''}`); return; }
  const admin = rows[0];
  if (await bcrypt.compare(password, admin.password_hash)) { console.log(`[seed] password reset: ${admin.email} already up to date`); return; }
  await client.query('update admin_users set password_hash = $1, updated_at = now() where id = $2', [await bcrypt.hash(password, 12), admin.id]);
  console.log(`[seed] password reset: updated password for ${admin.email}`);
}

async function seedContent() {
  const { rows } = await client.query('select id from settings where id = 1');
  if (rows.length) { console.log('[seed] content already present'); return; }
  console.log('[seed] seeding Edexo content…');
  await client.query('begin');
  try {
    const img = {
      logo: await addImage('logo.png', 'Edexo'),
      logoWhite: await addImage('logo-white.png', 'Edexo'),
      favicon: await addImage('logo-round.png', 'Edexo'),
      hero: await addImage('hero-student-warm.jpg', 'Smiling Edexo student'),
      c2: await addImage('course-2.jpg', 'Student waving in an online class'),
      c3: await addImage('course-3.jpg', 'Student in a live video lesson'),
      c4: await addImage('course-4.jpg', 'Learner joining a group video class'),
      c5: await addImage('course-5.jpg', 'Student with German flag at a laptop'),
      c6: await addImage('course-6.jpg', 'Online lesson with a teacher on screen'),
      b1: await addImage('blog-1.jpg', 'Student studying with a tablet and laptop'),
      b2: await addImage('blog-2.jpg', 'Trainer teaching an online class'),
      t1: await addImage('testimonial-1.jpg', 'Student'),
    };

    const settings = {
      siteName: 'Edexo',
      tagline: 'German Language Institute in Delhi',
      logoId: img.logo, logoWhiteId: img.logoWhite, faviconId: img.favicon,
      primaryPhone: '+91 99537 74123',
      whatsapp: '919953774123',
      email: '',
      facebook: 'https://www.facebook.com/goedexo', instagram: 'https://www.instagram.com/edexo_', youtube: 'https://www.youtube.com/@EdexoInstitute', linkedin: '',
      topbarItems: 'Rohini: +91 99537 74123\nDwarka: +91 99114 64123',
      headerCtaLabel: 'Enroll Now', headerCtaHref: '/#enroll',
      signInLabel: 'Sign In', signInHref: '',
      heroEyebrow: 'German Language Institute · Delhi',
      heroTitle: 'Join the Best German Language Course,',
      heroHighlight: 'from Beginner to C1',
      heroText: 'Practical, personalised German classes from A1 to C2, online or at our Rohini and Dwarka centres. We also offer exam preparation and guidance for studying or working in Germany.',
      heroPrimaryLabel: 'Book a Free Demo', heroPrimaryHref: '/#enroll',
      heroSecondaryLabel: 'View Courses', heroSecondaryHref: '/courses',
      heroImageId: img.hero,
      heroBadgesLeft: 'Online & Offline Classes\nExpert Trainers',
      heroBadgesRight: 'Free Demo Class\nExam Preparation',
      heroStatValue: '7+ Years', heroStatLabel: 'Teaching Experience',
      coursesEyebrow: 'Our Courses',
      coursesTitle: 'Choose Your Language',
      coursesText: 'German is our speciality, with every level from A1 to C2. We also teach French, Italian and Japanese — all with free demo classes and certification.',
      aboutEyebrow: 'About Edexo',
      aboutTitle: 'Why Learn German With Us?',
      aboutText: 'We offer practical, personalised German instruction from beginner to advanced level, built around your exam, your career and your plans for Germany.',
      aboutImageId: img.b2, aboutBadgeValue: '7+', aboutBadgeLabel: 'YEARS EXPERIENCE',
      levelsEyebrow: 'Course Levels',
      levelsTitle: 'Your Path From A1 to C2',
      levelsText: 'Start at the level that fits you. Our trainers assess you in the free demo and recommend where to begin.',
      enquiryTitle: 'Learn German A1–B2 & Start Your Germany Journey',
      enquiryText: 'Book a free demo class. Our counsellor will call you to schedule it.',
      enquiryPoints: 'Free demo class\nCertification on completion\nExpert trainers',
      enquiryButton: 'Book My Free Demo',
      enquirySuccess: 'Thank you! Our counsellor will call you shortly to schedule your free demo.',
      testimonialsEyebrow: 'Testimonials', testimonialsTitle: 'What Our Students Say',
      blogEyebrow: 'News & Blog', blogTitle: 'Latest Articles',
      branchesTitle: 'Visit Our Centres',
      footerAbout: 'A German language institute in Delhi offering online and offline courses from A1 to C2, with exam preparation.',
      footerUsefulTitle: 'Useful Links', footerCoursesTitle: 'Courses',
      footerLocationsTitle: 'Our Centres',
      copyright: 'Copyright © {year} Edexo. All Rights Reserved.',
      creditText: 'Developed by Custom E Solution', creditUrl: 'http://customesolution.com/',
      showFeatures: true, showLevels: true, showTestimonials: true, showStats: true, showBlog: true, showBranches: true,
      showWhatsappButton: true,
      seoTitle: 'Edexo — Best German Language Institute in Delhi | A1 to C2',
      seoDescription: 'Learn German from A1 to C2 at Edexo, Rohini and Dwarka, Delhi. Online and offline classes, exam preparation, free demo class and expert trainers.',
      ogImageId: img.hero, gtmId: 'GTM-K3XJPMCS',
    };
    await client.query('insert into settings (id, data) values (1, $1)', [JSON.stringify(settings)]);

    const langs = {};
    for (const [i, l] of [
      ['German', 'german', 'DE', 'Every level from A1 to C2, with exam preparation.'],
      ['French', 'french', 'FR', 'Beginner French with pronunciation and everyday phrases.'],
      ['Italian', 'italian', 'IT', 'Italian from the ground up, with conversation practice.'],
      ['Japanese', 'japanese', 'JP', 'Hiragana, katakana, basic kanji and spoken Japanese.'],
    ].entries()) {
      langs[l[1]] = await insert('languages', { name: l[0], slug: l[1], code: l[2], intro: l[3], sort: i });
    }

    const courseRows = [
      ['german', 'German A1', 'german-a1', 'A1', 16499, 20000, '2 months', img.c5, 'Start from zero: alphabet, greetings and everyday conversation.'],
      ['german', 'German A2', 'german-a2', 'A2', 17499, 21500, '2 months', img.c4, 'Build on the basics with everyday situations and simple writing.'],
      ['german', 'German B1', 'german-b1', 'B1', 18499, 23000, '3 months', img.c3, 'Independent use for work, travel and visa requirements.'],
      ['german', 'German B2', 'german-b2', 'B2', 29499, 32000, '3 months', img.c6, 'Confident, fluent German for university and jobs.'],
      ['german', 'German C1', 'german-c1', 'C1', 31499, 36000, '3 months', img.c2, 'Advanced German for academic and professional settings.'],
      ['german', 'German C2', 'german-c2', 'C2', 32499, 37500, '3 months', img.b1, 'Near-native proficiency, including complex texts.'],
      ['french', 'French A1', 'french-a1', 'A1', 19999, 24999, '2 months', img.b2, 'Beginner French: pronunciation, basics and everyday phrases.'],
      ['italian', 'Italian', 'italian', 'Beginner', 25000, 35000, '6 months', img.c6, 'Italian from the ground up, with conversation practice.'],
      ['japanese', 'Japanese', 'japanese', 'Beginner', 45000, null, '6 months', img.c3, 'Hiragana, katakana, basic kanji and spoken Japanese.'],
    ];
    for (const [i, c] of courseRows.entries()) {
      await insert('courses', {
        language_id: langs[c[0]], title: c[1], slug: c[2], level: c[3], price: c[4], mrp: c[5], duration: c[6],
        image_id: c[7], short_desc: c[8],
        description: `## About this course\n\n${c[8]}\n\nClasses are available online and at our Rohini and Dwarka centres. Every course starts with a free demo class so you can meet your trainer before you enrol.`,
        highlights: 'Free demo class\nOnline or offline batches\nStudy material included\nCertificate on completion',
        featured: i < 3, sort: i, mode: 'Online / Offline',
      });
    }

    for (const [i, f] of [
      ['Online & Offline', 'laptop', 'navy'], ['A1 to C2 Levels', 'book', 'green'],
      ['Exam Preparation', 'award', 'amber'], ['Rohini & Dwarka', 'pin', 'blue'],
    ].entries()) await insert('features', { title: f[0], icon: f[1], tone: f[2], sort: i });

    for (const [i, r] of [
      ['Career Opportunities', "Open doors in Europe's largest economy.", 'briefcase', 'orange'],
      ['Affordable Universities', 'Study in Germany at low or no tuition.', 'cap', 'green'],
      ['Travel With Ease', 'Get around Germany, Austria and Switzerland.', 'plane', 'amber'],
      ['Cultural Immersion', 'Understand the films, books and people.', 'globe', 'blue'],
    ].entries()) await insert('reasons', { title: r[0], description: r[1], icon: r[2], tone: r[3], sort: i });

    for (const [i, l] of [
      ['A1', 'Beginner', 'Everyday basics: greetings, numbers and simple conversations.', 'View Course', '/courses/german-a1', false],
      ['A2 · B1 · B2', 'Intermediate', 'Confident conversation, reading and writing for visas and university.', 'View Courses', '/courses?language=german', true],
      ['C1', 'Advanced', 'Fluent, nuanced German for work and academic study.', 'View Course', '/courses/german-c1', false],
      ['C2', 'Proficiency', 'Near-native mastery for professionals and specialists.', 'View Course', '/courses/german-c2', false],
    ].entries()) await insert('levels', { code: l[0], title: l[1], description: l[2], button_label: l[3], link: l[4], featured: l[5], sort: i });

    await insert('testimonials', {
      name: 'Edexo Student', role: 'German student',
      quote: 'One of the best language institutes for learning German. Well-structured courses, qualified teachers…',
      rating: 5, photo_id: img.t1, sort: 0,
    });

    // "Students Trained" is left hidden until the client gives the real number.
    for (const [i, s] of [
      ['7+', 'Years Experience', 'award', 'orange', true], ['9', 'Language Courses', 'book', 'green', true],
      ['0+', 'Students Trained', 'users', 'amber', false], ['2', 'Delhi Branches', 'pin', 'blue', true],
    ].entries()) await insert('stats', { value: s[0], label: s[1], icon: s[2], tone: s[3], sort: i, active: s[4] });

    const postsData = [
      ['German A1 Course in Dwarka: Learn German from Scratch', 'german-a1-course-in-dwarka', '2026-03-22', img.b1,
        'Everything you need to know about starting German A1 at our Dwarka centre.'],
      ['How to Learn German Effectively in 10 Steps', 'learn-german-effectively-in-10-steps', '2025-05-19', img.b2,
        'Ten practical habits that help you learn German faster and remember more.'],
      ['Studying in Germany, Simplified', 'studying-in-germany-simplified', '2025-06-17', img.c5,
        'A simple guide to universities, language requirements and applications in Germany.'],
    ];
    for (const p of postsData) {
      await insert('posts', {
        title: p[0], slug: p[1], published_at: new Date(p[2]), cover_id: p[3], excerpt: p[4],
        content: `${p[4]}\n\n*Full article coming soon. Edit this post from the admin panel.*`,
      });
    }

    for (const [i, b] of [
      ['Rohini', 'A-1/1, Outer Ring Road, Prashant Vihar, Sector 14, Rohini, New Delhi – 110085',
        'Near Uttari Pitampura, Prashant Vihar & Madhuban Chowk metro', '+91 99537 74123\n+91 99999 04123'],
      ['Dwarka', 'Plot No 112, Sewak Park, Azad Hind Fauz Marg, Dwarka Mor, New Delhi – 110059',
        'Near Dwarka Mor metro', '+91 99114 64123\n+91 97113 84123'],
    ].entries()) await insert('branches', { name: b[0], address: b[1], landmark: b[2], phones: b[3], sort: i });

    for (const p of [
      ['About Us', 'about', 'Practical, personalised German instruction for over 7 years.',
        '## Who we are\n\nEdexo is a language training institute in Delhi specialising in German, from beginner (A1) to proficiency (C2). We teach online and at our Rohini and Dwarka centres.\n\n## What we offer\n\n- German courses at every level from A1 to C2\n- French, Italian and Japanese courses\n- Exam preparation\n- Guidance for studying or working in Germany\n\nEvery course starts with a free demo class.'],
      ['German Language Classes', 'german-language', 'Learn German from A1 to C2, online or offline.',
        '## German classes in Delhi\n\nOur German courses cover every level from A1 to C2. Choose online or offline batches at Rohini or Dwarka, and start with a free demo class.'],
      ['French Language Classes', 'french-language', 'Beginner French, online or offline.',
        '## French classes in Delhi\n\nStart with French A1: pronunciation, basics and everyday phrases, with a free demo class.'],
      ['Privacy Policy', 'privacy-policy', '', '## Privacy Policy\n\nEdit this page from the admin panel.'],
      ['Terms of Use', 'terms-of-use', '', '## Terms of Use\n\nEdit this page from the admin panel.'],
    ]) await insert('pages', { title: p[0], slug: p[1], subtitle: p[2], content: p[3] });

    const menus = [
      ['header', 'Home', '/'], ['header', 'About Us', '/about'], ['header', 'Courses', '/courses'],
      ['header', 'German Language', '/german-language'], ['header', 'French Language', '/french-language'],
      ['header', 'Blog', '/blog'], ['header', 'Contact', '/contact'],
      ['footer_useful', 'About Us', '/about'], ['footer_useful', 'German Language', '/german-language'],
      ['footer_useful', 'French Language', '/french-language'], ['footer_useful', 'Privacy Policy', '/privacy-policy'],
      ['footer_useful', 'Terms of Use', '/terms-of-use'],
      ['footer_courses', 'German A1 – C2', '/courses?language=german'], ['footer_courses', 'French A1', '/courses/french-a1'],
      ['footer_courses', 'Italian', '/courses/italian'], ['footer_courses', 'Japanese', '/courses/japanese'],
    ];
    for (const [i, m] of menus.entries()) await insert('menu_items', { location: m[0], label: m[1], href: m[2], sort: i });

    await client.query('commit');
    console.log('[seed] done');
  } catch (e) {
    await client.query('rollback');
    throw e;
  }
}


/* ---------- one-time upgrades for databases seeded by an earlier version ---------- */
const OLD_REDIRECTS = [
  ['/course/german-language-course-a1-level', '/courses/german-a1'], ['/course/german-language-course-a2-level', '/courses/german-a2'],
  ['/course/german-language-course-b1-level', '/courses/german-b1'], ['/course/german-language-course-b2-level', '/courses/german-b2'],
  ['/course/german-language-course-c1-level', '/courses/german-c1'], ['/course/german-language-course-c2-level', '/courses/german-c2'],
  ['/course/french-language-course-a1-level', '/courses/french-a1'], ['/course/japanese-language-classes', '/courses/japanese'],
  ['/course/italian-language-course', '/courses/italian'],
  ['/german-a1-level', '/courses/german-a1'], ['/german-a2-level', '/courses/german-a2'], ['/german-b1-level', '/courses/german-b1'],
  ['/german-b2-level', '/courses/german-b2'], ['/german-c1-level', '/courses/german-c1'], ['/german-c2-level', '/courses/german-c2'],
  ['/french-a1-level', '/courses/french-a1'], ['/japanese', '/courses/japanese'], ['/italian', '/courses/italian'],
  ['/german-language-classes-a1-c2', '/german-language'], ['/german-course-highlights', '/german-language'],
  ['/french-language-classes-a1-level-c2-level', '/french-language'], ['/foreign-language', '/courses'],
  ['/korean', '/courses'], ['/chinese', '/courses'], ['/spanish', '/courses'], ['/russian', '/courses'], ['/arabic', '/courses'],
  ['/contact-us', '/contact'], ['/about-us', '/about'], ['/blogs', '/blog'],
  ['/enroll-now', '/contact'], ['/register-now', '/contact'], ['/login', '/'], ['/student/dashboard', '/'],
  ['/blog/german-a1-level-courses-in-dwarka-start-learning-german-today', '/blog/german-a1-course-in-dwarka'],
  ['/blog/how-to-learn-german-fast-but-right-10-steps-for-more-effectively-studying', '/blog/learn-german-effectively-in-10-steps'],
  ['/blog/study-in-germany-made-simple-with-edexo', '/blog/studying-in-germany-simplified'],
  ['/blog/blog-1', '/blog'], ['/blog/blog-2', '/blog'], ['/blog/blog-3', '/blog'], ['/blog/blog-4', '/blog'], ['/blog/blog-5', '/blog'],
];

const CITY_PAGES = [
  ['German Language Classes for Mumbai (Online)', 'german-language-courses-classes-mumbai', 'Mumbai'],
  ['German Classes for Pune (Online)', 'german-classes-in-pune', 'Pune'],
  ['German Language Classes for Jaipur (Online)', 'german-language-classes-in-jaipur', 'Jaipur'],
];

async function upgrades() {
  const { rows } = await client.query('select data from settings where id = 1');
  if (!rows.length) return;
  const data = rows[0].data || {};
  const done = new Set(data._upgrades || []);
  const apply = async (id, fn) => { if (done.has(id)) return; await fn(data); done.add(id); console.log(`[seed] upgrade ${id} applied`); };

  await apply('2026-10-seo-1', async (d) => {
    const defaults = {
      robotsIndex: true, footerLocationsTitle: 'Our Centres',
      creditText: 'Developed by Custom E Solution', creditUrl: 'http://customesolution.com/',
      coursesSeoTitle: 'German, French, Italian & Japanese Courses in Delhi',
      coursesSeoDescription: 'German A1 to C2, French, Italian and Japanese courses at Edexo Rohini and Dwarka, Delhi — online and offline batches with a free demo class.',
      blogSeoTitle: 'German Learning Blog — Tips & Study in Germany Guides',
      blogSeoDescription: 'Tips, guides and news on learning German and studying or working in Germany from the Edexo team.',
      contactSeoTitle: 'Contact Edexo — Rohini & Dwarka, Delhi',
      contactSeoDescription: 'Visit Edexo in Rohini or Dwarka, Delhi, call us, or send a message to book a free German demo class.',
    };
    for (const [k, v] of Object.entries(defaults)) if (d[k] === undefined) d[k] = v;
    for (const [i, [from, to]] of OLD_REDIRECTS.entries()) {
      await client.query('insert into redirects (from_path, to_path, permanent, sort) values ($1,$2,true,$3) on conflict (from_path) do nothing', [from, to, i]);
    }
    for (const [title, slug, city] of CITY_PAGES) {
      const content = `## Learn German from ${city} with Edexo\n\nEdexo runs live **online German classes** that you can join from ${city}, with the same trainers and course plan as our Rohini and Dwarka centres in Delhi.\n\n- Every level from **A1 to C2**\n- Small live batches with an expert trainer\n- Exam preparation and guidance for studying or working in Germany\n- Start with a **free demo class**\n\n[See all German courses](/courses?language=german)`;
      await client.query(
        `insert into pages (title, slug, subtitle, content, seo_title, seo_description) values ($1,$2,$3,$4,$5,$6) on conflict (slug) do nothing`,
        [title, slug, `Live online German classes for learners in ${city}, A1 to C2.`, content,
          `German Classes in ${city} — Online A1 to C2 | Edexo`, `Join live online German classes from ${city} with Edexo. A1 to C2 levels, expert trainers, exam preparation and a free demo class.`],
      );
    }
    const { rows: m } = await client.query("select coalesce(max(sort),0) as s from menu_items where location = 'footer_useful'");
    let sort = Number(m[0].s) + 1;
    for (const [, slug, city] of CITY_PAGES) {
      const exists = await client.query('select 1 from menu_items where href = $1', [`/${slug}`]);
      if (!exists.rows.length) await client.query("insert into menu_items (label, href, location, sort) values ($1,$2,'footer_useful',$3)", [`German Classes in ${city}`, `/${slug}`, sort++]);
    }
  });

  await apply('2026-10-content-v2', async (d) => {
    const C = await import('../seed/content-v2.mjs');
    await client.query('begin');
    try {
      for (const [k, v] of Object.entries(C.settings)) d[k] = v;
      d.footerUsefulTitle = C.settings.footerUsefulTitle;

      const mediaOf = async (sql, args) => (await client.query(sql, args)).rows[0]?.image_id ?? null;
      const slugMap = {}; // old course slug -> new
      const pageCols = ['title', 'subtitle', 'kind', 'group_name', 'content', 'highlights_title', 'highlights', 'faqs', 'cta_title', 'cta_text', 'disclaimer', 'show_enquiry', 'sort', 'seo_title', 'seo_description'];

      // programs + courses
      for (const p of C.programs) {
        if (p.oldSlug) await client.query('update languages set slug = $1 where slug = $2 and not exists (select 1 from languages where slug = $1)', [p.slug, p.oldSlug]);
        const vals = {
          name: p.name, code: p.code, intro: p.intro ?? '', category: p.category, title: p.title ?? '', tagline: p.tagline ?? '',
          description: p.description ?? '', highlights: p.highlights ?? '', exam_prep: p.examPrep ?? '', fee_note: p.feeNote ?? '',
          level_label: p.levelLabel ?? 'Level', faqs: p.faqs ?? '', icon: p.icon ?? (p.category === 'kids' ? 'kids' : 'languages'),
          show_on_home: !!p.showOnHome, home_title: p.homeTitle ?? '', home_blurb: p.homeBlurb ?? '',
          seo_title: p.seoTitle ?? '', seo_description: p.seoDescription ?? '', sort: p.sort, active: true,
        };
        const keys = Object.keys(vals);
        const { rows: ex } = await client.query('select id from languages where slug = $1', [p.slug]);
        let langId;
        if (ex.length) {
          langId = ex[0].id;
          await client.query(`update languages set ${keys.map((k, i) => `"${k}" = $${i + 2}`).join(', ')}, updated_at = now() where id = $1`, [langId, ...keys.map((k) => vals[k])]);
        } else langId = await insert('languages', { slug: p.slug, ...vals });

        let firstImg = null;
        for (const c of p.courses) {
          if (c.oldSlug) {
            const r = await client.query('update courses set slug = $1 where slug = $2 and not exists (select 1 from courses where slug = $1) returning id', [c.slug, c.oldSlug]);
            if (r.rows.length) slugMap[c.oldSlug] = c.slug;
          }
          const cv = {
            language_id: langId, title: c.title, level: c.level, price: c.price ?? null, price_offline: c.priceOffline ?? null, mrp: c.mrp ?? null,
            duration: c.duration ?? '', mode: 'Online / Offline', short_desc: c.shortDesc ?? '', description: c.description ?? '',
            highlights: c.highlights ?? '', who_should_join: c.whoShouldJoin ?? '', outcomes: c.outcomes ?? '', format: c.format ?? '',
            study_material: c.studyMaterial ?? '', exam_prep: c.examPrep ?? '', timings: c.timings ?? '', eligibility: c.eligibility ?? '',
            faqs: c.faqs ?? '', sort: c.sort, published: true, featured: p.slug === 'german-language-course' && c.sort < 3,
            seo_title: `${c.title} Course — Fees, Duration & Syllabus | Edexo`.slice(0, 70),
            seo_description: `${c.title}${c.level && !c.title.includes(c.level) ? ` (${c.level})` : ''} at Edexo: ${c.shortDesc ?? ''} Online and offline classes with a free demo.`.slice(0, 160),
          };
          const ck = Object.keys(cv);
          const { rows: ce } = await client.query('select id, image_id from courses where slug = $1', [c.slug]);
          if (ce.length) {
            await client.query(`update courses set ${ck.map((k, i) => `"${k}" = $${i + 2}`).join(', ')}, updated_at = now() where id = $1`, [ce[0].id, ...ck.map((k) => cv[k])]);
            firstImg ??= ce[0].image_id;
          } else await insert('courses', { slug: c.slug, ...cv });
        }
        if (firstImg) await client.query('update languages set image_id = coalesce(image_id, $1) where id = $2', [firstImg, langId]);
      }
      // Japanese crash / junior courses are discontinued
      await client.query("update courses set published = false where slug ilike '%crash%' or slug ilike '%junior-japanese%'");
      // images for new courses: reuse their program's image, else any course image
      const { rows: pool } = await client.query('select distinct image_id from courses where image_id is not null order by image_id');
      const { rows: noImg } = await client.query('select c.id, l.image_id as limg from courses c left join languages l on l.id = c.language_id where c.image_id is null order by c.id');
      for (const [i, r] of noImg.entries()) {
        const img = r.limg ?? pool[i % Math.max(pool.length, 1)]?.image_id ?? null;
        if (img) await client.query('update courses set image_id = $1 where id = $2', [img, r.id]);
      }
      const { rows: noLangImg } = await client.query('select id from languages where image_id is null order by sort');
      for (const [i, r] of noLangImg.entries()) {
        const img = pool[(i + 1) % Math.max(pool.length, 1)]?.image_id;
        if (img) await client.query('update languages set image_id = $1 where id = $2', [img, r.id]);
      }

      // pages
      for (const pg of C.pages) {
        if (pg.oldSlug) await client.query('update pages set slug = $1 where slug = $2 and not exists (select 1 from pages where slug = $1)', [pg.slug, pg.oldSlug]);
        const v = {
          title: pg.title, subtitle: pg.subtitle ?? '', kind: pg.kind ?? 'page', group_name: pg.groupName ?? '', content: pg.content ?? '',
          highlights_title: pg.highlightsTitle ?? '', highlights: pg.highlights ?? '', faqs: pg.faqs ?? '', cta_title: pg.ctaTitle ?? '',
          cta_text: pg.ctaText ?? '', disclaimer: pg.disclaimer ?? '', show_enquiry: pg.showEnquiry ?? true, sort: pg.sort ?? 0,
          seo_title: pg.seoTitle ?? '', seo_description: pg.seoDescription ?? '',
        };
        const { rows: pe } = await client.query('select id from pages where slug = $1', [pg.slug]);
        if (pe.length) await client.query(`update pages set ${pageCols.map((k, i) => `"${k}" = $${i + 2}`).join(', ')}, published = true, updated_at = now() where id = $1`, [pe[0].id, ...pageCols.map((k) => v[k])]);
        else await insert('pages', { slug: pg.slug, ...v });
      }
      // old CMS pages replaced by program pages
      await client.query("delete from pages where slug in ('german-language', 'french-language')");
      await client.query("update pages set kind = 'city', content = replace(content, '/courses?language=german', '/german-language-course') where slug in ('german-language-courses-classes-mumbai','german-classes-in-pune','german-language-classes-in-jaipur')");

      // global FAQs, jobs (inactive)
      if (!(await client.query('select 1 from faqs limit 1')).rows.length) {
        for (const [i, [group, home, q, a]] of C.faqs.entries()) await insert('faqs', { group_name: group, show_on_home: home, question: q, answer: a, sort: i });
      }
      if (!(await client.query('select 1 from jobs limit 1')).rows.length) {
        for (const [i, [title, dept]] of C.jobs.entries()) await insert('jobs', { title, department: dept, location: 'Delhi (Rohini / Dwarka)', sort: i, active: false });
      }

      // why choose / features
      await client.query('delete from reasons');
      for (const [i, [title, desc, icon, tone]] of C.reasons.entries()) await insert('reasons', { title, description: desc, icon, tone, sort: i });
      await client.query('delete from features');
      for (const [i, [title, icon, tone]] of C.features.entries()) await insert('features', { title, icon, tone, sort: i });
      await client.query("update stats set value = '11', label = 'Languages', icon = 'languages' where label in ('Language Courses', 'Languages')");

      // menus (header with dropdowns + 3 footer columns)
      await client.query('delete from menu_items');
      for (const [i, [loc, label, href, kids]] of C.menus.entries()) {
        const id = await insert('menu_items', { location: loc, label, href, sort: i });
        for (const [j, [cl, ch]] of (kids ?? []).entries()) await insert('menu_items', { location: loc, label: cl, href: ch, parent_id: id, sort: j });
      }

      // redirects: point old targets at the new URLs, then add the new ones
      const targetMap = { '/german-language': '/german-language-course', '/french-language': '/french-language-course', '/courses?language=german': '/german-language-course', '/terms-of-use': '/terms-and-conditions' };
      for (const [o, n] of Object.entries(slugMap)) targetMap[`/courses/${o}`] = `/${n}`;
      for (const [o, n] of Object.entries(targetMap)) await client.query('update redirects set to_path = $1 where to_path = $2', [n, o]);
      await client.query("update redirects set to_path = '/' || substring(to_path from 10) where to_path like '/courses/%'");
      for (const [i, [from, to]] of C.redirects.entries()) {
        await client.query('insert into redirects (from_path, to_path, permanent, sort) values ($1,$2,true,$3) on conflict (from_path) do update set to_path = excluded.to_path', [from, to, 100 + i]);
      }
      await client.query("update redirects set to_path = '/contact?type=demo' where to_path = '/contact' and from_path in ('/enroll-now','/register-now')");

      // lead pipeline statuses
      await client.query("update enquiries set status = 'converted' where status = 'enrolled'");
      await client.query("update enquiries set status = 'not_interested' where status = 'closed'");
      await client.query('commit');
    } catch (e) { await client.query('rollback'); throw e; }

    // photos → WebP (smaller, faster); logos/icons stay PNG
    const { rows: imgs } = await client.query("select id, data from media where mime = 'image/jpeg'");
    for (const r of imgs) {
      const out = await sharp(r.data).webp({ quality: 80 }).toBuffer();
      if (out.length < r.data.length) await client.query("update media set data = $1, mime = 'image/webp', size = $2 where id = $3", [out, out.length, r.id]);
    }
  });

  await apply('2026-10-germany-pages', async () => {
    const { ausbildung, studyInGermany } = await import('../seed/content-v3.mjs');
    await client.query('begin');
    try {
      for (const pg of [ausbildung, studyInGermany]) {
        if (pg.oldSlug) await client.query('update pages set slug = $1 where slug = $2 and not exists (select 1 from pages where slug = $1)', [pg.slug, pg.oldSlug]);
        const v = [pg.title, pg.subtitle, pg.kind, pg.groupName, pg.disclaimer, JSON.stringify(pg.sections), pg.seoTitle, pg.seoDescription, pg.sort];
        const { rows: ex } = await client.query('select id from pages where slug = $1', [pg.slug]);
        if (ex.length) {
          await client.query(`update pages set title=$2, subtitle=$3, kind=$4, group_name=$5, disclaimer=$6, sections=$7::jsonb, seo_title=$8, seo_description=$9, sort=$10,
            content='', highlights='', highlights_title='', faqs='', cta_title='', cta_text='', show_enquiry=false, published=true, updated_at=now() where id=$1`, [ex[0].id, ...v]);
        } else {
          await client.query(`insert into pages (slug, title, subtitle, kind, group_name, disclaimer, sections, seo_title, seo_description, sort, show_enquiry)
            values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,false)`, [pg.slug, ...v]);
        }
        if (pg.oldSlug) {
          await client.query('insert into redirects (from_path, to_path, permanent, sort) values ($1,$2,true,200) on conflict (from_path) do update set to_path = excluded.to_path', [`/${pg.oldSlug}`, `/${pg.slug}`]);
          await client.query('update redirects set to_path = $1 where to_path = $2', [`/${pg.slug}`, `/${pg.oldSlug}`]);
          await client.query('update menu_items set href = $1 where href = $2', [`/${pg.slug}`, `/${pg.oldSlug}`]);
        }
      }
      await client.query("update menu_items set label = 'Ausbildung in Germany' where href = '/ausbildung-in-germany' and label = 'Ausbildung Germany'");
      await client.query('commit');
    } catch (e) { await client.query('rollback'); throw e; }
  });

  await apply('2026-10-locations', async () => {
    const { locations } = await import('../seed/locations.mjs');
    const { rows: br } = await client.query("select id from branches where name ilike 'rohini%' order by sort limit 1");
    const branchId = br[0]?.id ?? null;
    const slugOf = (n) => n.toLowerCase().replace(/\(|\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    for (const [i, [name, cluster, note]] of locations.entries()) {
      const slug = `language-classes-in-${slugOf(name)}`;
      const short = name.replace(/ \(.*\)$/, '');
      await client.query(
        `insert into locations (name, slug, cluster, branch_id, region, area_note, seo_title, seo_description, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (slug) do nothing`,
        [name, slug, cluster, branchId, cluster === 'haryana' ? 'Haryana' : 'Delhi', note,
          `German & Foreign Language Classes in ${short} | Edexo`.slice(0, 70),
          `German, French, Spanish, Japanese & English classes for students in ${short}. A1–C2 courses, exam preparation, online & offline classes near ${short} with a free demo.`.slice(0, 170),
          i],
      );
    }
  });

  await apply('2026-10-social-links', async (d) => {
    d.facebook = 'https://www.facebook.com/goedexo';
    d.instagram = 'https://www.instagram.com/edexo_';
    d.youtube = 'https://www.youtube.com/@EdexoInstitute';
  });

  await apply('2026-10-footer-areas', async () => {
    const { rows: ex } = await client.query("select id from menu_items where href = '/areas-we-serve' and location = 'footer_useful'");
    if (ex.length) return;
    const { rows: m } = await client.query("select coalesce(max(sort),0) as s from menu_items where location = 'footer_useful'");
    await client.query("insert into menu_items (label, href, location, sort) values ('Areas We Serve', '/areas-we-serve', 'footer_useful', $1)", [Number(m[0].s) + 1]);
  });

  await apply('2026-10-refund-policy', async () => {
    const { refundPolicy: r } = await import('../seed/refund-policy.mjs');
    await client.query(
      "update pages set content = $1, subtitle = $2, seo_description = $3, published = true, updated_at = now() where slug = 'refund-policy'",
      [r.content, r.subtitle, r.seoDescription],
    );
  });

  await apply('2026-10-share-logo', async (d) => {
    d.ogImageId = await addImage('share-logo.png', 'Edexo');
  });

  await apply('2026-10-hide-credit', async (d) => {
    d.creditText = '';
    d.creditUrl = '';
  });

  await apply('2026-10-batches', async (d) => {
    if (d.batchesOnCourses === undefined) d.batchesOnCourses = true;
    if (d.batchesLowSeats === undefined) d.batchesLowSeats = 5;
    if (d.batchesKeepDays === undefined) d.batchesKeepDays = 0;
    // header: "Upcoming Batches" inside the Language Programs dropdown, just above "All Courses & Fees"
    const { rows: par } = await client.query("select id from menu_items where location = 'header' and parent_id is null and href = '/courses' limit 1");
    const has = await client.query("select 1 from menu_items where href = '/upcoming-batches'");
    if (!has.rows.length) {
      if (par.length) {
        const { rows: all } = await client.query("select id, sort from menu_items where parent_id = $1 and href = '/courses' limit 1", [par[0].id]);
        const sort = all.length ? all[0].sort : 99;
        if (all.length) await client.query('update menu_items set sort = sort + 1 where id = $1', [all[0].id]);
        await client.query("insert into menu_items (label, href, location, parent_id, description, sort) values ('Upcoming Batches', '/upcoming-batches', 'header', $1, 'New batch dates & timings', $2)", [par[0].id, sort]);
      }
      const { rows: m } = await client.query("select coalesce(max(sort),0) as s from menu_items where location = 'footer_useful'");
      await client.query("insert into menu_items (label, href, location, sort) values ('Upcoming Batches', '/upcoming-batches', 'footer_useful', $1)", [Number(m[0].s) + 1]);
    }
    for (const from of ['/new-batch', '/new-batches', '/batches', '/upcoming-batch', '/batch-schedule']) {
      await client.query('insert into redirects (from_path, to_path, permanent, sort) values ($1, $2, true, 900) on conflict (from_path) do nothing', [from, '/upcoming-batches']);
    }
  });

  await apply('2026-10-rohini-seo', async (d) => {
    // client brief (24 Oct): rank for German language courses in Rohini, Delhi
    d.seoTitle = 'German Language Institute in Rohini, Delhi | Edexo';
    d.seoDescription = 'Looking for German language classes in Rohini, Delhi? Join Edexo for German A1, A2, B1 and B2 courses with online and offline learning options. Contact us for course fees and upcoming batches.';
    d.heroTitle = 'German Language Courses in Rohini, Delhi –';
    d.heroHighlight = 'A1 to C2';
    d.heroText = 'Join Edexo, a German language institute in Rohini, Delhi, for German A1, A2, B1 and B2 courses — offline at our Rohini centre or live online. We also teach French, Spanish, Japanese, Chinese and English.';
    d.germanEyebrow = 'German A1–C2 in Rohini';
    d.germanTitle = 'German Language Classes in Rohini – A1 to C2';
    d.germanText = 'German A1, A2, B1 and B2 courses for study, work, exams and everyday communication — offline at our Rohini centre or online. Same fees online and offline.';
    d.aboutTitle = 'Why Choose Edexo for German in Rohini?';

    const { rows: br } = await client.query("select address from branches where name ilike 'rohini%' order by sort limit 1");
    const addr = br[0]?.address || 'Prashant Vihar, Sector 14, Rohini, New Delhi';
    const courseSeo = {
      'german-a1-course': ['German A1 Course in Rohini, Delhi – Fees & Batches | Edexo', 'Start German from zero with the German A1 course at Edexo Rohini, Delhi — offline classes at our Prashant Vihar centre or live online. Fees, batches & free demo.'],
      'german-a2-course': ['German A2 Course in Rohini, Delhi – Fees & Batches | Edexo', 'German A2 course in Rohini, Delhi for learners who finished A1 — offline at Edexo Rohini or live online. Check fees, upcoming batches and book a free demo.'],
      'german-b1-course': ['German B1 Course in Rohini, Delhi – Fees & Batches | Edexo', 'German B1 course in Rohini, Delhi for study, work and Ausbildung in Germany — offline at Edexo Rohini or online, with exam practice. Fees, batches & free demo.'],
      'german-b2-course': ['German B2 Course in Rohini, Delhi – Fees & Batches | Edexo', 'German B2 course in Rohini, Delhi — upper-intermediate German for university, jobs and B2 exams. Offline at Edexo Rohini or live online. Fees & batches.'],
      'german-c1-course': ['German C1 Course in Rohini, Delhi & Online | Edexo', 'Advanced German C1 course at Edexo Rohini, Delhi or live online — academic and professional German with exam preparation. Fees, batches & free demo.'],
      'german-c2-course': ['German C2 Course in Rohini, Delhi & Online | Edexo', 'German C2 mastery course at Edexo Rohini, Delhi or live online — precise, nuanced German for academic and professional use. Fees & free demo.'],
    };
    for (const [slug, [title, desc]] of Object.entries(courseSeo)) {
      await client.query('update courses set seo_title = $2, seo_description = $3, updated_at = now() where slug = $1', [slug, title, desc]);
    }
    await client.query("update languages set seo_title = 'German Language Course A1–C2 in Delhi (Rohini) & Online | Edexo', updated_at = now() where slug = 'german-language-course'");
    // the general Rohini area page targets all languages; the new page owns the German keywords
    await client.query("update locations set seo_title = 'Foreign Language Classes in Rohini, Delhi – French, Spanish & More | Edexo', updated_at = now() where slug = 'language-classes-in-rohini'");

    // menus: header Language Programs dropdown + footer
    const path = '/german-language-course-in-rohini';
    const has = await client.query('select 1 from menu_items where href = $1', [path]);
    if (!has.rows.length) {
      const { rows: par } = await client.query("select id from menu_items where location = 'header' and parent_id is null and href = '/courses' limit 1");
      if (par.length) {
        const { rows: g } = await client.query("select sort from menu_items where parent_id = $1 and href = '/german-language-course' limit 1", [par[0].id]);
        const after = g.length ? g[0].sort : 0;
        await client.query('update menu_items set sort = sort + 1 where parent_id = $1 and sort > $2', [par[0].id, after]);
        await client.query("insert into menu_items (label, href, location, parent_id, description, sort) values ('German Classes in Rohini', $1, 'header', $2, 'Offline & online, A1–B2', $3)", [path, par[0].id, after + 1]);
      }
      const { rows: m } = await client.query("select coalesce(min(sort),0) as s from menu_items where location = 'footer_courses'");
      await client.query("insert into menu_items (label, href, location, sort) values ('German Classes in Rohini', $1, 'footer_courses', $2)", [path, Number(m[0].s) - 1]);
    }
    for (const from of ['/german-classes-in-rohini', '/german-course-in-rohini', '/german-institute-in-rohini', '/german-language-institute-in-rohini', '/german-language-classes-in-rohini', '/german-classes-rohini']) {
      await client.query('insert into redirects (from_path, to_path, permanent, sort) values ($1, $2, true, 950) on conflict (from_path) do nothing', [from, path]);
    }

    // home page FAQs (shown first)
    const homeFaqs = [
      ['Where is Edexo\'s German language institute in Rohini?', `Our Rohini centre is at ${addr}. You can visit for a free German demo class, or join our live online classes from anywhere.`],
      ['Which German courses can I join in Rohini?', 'We offer German A1, A2, B1 and B2 courses — and C1 and C2 — as offline classes at our Rohini centre and as live online classes. See the German Language Course in Rohini page for fees and upcoming batches.'],
      ['Are German fees the same for online and offline classes?', 'Yes. German course fees are the same for online and offline classes. The full fee table is on our Courses & Fees page.'],
    ];
    for (const [i, [q, a]] of homeFaqs.entries()) {
      const ex = await client.query('select 1 from faqs where question = $1', [q]);
      if (!ex.rows.length) await client.query("insert into faqs (question, answer, group_name, show_on_home, sort) values ($1, $2, 'German in Rohini', true, $3)", [q, a, -10 + i]);
    }
  });

  await apply('2026-10-image-speed', async (d) => {
    // logos and favicon load on every page — shrink oversized ones (keeps transparency)
    const jobs = [['logoId', 'logo'], ['logoWhiteId', 'logo'], ['faviconId', 'icon']];
    for (const [key, kind] of jobs) {
      const id = Number(d[key]);
      if (!id) continue;
      const { rows } = await client.query('select data, mime, size from media where id = $1', [id]);
      const r = rows[0];
      if (!r || r.size < 40000 || !/^image\/(png|jpe?g|webp)$/.test(r.mime)) continue;
      const out = kind === 'icon'
        ? await sharp(r.data).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9, palette: true }).toBuffer()
        : await sharp(r.data).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
      const mime = kind === 'icon' ? 'image/png' : 'image/webp';
      if (out.length < r.size) await client.query('update media set data = $1, mime = $2, size = $3 where id = $4', [out, mime, out.length, id]);
    }
  });

  await apply('2026-11-gtm', async (d) => {
    // client's Google Tag Manager container (Admin → Analytics & tracking); only set if nobody entered one
    if (!String(d.gtmId || '').trim()) d.gtmId = 'GTM-K3XJPMCS';
  });

  await apply('2026-11-seo-titles-keywords', async (d) => {
    // SEO audit (Nov 2026): every Google title 55+ characters, and meta keywords on every page
    const A = await import('../src/lib/seo-auto.mjs');
    const short = (t) => A.brandTitle(t).length < A.TITLE_MIN;
    const fix = (t) => A.longTitle(t);

    // fixed pages (titles live in Settings)
    const CURATED = {
      seoTitle: 'German Language Institute in Delhi – A1 to C2 Course | Edexo',
      contactSeoTitle: 'Contact Edexo – Language Institute in Rohini & Dwarka, Delhi',
    };
    const MAIN = {
      seoTitle: d.siteName || 'Edexo',
      coursesSeoTitle: 'Courses & Fees',
      blogSeoTitle: 'Language Learning Blog — Tips, Exams & Study Abroad',
      contactSeoTitle: 'Contact Edexo — Rohini & Dwarka, Delhi',
      faqsSeoTitle: 'FAQs — Courses, Fees, Online Classes & Exams',
      areasSeoTitle: 'Areas We Serve — Language Classes across North & North-West Delhi | Edexo',
      enrollSeoTitle: 'Enroll Now — Choose Your Course & Pay Online',
      batchesSeoTitle: 'Upcoming Batches — German & Foreign Language Classes',
      rohiniSeoTitle: 'German Language Course in Rohini, Delhi – A1 to B2 | Edexo',
    };
    for (const [k, def] of Object.entries(MAIN)) {
      const cur = String(d[k] || '').trim() || def;
      if (short(cur)) d[k] = CURATED[k] || fix(cur);
    }
    const MAIN_KW = {
      seoKeywords: 'German language institute in Delhi, German classes in Rohini, German course in Delhi, German A1 to C2 course, foreign language institute in Delhi, French classes in Delhi, Japanese classes in Delhi, IELTS coaching in Rohini, online German classes, Edexo',
      coursesSeoKeywords: 'language course fees Delhi, German course fees, German A1 course fees, French course fees, Japanese course fees, foreign language courses in Delhi, online language courses, Edexo courses',
      blogSeoKeywords: 'learn German blog, German learning tips, study in Germany guide, Ausbildung in Germany, Goethe exam tips, IELTS tips, language learning blog, Edexo blog',
      contactSeoKeywords: 'Edexo contact, Edexo Rohini address, Edexo Dwarka, German institute contact number Delhi, book free German demo class, language institute near me Rohini, Edexo',
      faqsSeoKeywords: 'German course FAQs, language course fees questions, online language classes FAQs, Goethe exam questions, study in Germany FAQs, Edexo FAQs',
      areasSeoKeywords: 'language classes near me, German classes near Rohini, German classes in Pitampura, language institute in North Delhi, German classes in North West Delhi, foreign language classes Delhi NCR, Edexo',
      enrollSeoKeywords: 'enroll German course, German course admission Delhi, join language course online, pay German course fees online, Edexo enroll',
      batchesSeoKeywords: 'German classes new batch, upcoming German batches Delhi, German A1 batch Rohini, weekend German classes, language course batch timings, Edexo batches',
      rohiniSeoKeywords: 'German language course in Rohini, German classes in Rohini, German institute in Rohini, German A1 course Rohini, German coaching Rohini Delhi, Goethe exam preparation Rohini, Edexo Rohini',
    };
    for (const [k, v] of Object.entries(MAIN_KW)) if (!String(d[k] || '').trim()) d[k] = v;

    // programs
    for (const l of (await client.query('select id, name, title, seo_title, seo_keywords from languages')).rows) {
      const eff = (l.seo_title || '').trim() || (l.title || '').trim() || l.name;
      const title = short(eff) ? fix(eff) : l.seo_title;
      const kw = (l.seo_keywords || '').trim() || A.programKeywords({ name: l.name, title: l.title });
      await client.query('update languages set seo_title = $1, seo_keywords = $2 where id = $3', [title || '', kw, l.id]);
    }
    // level courses (an empty SEO title uses the generated "… Course in Delhi & Online – Fees …" title, already 55+)
    for (const c of (await client.query(`select c.id, c.title, c.level, c.seo_title, c.seo_keywords, l.name as lang, l.category
      from courses c left join languages l on l.id = c.language_id`)).rows) {
      const title = (c.seo_title || '').trim() && short(c.seo_title) ? fix(c.seo_title) : c.seo_title;
      const kw = (c.seo_keywords || '').trim() || A.courseKeywords({ title: c.title, language: c.category === 'kids' ? '' : c.lang, level: c.level });
      await client.query('update courses set seo_title = $1, seo_keywords = $2 where id = $3', [title || '', kw, c.id]);
    }
    // pages
    const PAGE_CURATED = { franchise: 'Edexo Franchise — Start a Language Training Centre in India' };
    for (const p of (await client.query('select id, slug, title, kind, seo_title, seo_keywords from pages')).rows) {
      const eff = (p.seo_title || '').trim() || p.title;
      const title = short(eff) ? (PAGE_CURATED[p.slug] || fix(eff)) : p.seo_title;
      const kw = (p.seo_keywords || '').trim() || A.pageKeywords({ title: eff, kind: p.kind, slug: p.slug });
      await client.query('update pages set seo_title = $1, seo_keywords = $2 where id = $3', [title || '', kw, p.id]);
    }
    // locations
    for (const l of (await client.query('select id, name, seo_title, seo_keywords from locations')).rows) {
      const place = l.name.replace(/ \(.*\)$/, '');
      const eff = (l.seo_title || '').trim() || `German & Foreign Language Classes in ${place}`;
      const title = short(eff) ? fix(eff) : l.seo_title;
      const kw = (l.seo_keywords || '').trim() || A.locationKeywords({ place });
      await client.query('update locations set seo_title = $1, seo_keywords = $2 where id = $3', [title || '', kw, l.id]);
    }
    // blog posts
    for (const p of (await client.query('select id, slug, title, category, seo_title, seo_keywords from posts')).rows) {
      const eff = (p.seo_title || '').trim() || p.title;
      const title = short(eff) ? fix(eff) : p.seo_title;
      const kw = (p.seo_keywords || '').trim() || A.pageKeywords({ title: eff, kind: 'post', category: p.category, slug: `blog/${p.slug}` });
      await client.query('update posts set seo_title = $1, seo_keywords = $2 where id = $3', [title || '', kw, p.id]);
    }
  });

  await apply('2026-12-google-tag', async (d) => {
    // Edexo Google Analytics — Google tag GT-WV8VFFK9 (client, 1 Dec 2026)
    if (!String(d.ga4Id || '').trim()) d.ga4Id = 'GT-WV8VFFK9';
  });

  await apply('2026-12-search-console-2', async (d) => {
    // second Google Search Console verification code (client, 8 Dec 2026); keep any existing code
    const code = 'rV8D0ezJ-r-mUFpcilDx4le00Vo7OhoRLczNoHmhOgg';
    const cur = String(d.googleVerification || '').split(/[\s,]+/).filter(Boolean);
    if (!cur.includes(code)) d.googleVerification = [...cur, code].join(', ');
  });

  data._upgrades = [...done];
  await client.query('update settings set data = $1, updated_at = now() where id = 1', [JSON.stringify(data)]);
}

try {
  await seedContent();
  await upgrades();
  await ensureAdmin();
  await resetAdminPassword();
} finally {
  await client.end();
}
