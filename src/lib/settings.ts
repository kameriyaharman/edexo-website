import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { EMAIL_DEFAULTS } from '@/lib/email-defaults';

export type FieldType = 'text' | 'textarea' | 'lines' | 'markdown' | 'number' | 'boolean' | 'image' | 'select' | 'date' | 'url' | 'secret' | 'blocks' | 'time';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  help?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  /** shown inside the input on the left, e.g. ₹ */
  prefix?: string;
  /** shows a live character counter */
  maxLength?: number;
  /** admin form card this field is shown in (defaults to "Details") */
  group?: string;
  /** quick-pick values offered under a text input (the admin can still type anything) */
  suggestions?: string[];
  /** value shown in the admin form while nothing is saved yet (e.g. a default email template) */
  default?: string;
  /** textarea height */
  rows?: number;
}

export interface SettingsGroup {
  key: string;
  title: string;
  description?: string;
  fields: FieldDef[];
}

/** Everything on the site that is not a list lives here, grouped for the admin "Site settings" screen. */
export const settingsGroups: SettingsGroup[] = [
  {
    key: 'general', title: 'Brand & contact',
    fields: [
      { name: 'siteName', label: 'Site name', type: 'text', required: true },
      { name: 'tagline', label: 'Tagline', type: 'text' },
      { name: 'logoId', label: 'Logo (for light backgrounds)', type: 'image' },
      { name: 'logoWhiteId', label: 'Logo (for the dark footer)', type: 'image' },
      { name: 'faviconId', label: 'Favicon / app icon (square)', type: 'image' },
      { name: 'primaryPhone', label: 'Main phone number', type: 'text' },
      { name: 'whatsapp', label: 'WhatsApp number (digits with country code, e.g. 919953774123)', type: 'text' },
      { name: 'email', label: 'Email', type: 'text' },
      { name: 'facebook', label: 'Facebook URL', type: 'url' },
      { name: 'instagram', label: 'Instagram URL', type: 'url' },
      { name: 'youtube', label: 'YouTube URL', type: 'url' },
      { name: 'linkedin', label: 'LinkedIn URL', type: 'url' },
      { name: 'showWhatsappButton', label: 'Show floating WhatsApp button', type: 'boolean' },
    ],
  },
  {
    key: 'header', title: 'Header',
    fields: [
      { name: 'topbarItems', label: 'Top bar items (one per line)', type: 'lines' },
      { name: 'headerCtaLabel', label: 'Header button label', type: 'text' },
      { name: 'headerCtaHref', label: 'Header button link', type: 'text' },
      { name: 'enrollLabel', label: '"Enroll Now" button in the top bar & mobile menu (empty = hide)', type: 'text', placeholder: 'Enroll Now' },
      { name: 'enrollHref', label: '"Enroll Now" link', type: 'text', placeholder: '/enroll' },
      { name: 'signInLabel', label: 'Sign-in link label', type: 'text' },
      { name: 'signInHref', label: 'Sign-in link URL (leave empty to hide)', type: 'text' },
    ],
  },
  {
    key: 'hero', title: 'Home — hero',
    fields: [
      { name: 'heroEyebrow', label: 'Small label above heading (tagline)', type: 'text' },
      { name: 'heroTitle', label: 'Heading', type: 'text' },
      { name: 'heroHighlight', label: 'Heading — highlighted (orange) part', type: 'text' },
      { name: 'heroText', label: 'Paragraph', type: 'textarea' },
      { name: 'heroSubtext', label: 'Second paragraph (smaller)', type: 'textarea' },
      { name: 'heroPrimaryLabel', label: 'Primary button label', type: 'text' },
      { name: 'heroPrimaryHref', label: 'Primary button link', type: 'text' },
      { name: 'heroWhatsappLabel', label: 'WhatsApp button label (empty = hide)', type: 'text' },
      { name: 'heroSecondaryLabel', label: 'Third link label', type: 'text' },
      { name: 'heroSecondaryHref', label: 'Third link', type: 'text' },
      { name: 'heroImageId', label: 'Hero photo (portrait, plain background works best)', type: 'image' },
      { name: 'heroBadgesLeft', label: 'Floating card 1 (one item per line)', type: 'lines' },
      { name: 'heroBadgesRight', label: 'Floating card 2 (one item per line)', type: 'lines' },
      { name: 'heroStatValue', label: 'Stat card value', type: 'text' },
      { name: 'heroStatLabel', label: 'Stat card label', type: 'text' },
    ],
  },
  {
    key: 'sections', title: 'Home — section headings',
    description: 'Headings and short texts for each home page block. The cards inside come from Programs, Pages, FAQs etc.',
    fields: [
      { name: 'programsEyebrow', label: 'Programs: small label', type: 'text' },
      { name: 'programsTitle', label: 'Programs: heading', type: 'text' },
      { name: 'programsText', label: 'Programs: text', type: 'textarea' },
      { name: 'aboutEyebrow', label: 'Why Edexo: small label', type: 'text' },
      { name: 'aboutTitle', label: 'Why Edexo: heading', type: 'text' },
      { name: 'aboutText', label: 'Why Edexo: text', type: 'textarea' },
      { name: 'aboutImageId', label: 'Why Edexo: photo', type: 'image' },
      { name: 'germanEyebrow', label: 'German A1–C2: small label', type: 'text' },
      { name: 'germanTitle', label: 'German A1–C2: heading', type: 'text' },
      { name: 'germanText', label: 'German A1–C2: text', type: 'textarea' },
      { name: 'examsEyebrow', label: 'Exams: small label', type: 'text' },
      { name: 'examsTitle', label: 'Exams: heading', type: 'text' },
      { name: 'examsText', label: 'Exams: text', type: 'textarea' },
      { name: 'onlineEyebrow', label: 'Online classes: small label', type: 'text', help: 'Heading, benefits and steps come from the "Online Language Classes" page.' },
      { name: 'classesTitle', label: 'One-to-One & Group: heading', type: 'text' },
      { name: 'abroadEyebrow', label: 'Study & Work Abroad: small label', type: 'text' },
      { name: 'abroadTitle', label: 'Study & Work Abroad: heading', type: 'text' },
      { name: 'abroadText', label: 'Study & Work Abroad: text', type: 'textarea' },
      { name: 'abroadDisclaimer', label: 'Study & Work Abroad: disclaimer', type: 'textarea' },
      { name: 'intlTitle', label: 'International students: heading', type: 'text' },
      { name: 'intlText', label: 'International students: text', type: 'textarea' },
      { name: 'intlButton', label: 'International students: button', type: 'text' },
      { name: 'testimonialsEyebrow', label: 'Reviews: small label', type: 'text' },
      { name: 'testimonialsTitle', label: 'Reviews: heading', type: 'text' },
      { name: 'faqsEyebrow', label: 'FAQs: small label', type: 'text' },
      { name: 'faqsTitle', label: 'FAQs: heading', type: 'text' },
      { name: 'levelsEyebrow', label: 'Levels (old block): small label', type: 'text' },
      { name: 'levelsTitle', label: 'Levels (old block): heading', type: 'text' },
      { name: 'levelsText', label: 'Levels (old block): text', type: 'textarea' },
      { name: 'blogEyebrow', label: 'Blog: small label', type: 'text' },
      { name: 'blogTitle', label: 'Blog: heading', type: 'text' },
      { name: 'branchesTitle', label: 'Centres: heading', type: 'text' },
    ],
  },
  {
    key: 'batches', title: 'Upcoming batches — page text',
    description: 'Text for the /upcoming-batches page. The batches themselves are added in Courses → Upcoming batches.',
    fields: [
      { name: 'batchesTitle', label: 'Page heading', type: 'text', placeholder: 'Upcoming Batches' },
      { name: 'batchesSubtitle', label: 'Text under the heading', type: 'textarea' },
      { name: 'batchesEmpty', label: 'Text when no batch is listed', type: 'textarea', placeholder: 'New batches are being scheduled. Book a free demo and we will share the next start date on WhatsApp.' },
      { name: 'batchesLowSeats', label: 'Show "Only X seats left" when seats are at or below', type: 'number', placeholder: '5' },
      { name: 'batchesKeepDays', label: 'Keep a batch listed for this many days after it starts (0 = hide on the start date)', type: 'number', placeholder: '0' },
      { name: 'batchesOnCourses', label: 'Also show upcoming batches on course and program pages', type: 'boolean' },
      { name: 'batchesNote', label: 'Small note under the list', type: 'textarea', placeholder: 'Batch dates and timings may change. Our team confirms your seat before the batch starts.' },
      { name: 'batchesSeoTitle', label: 'SEO title', type: 'text', maxLength: 60 },
      { name: 'batchesSeoDescription', label: 'SEO description', type: 'textarea', maxLength: 160 },
      { name: 'batchesSeoKeywords', label: 'SEO keywords', type: 'textarea', maxLength: 320 },
    ],
  },
  {
    key: 'visibility', title: 'Home — show / hide sections',
    fields: [
      { name: 'showFeatures', label: 'Feature strip', type: 'boolean' },
      { name: 'showPrograms', label: 'Popular language programs', type: 'boolean' },
      { name: 'showWhy', label: 'Why choose Edexo', type: 'boolean' },
      { name: 'showGerman', label: 'German A1–C2', type: 'boolean' },
      { name: 'showExams', label: 'Exam preparation', type: 'boolean' },
      { name: 'showOnline', label: 'Online classes', type: 'boolean' },
      { name: 'showClasses', label: 'One-to-one & group classes', type: 'boolean' },
      { name: 'showAbroad', label: 'Study & work abroad', type: 'boolean' },
      { name: 'showInternational', label: 'International students', type: 'boolean' },
      { name: 'showTestimonials', label: 'Student reviews', type: 'boolean' },
      { name: 'showStats', label: 'Stats', type: 'boolean' },
      { name: 'showFaqs', label: 'FAQs', type: 'boolean' },
      { name: 'showLevels', label: 'Course levels (old block)', type: 'boolean' },
      { name: 'showBlog', label: 'Latest articles', type: 'boolean' },
      { name: 'showBranches', label: 'Centres', type: 'boolean' },
    ],
  },
  {
    key: 'enquiry', title: 'Forms & page headings',
    fields: [
      { name: 'enquiryTitle', label: 'Demo form / final CTA: heading', type: 'text' },
      { name: 'enquiryText', label: 'Demo form / final CTA: text', type: 'textarea' },
      { name: 'enquiryPoints', label: 'Demo form: tick points (one per line)', type: 'lines' },
      { name: 'enquiryButton', label: 'Demo form: button label', type: 'text' },
      { name: 'enquirySuccess', label: 'Message shown after submitting', type: 'textarea' },
      { name: 'contactTitle', label: 'Contact page: heading', type: 'text' },
      { name: 'contactText', label: 'Contact page: text', type: 'textarea' },
      { name: 'coursesTitle', label: 'Courses & Fees page: heading', type: 'text' },
      { name: 'coursesText', label: 'Courses & Fees page: text', type: 'textarea' },
    ],
  },
  {
    key: 'footer', title: 'Footer',
    fields: [
      { name: 'footerAbout', label: 'About text', type: 'textarea' },
      { name: 'footerUsefulTitle', label: 'Column "Quick Links" heading', type: 'text' },
      { name: 'footerCoursesTitle', label: 'Column "Popular Programs" heading', type: 'text' },
      { name: 'footerSupportTitle', label: 'Column "Support" heading', type: 'text' },
      { name: 'footerLocationsTitle', label: 'Column "Contact" heading (centres)', type: 'text', help: 'The centres themselves are edited under Content → Centres. Links in the other columns: Content → Menus.' },
      { name: 'copyright', label: 'Copyright line ({year} = current year)', type: 'text' },
      { name: 'creditText', label: 'Developer credit text', type: 'text', placeholder: 'Developed by Custom E Solution', help: 'Shown next to the copyright line. Leave empty to hide.' },
      { name: 'creditUrl', label: 'Developer credit link', type: 'url', placeholder: 'http://customesolution.com/' },
    ],
  },
  {
    key: 'seo', title: 'SEO',
    description: 'Site-wide SEO. To edit the Google title and description of every page, course, program, location and blog post in one list, open SEO – all pages.',
    fields: [
      { name: 'seoTitle', label: 'Home page title', type: 'text', maxLength: 70, help: 'Shown as the blue link in Google for the home page — aim for 55–60 characters.' },
      { name: 'seoDescription', label: 'Home page description', type: 'textarea', maxLength: 200, help: 'Also used for pages that have no description of their own.' },
      { name: 'seoKeywords', label: 'Home page keywords', type: 'textarea', maxLength: 320, help: 'Comma-separated. Every other page has its own keywords in SEO – all pages.' },
      { name: 'coursesSeoTitle', label: 'Courses & Fees page — title', type: 'text', maxLength: 70 },
      { name: 'coursesSeoDescription', label: 'Courses & Fees page — description', type: 'textarea', maxLength: 170 },
      { name: 'coursesSeoKeywords', label: 'Courses & Fees page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'blogSeoTitle', label: 'Blog page — title', type: 'text', maxLength: 70 },
      { name: 'blogSeoDescription', label: 'Blog page — description', type: 'textarea', maxLength: 170 },
      { name: 'blogSeoKeywords', label: 'Blog page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'contactSeoTitle', label: 'Contact page — title', type: 'text', maxLength: 70 },
      { name: 'contactSeoDescription', label: 'Contact page — description', type: 'textarea', maxLength: 170 },
      { name: 'contactSeoKeywords', label: 'Contact page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'faqsSeoTitle', label: 'FAQs page — title', type: 'text', maxLength: 70 },
      { name: 'faqsSeoDescription', label: 'FAQs page — description', type: 'textarea', maxLength: 170 },
      { name: 'faqsSeoKeywords', label: 'FAQs page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'areasSeoTitle', label: 'Areas We Serve page — title', type: 'text', maxLength: 70 },
      { name: 'areasSeoDescription', label: 'Areas We Serve page — description', type: 'textarea', maxLength: 170 },
      { name: 'areasSeoKeywords', label: 'Areas We Serve page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'enrollSeoTitle', label: 'Enroll page — title', type: 'text', maxLength: 70 },
      { name: 'enrollSeoDescription', label: 'Enroll page — description', type: 'textarea', maxLength: 170 },
      { name: 'enrollSeoKeywords', label: 'Enroll page — keywords', type: 'textarea', maxLength: 320 },
      { name: 'ogImageId', label: 'Social share image (1200×630)', type: 'image', help: 'Shown when a link is shared on WhatsApp, Facebook, LinkedIn.' },
      { name: 'robotsIndex', label: 'Allow Google to index the website', type: 'boolean', help: 'Keep ON for the live site. The Railway preview address is never indexed.' },
      { name: 'googleVerification', label: 'Google Search Console verification code', type: 'text', placeholder: 'content value of the google-site-verification tag', help: 'More than one code? Separate them with a comma — each gets its own tag.' },
      { name: 'bingVerification', label: 'Bing Webmaster verification code', type: 'text' },
      { name: 'llmsIntro', label: 'llms.txt — extra notes for AI assistants', type: 'textarea', rows: 4, help: 'Optional. Added near the top of /llms.txt and /llms-full.txt (both are built automatically from courses, fees, pages and locations).' },
      { name: 'llmsCustom', label: 'llms.txt — replace with my own file', type: 'textarea', rows: 8, help: 'Optional. Paste a complete llms.txt here to serve it instead of the automatic one at /llms.txt. Leave empty for automatic.' },
      { name: 'llmsFullCustom', label: 'llms-full.txt — replace with my own file', type: 'textarea', rows: 8, help: 'Optional. Same as above for /llms-full.txt.' },
    ],
  },
  {
    key: 'rohini', title: 'German in Rohini page',
    description: 'Landing page /german-language-course-in-rohini. Fees, batches, address and phone come automatically from Courses, Batches and Centres. Leave a field empty to use the built-in text.',
    fields: [
      { name: 'rohiniSeoTitle', label: 'Google title', type: 'text', maxLength: 70, placeholder: 'German Language Course in Rohini, Delhi – A1 to B2 | Edexo' },
      { name: 'rohiniSeoDescription', label: 'Google description', type: 'textarea', maxLength: 200 },
      { name: 'rohiniSeoKeywords', label: 'Google keywords', type: 'textarea', maxLength: 320 },
      { name: 'rohiniH1', label: 'Main heading (H1)', type: 'text', placeholder: 'German Language Course in Rohini, Delhi' },
      { name: 'rohiniIntro', label: 'Intro paragraph', type: 'textarea', rows: 5 },
      { name: 'rohiniFaqs', label: 'Extra FAQs', type: 'textarea', rows: 8, help: 'Question on the first line, answer on the next line(s); leave a blank line between FAQs. Added after the built-in FAQs.' },
    ],
  },
  {
    key: 'payments', title: 'Payments (Razorpay)',
    description: 'After an enquiry form is sent, students land on a Thank-you page showing their course and fee with a "Pay Now" button.',
    fields: [
      { name: 'razorpayEnabled', label: 'Show "Pay Now" on the Thank-you page', type: 'boolean', help: 'Needs the Key ID and Key Secret below.' },
      { name: 'razorpayKeyId', label: 'Razorpay Key ID', type: 'text', placeholder: 'rzp_live_… or rzp_test_…', help: 'Razorpay Dashboard → Account & Settings → API Keys.' },
      { name: 'razorpayKeySecret', label: 'Razorpay Key Secret', type: 'secret', help: 'Stored on the server only, never shown on the website. Leave empty to keep the saved secret.' },
      { name: 'razorpayWebhookSecret', label: 'Razorpay Webhook Secret (recommended)', type: 'secret', help: 'Dashboard → Webhooks → add {site}/api/pay/webhook with events payment.captured, payment.failed, order.paid. Leave empty to keep the saved one.' },
      { name: 'paymentBrandName', label: 'Name shown in the payment window', type: 'text', placeholder: 'Edexo' },
      { name: 'thankYouTitle', label: 'Thank-you page: heading', type: 'text', placeholder: 'Thank you! Your enquiry has been received.' },
      { name: 'thankYouText', label: 'Thank-you page: text', type: 'textarea' },
      { name: 'paymentNote', label: 'Note under the Pay Now button', type: 'textarea', placeholder: 'Fees are confirmed by our team before your batch starts…' },
      { name: 'paidText', label: 'Message after a successful payment', type: 'textarea' },
    ],
  },
  {
    key: 'notifications', title: 'Lead alerts & emails (email, WhatsApp, Telegram)',
    description: 'Every new enquiry, demo request, Ausbildung / Study in Germany form, franchise enquiry and job application is sent to the institute by email, WhatsApp and/or Telegram — all free services. Save first, then use the test buttons at the bottom.',
    fields: [
      { name: 'notifyEmailEnabled', label: 'Send an email for every new lead', type: 'boolean', group: 'Email service' },
      { name: 'emailProvider', label: 'Email service', type: 'select', options: [{ value: 'resend', label: 'Resend (free 100 emails/day, 3,000/month)' }, { value: 'brevo', label: 'Brevo (free 300 emails/day)' }], group: 'Email service', help: 'The hosting plan does not allow SMTP, so mail goes through one of these services.' },
      { name: 'emailApiKey', label: 'Email service API key', type: 'secret', help: 'Resend: resend.com → API Keys (starts with re_). Brevo: Settings → SMTP & API → API keys (starts with xkeysib-). Leave empty to keep the saved key.', group: 'Email service' },
      { name: 'emailFrom', label: 'From', type: 'text', placeholder: 'Edexo <website@edexo.in>', help: 'Resend: the domain (edexo.in) must be verified in Resend → Domains. Until then use "Edexo <onboarding@resend.dev>" — that only delivers to the email you signed up to Resend with.', group: 'Email service' },
      { name: 'notifyEmailTo', label: 'Send lead alerts to (email addresses, comma separated)', type: 'text', placeholder: 'info@edexo.in', help: 'Empty = the email in Brand & contact.', group: 'Email service' },
      { name: 'emailBrandColor', label: 'Email header colour', type: 'text', placeholder: '#1B2A6B', group: 'Email service' },
      { name: 'emailButtonColor', label: 'Email button colour', type: 'text', placeholder: '#C24E17', group: 'Email service' },

      { name: 'emailSubjectTpl', label: 'Subject', type: 'text', default: EMAIL_DEFAULTS.emailSubjectTpl, group: 'Email template — lead alert to the institute', help: 'Placeholders: {{name}} {{firstName}} {{phone}} {{email}} {{course}} {{language}} {{level}} {{mode}} {{centre}} {{batch}} {{timing}} {{message}} {{leadId}} {{type}} {{site}} {{sitePhone}} {{siteEmail}} {{date}}.' },
      { name: 'emailHeadingTpl', label: 'Heading (coloured band)', type: 'text', default: EMAIL_DEFAULTS.emailHeadingTpl, group: 'Email template — lead alert to the institute' },
      { name: 'emailBodyTpl', label: 'Message', type: 'textarea', rows: 8, default: EMAIL_DEFAULTS.emailBodyTpl, group: 'Email template — lead alert to the institute', help: 'Blank line = new paragraph. {{details}} = table with every field the student filled. A line like [Button text](https://…) becomes a button. Open in admin / WhatsApp / Call buttons are added on top automatically. ' + 'Placeholders: {{name}} {{firstName}} {{phone}} {{email}} {{course}} {{language}} {{level}} {{mode}} {{centre}} {{batch}} {{timing}} {{message}} {{leadId}} {{type}} {{site}} {{sitePhone}} {{siteEmail}} {{date}}.' },
      { name: 'emailFooterTpl', label: 'Small text at the bottom', type: 'textarea', default: EMAIL_DEFAULTS.emailFooterTpl, group: 'Email template — lead alert to the institute' },

      { name: 'studentReplyEnabled', default: 'false', label: 'Send an automatic thank-you email to the student (when they enter an email)', type: 'boolean', group: 'Auto-reply to the student' },
      { name: 'studentReplyCareer', default: 'false', label: 'Also send it to job applicants (uses the job-application message below)', type: 'boolean', group: 'Auto-reply to the student' },
      { name: 'studentReplyTo', label: 'When the student replies, send the reply to', type: 'text', placeholder: 'info@edexo.in', help: 'Empty = the email in Brand & contact.', group: 'Auto-reply to the student' },
      { name: 'studentReplySubjectTpl', label: 'Subject', type: 'text', default: EMAIL_DEFAULTS.studentReplySubjectTpl, group: 'Auto-reply to the student' },
      { name: 'studentReplyBodyTpl', label: 'Message (enquiries, demos, Ausbildung, Study in Germany, franchise)', type: 'textarea', rows: 12, default: EMAIL_DEFAULTS.studentReplyBodyTpl, group: 'Auto-reply to the student', help: 'Extra placeholder: {{thankYouLink}} = the student\'s own Thank-you / Pay Now page. ' + 'Placeholders: {{name}} {{firstName}} {{phone}} {{email}} {{course}} {{language}} {{level}} {{mode}} {{centre}} {{batch}} {{timing}} {{message}} {{leadId}} {{type}} {{site}} {{sitePhone}} {{siteEmail}} {{date}}.' },
      { name: 'studentReplyCareerBodyTpl', label: 'Message for job applicants ({{course}} = position)', type: 'textarea', rows: 8, default: EMAIL_DEFAULTS.studentReplyCareerBodyTpl, group: 'Auto-reply to the student' },

      { name: 'notifyPaymentEmail', label: 'Email the institute when a fee is paid online (Razorpay)', type: 'boolean', group: 'Payment emails' },
      { name: 'paymentSubjectTpl', label: 'Subject (to the institute)', type: 'text', default: EMAIL_DEFAULTS.paymentSubjectTpl, group: 'Payment emails', help: 'Extra placeholders: {{amount}} {{paymentId}} {{adminLink}}.' },
      { name: 'paymentBodyTpl', label: 'Message (to the institute)', type: 'textarea', rows: 10, default: EMAIL_DEFAULTS.paymentBodyTpl, group: 'Payment emails' },
      { name: 'studentPaymentEmail', default: 'false', label: 'Send a payment confirmation email to the student', type: 'boolean', group: 'Payment emails' },
      { name: 'studentPaymentSubjectTpl', label: 'Subject (to the student)', type: 'text', default: EMAIL_DEFAULTS.studentPaymentSubjectTpl, group: 'Payment emails' },
      { name: 'studentPaymentBodyTpl', label: 'Message (to the student)', type: 'textarea', rows: 10, default: EMAIL_DEFAULTS.studentPaymentBodyTpl, group: 'Payment emails' },
      { name: 'notifyWhatsappEnabled', label: 'Send a WhatsApp message for every new lead (CallMeBot, free)', type: 'boolean', group: 'WhatsApp' },
      { name: 'callmebotRecipients', label: 'WhatsApp numbers and CallMeBot keys (one per line: number apikey)', type: 'lines', placeholder: '919999904123 1234567',
        help: 'Each number gets its own free key: on that phone, save the CallMeBot number shown on callmebot.com (WhatsApp → "Personal" API) and send it the message "I allow callmebot to send me messages". The key comes back on WhatsApp. Free and unofficial — messages can sometimes be late, so keep email on too.', group: 'WhatsApp' },
      { name: 'notifyTelegramEnabled', label: 'Send a Telegram message for every new lead (free)', type: 'boolean', group: 'Telegram' },
      { name: 'telegramBotToken', label: 'Telegram bot token', type: 'secret', help: 'In Telegram open @BotFather → /newbot → copy the token. Leave empty to keep the saved token.', group: 'Telegram' },
      { name: 'telegramChatIds', label: 'Telegram chat IDs (comma separated)', type: 'text', placeholder: '123456789', help: 'Each person sends /start to the bot (or add the bot to a group), then press "Find chat IDs" below.', group: 'Telegram' },
    ],
  },
  {
    key: 'analytics', title: 'Analytics & tracking',
    description: 'Form submissions, WhatsApp clicks, phone clicks and button clicks are sent to every tag that is filled in.',
    fields: [
      { name: 'ga4Id', label: 'Google Analytics / Google tag ID', type: 'text', placeholder: 'G-XXXXXXXXXX or GT-XXXXXXX', help: 'GA4 measurement ID (G-…) or Google tag ID (GT-…). Leave empty if GA4 is already set up inside Google Tag Manager.' },
      { name: 'gtmId', label: 'Google Tag Manager container ID', type: 'text', placeholder: 'GTM-XXXXXXX' },
      { name: 'metaPixelId', label: 'Meta (Facebook) Pixel ID', type: 'text', placeholder: '15–16 digit number' },
      { name: 'googleAdsId', label: 'Google Ads conversion ID', type: 'text', placeholder: 'AW-XXXXXXXXX' },
      { name: 'googleAdsLabel', label: 'Google Ads conversion label (for leads)', type: 'text', placeholder: 'e.g. AbC-D_efGhIjK' },
      { name: 'cookieNotice', label: 'Show cookie notice', type: 'boolean', help: 'A small bar linking to the Cookie Policy. Recommended when Meta Pixel / Ads are used.' },
    ],
  },
];

export type Settings = Record<string, string | number | boolean | null | undefined>;

export const getSettings = cache(async (): Promise<Settings> => {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.id, 1) });
  return (row?.data ?? {}) as Settings;
});

export function s(settings: Settings, key: string, fallback = ''): string {
  const v = settings[key];
  return v === undefined || v === null ? fallback : String(v);
}

export function lines(settings: Settings, key: string): string[] {
  return s(settings, key).split('\n').map((l) => l.trim()).filter(Boolean);
}

export function on(settings: Settings, key: string): boolean {
  const v = settings[key];
  return v === undefined ? true : v === true || v === 'true';
}

export function imageId(settings: Settings, key: string): number | null {
  const v = Number(settings[key]);
  return Number.isFinite(v) && v > 0 ? v : null;
}
