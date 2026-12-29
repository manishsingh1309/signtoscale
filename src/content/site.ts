/**
 * Single source of truth for public SignToScale copy, navigation,
 * services, case studies, verified payouts, founders, FAQ, and form text.
 *
 * Strictly factual: no invented metrics, client quotes, pricing, or guarantees.
 */

export type SpellingLocale = 'en-GB' | 'en-US';

const rawLocale =
  typeof process !== 'undefined' && process.env?.PUBLIC_SPELLING_LOCALE === 'en-US'
    ? 'en-US'
    : 'en-GB';

export const SPELLING_LOCALE: SpellingLocale = rawLocale;

const isUS = SPELLING_LOCALE === 'en-US';
const w = {
  enquiries: isUS ? 'inquiries' : 'enquiries',
  programme: 'program',
} as const;

export const SITE_META = {
  brandPrefix: 'SignTo',
  brandAccent: 'Scale',
  brandFull: 'SignToScale',
  tagline: 'Acquire. Convert. Grow.',
  founderName: 'Manish Singh Chouhan & Yash Gupta',
  title: 'SignToScale | Client Sign-Up & Funnel Systems for Online Coaches',
  description:
    'SignToScale (Sign to Scale), co-founded by Manish Singh Chouhan and Yash Gupta, builds offer pages, booking funnels, program checkouts and follow-up systems that help online coaches scale.',
  privacyTitle: 'Privacy | SignToScale',
  privacyDescription:
    'How SignToScale collects, stores, uses and deletes coaching review requests.',
  termsTitle: 'Terms | SignToScale',
  termsDescription:
    'Terms governing the SignToScale website and free coaching review.',
  notFoundTitle: 'Page not found | SignToScale',
  submittedTitle: 'Review request status | SignToScale',
  locale: SPELLING_LOCALE,
  htmlLang: SPELLING_LOCALE,
  lastUpdated: '28 December 2026',
  retentionDefaultMonths: 12,
} as const;

export const NAV = {
  skipLink: 'Skip to main content',
  links: [
    { label: 'Services', href: '/#services' },
    { label: 'Results', href: '/#results' },
    { label: 'About', href: '/#about' },
    { label: 'FAQ', href: '/#faq' },
  ],
  ctaLabel: 'Book a Call',
  ctaHref: '/#book-call',
  ctaPlacementHeader: 'header',
} as const;

export const HERO = {
  tagline: 'Acquire. Convert. Grow.',
  headline: 'More clients. Less friction. A business built to scale.',
  support:
    'We build the funnels, automations and conversion systems that turn your audience into paying clients.',
  primaryCta: 'Book Your Free Funnel Audit',
  secondaryCta: 'See How It Works',
  secondaryHref: '#how-it-works',
  microcopy: 'Free funnel audit · Reply by email · Built around your existing tools',
  videoLabel: 'My journey: how we help online coaches scale',
  videoCaption: 'Watch a short introduction from co-founder Manish Singh Chouhan.',
  unmuteLabel: 'Turn sound on',
  muteLabel: 'Mute',
  playLabel: 'Play',
  pauseLabel: 'Pause',
} as const;

export interface ProofMetric {
  value: string;
  label: string;
  detail: string;
  href?: string;
}

export const SOCIAL_PROOF: readonly ProofMetric[] = [
  {
    value: '4x',
    label: 'Revenue result',
    detail: 'Big Ron Jones · @bigronjones',
    href: '#results',
  },
  {
    value: '559k+',
    label: 'Client audience',
    detail: 'Online Strength Coach',
    href: '#results',
  },
  {
    value: 'High + Low',
    label: 'Ticket funnel systems',
    detail: 'Trial checkout, calls & programs',
    href: '#services',
  },
  {
    value: 'USD',
    label: 'Verified payouts',
    detail: 'Redacted client payment receipts',
    href: '/receipts',
  },
] as const;

export interface ServicePillar {
  number: string;
  category: string;
  summary: string;
  items: readonly string[];
}

export const SERVICES = {
  eyebrow: 'Services',
  heading: 'Systems built around the three stages of client growth.',
  sub: 'Every piece connects cleanly to the tools you already use, removing friction between discovering your content and becoming a paying client.',
  pillars: [
    {
      number: '01',
      category: 'ACQUIRE',
      summary: 'Turn organic attention into qualified conversations without manual chasing.',
      items: [
        'Lead generation',
        'Audience acquisition',
        'Instagram DM automation',
      ],
    },
    {
      number: '02',
      category: 'CONVERT',
      summary: 'Give interested prospects a clear, low-friction path to book or buy.',
      items: [
        'Sales funnels',
        'Landing pages',
        'Checkout systems',
        'Booking workflows',
      ],
    },
    {
      number: '03',
      category: 'SCALE',
      summary: 'Replace repetitive handoffs with structured processes that run consistently.',
      items: [
        'CRM integrations',
        'Automated follow-ups',
        'Business process automation',
      ],
    },
  ] as readonly ServicePillar[],
} as const;

export interface ArchitectureNode {
  stage: string;
  pillar: 'ACQUIRE' | 'CONVERT' | 'SCALE';
  title: string;
  detail: string;
  tools: string;
  highlight?: boolean;
  icon: 'content' | 'page' | 'checkout' | 'crm' | 'alerts';
}

export const SYSTEM_ARCHITECTURE = {
  eyebrow: 'Connected Architecture',
  heading: 'How every piece plugs together',
  sub: 'One connected flow from first DM to paying client—built on top of the tools you already use.',
  nodes: [
    {
      stage: '01',
      pillar: 'ACQUIRE',
      title: 'Content & DMs',
      detail: 'Organic reach, bio path and DM automation.',
      tools: 'Instagram · DM flows',
      icon: 'content',
    },
    {
      stage: '02',
      pillar: 'CONVERT',
      title: 'Offer & Landing Page',
      detail: 'Clear mobile-first offer and fit framing.',
      tools: 'Landing page · Offer',
      icon: 'page',
    },
    {
      stage: '03',
      pillar: 'CONVERT',
      title: 'Booking or Checkout',
      detail: 'Short qualifier, calendar slot or trial payment.',
      tools: 'Calendar · Checkout',
      highlight: true,
      icon: 'checkout',
    },
    {
      stage: '04',
      pillar: 'SCALE',
      title: 'CRM & Follow-Up',
      detail: 'Connected records and automated reminders.',
      tools: 'CRM · Reminders',
      icon: 'crm',
    },
    {
      stage: '05',
      pillar: 'SCALE',
      title: 'Alerts & Next Step',
      detail: 'Instant coach notification and client handoff.',
      tools: 'Lead alerts · Onboarding',
      icon: 'alerts',
    },
  ] as readonly ArchitectureNode[],
  loopLabel: 'Built around your existing stack · Fewer drop-offs between steps · Full visibility on bookings & payments',
} as const;

export interface ExampleStep {
  number: string;
  title: string;
  detail: string;
}

export interface ExamplePath {
  id: 'one-to-one' | 'paid-programme';
  buttonLabel: string;
  staticHeading: string;
  steps: readonly ExampleStep[];
  closing: string;
  announcement: string;
}

export const EXAMPLE = {
  heading: 'How a DM turns into a client',
  label: 'Interactive flow',
  caption: 'Compare the two primary paths we build for coaches and consultants.',
  messageBubble: '“Hey, how does coaching work?”',
  messageSenderLabel: 'Instagram DM',
  switchGroupLabel: 'Choose a coaching path',
  walkthroughLinkLabel: 'Watch a short walkthrough',
  walkthroughCloseLabel: 'Close walkthrough',
  walkthroughTranscriptLabel: 'Read the transcript',
  paths: [
    {
      id: 'one-to-one',
      buttonLabel: '1:1 coaching',
      staticHeading: '1:1 coaching path',
      steps: [
        { number: '1', title: 'See the offer', detail: 'Fit & what’s included.' },
        { number: '2', title: 'Pick a time', detail: 'Short question, then book.' },
        { number: '3', title: 'Get reminded', detail: 'Call link sent automatically.' },
      ],
      closing: 'You get context before the call.',
      announcement: 'Showing 1:1 coaching path: see the offer, pick a time, get reminded.',
    },
    {
      id: 'paid-programme',
      buttonLabel: `Paid ${w.programme}`,
      staticHeading: `Paid ${w.programme} path`,
      steps: [
        { number: '1', title: `View the ${w.programme}`, detail: 'Price & deliverables.' },
        { number: '2', title: 'Pay online', detail: 'Simple checkout.' },
        { number: '3', title: 'Get started', detail: 'Instant next step.' },
      ],
      closing: 'Buyers know what happens next.',
      announcement: `Showing paid ${w.programme} path: view the ${w.programme}, pay online, get started.`,
    },
  ] as readonly ExamplePath[],
} as const;

export const WORK = {
  eyebrow: 'Case Study 01',
  heading: 'How we helped Big Ron Jones scale to 4x revenue',
  clientName: 'Big Ron Jones',
  clientHandle: '@bigronjones',
  clientProfileUrl: 'https://www.instagram.com/bigronjones/',
  clientSiteUrl: 'https://www.bigronjones.com/',
  clientRole: 'Online Strength Coach · 559k+ followers',
  clientAvatar: '/media/client-ron-jones.webp',
  clientPhoto: '/media/client-ron-gym.webp',
  clientStrengthPhoto: '/media/client-ron-strength.webp',
  metricValue: '4x',
  metricLabel: 'Revenue result',
  backgroundHeading: 'Client background & challenge',
  backgroundBody:
    'With an established audience of 559k+ followers, Ron needed a clear sign-up path connecting his organic content to both low-ticket offers and high-ticket coaching programs without manual drop-off between Instagram and payment.',
  solutionHeading: 'System implemented',
  paragraph1: `We built Ron’s full sign-up system for his low ticket offers and high ticket coaching ${w.programme}s. That included paid trial checkout, call booking, follow ups, and instant alerts when someone took action.`,
  disclosureLabel: 'See the full system breakdown',
  details: [
    {
      label: 'Payments',
      text: `checkout for a paid trial, low-ticket offers and ${w.programme} purchases.`,
    },
    {
      label: 'Booking & follow-up',
      text: 'booking calendar with connected reminders so leads show up ready.',
    },
    {
      label: 'Coach alerts',
      text: 'real-time notifications whenever someone bought or booked.',
    },
  ],
  resultHeading: 'Outcome',
  resultText: '4x revenue from the system we built, giving people a clear way to try, book, and buy.',
} as const;

export interface VerifiedReceipt {
  id: string;
  amount: string;
  currency: string;
  client: string;
  method: string;
  date: string;
  status: string;
  image: string;
  alt: string;
  wide?: boolean;
}

/**
 * Permanently redacted USD payment screenshots (transaction IDs, emails,
 * addresses, invoice refs, and bank details stripped before export).
 */
export const RECEIPTS = {
  eyebrow: 'Verified Payouts',
  heading: 'Redacted client payment receipts',
  sub: 'Real USD payments from our coaching clients. Transaction IDs and private details are permanently redacted.',
  items: [
    {
      id: 'ron-skydo',
      amount: '$600.00',
      currency: 'USD',
      client: 'Ronald S Jones',
      method: 'Skydo Paid Total',
      date: '2026',
      status: 'Paid in full',
      image: '/media/receipt-skydo-600.webp',
      alt: 'Redacted Skydo dashboard showing USD 600.00 total paid by Ronald S Jones',
    },
    {
      id: 'ron-paypal-610',
      amount: '$610.00',
      currency: 'USD',
      client: 'Big Ron Jones LLC',
      method: 'PayPal Activity',
      date: '01 Aug 2026',
      status: 'Completed',
      image: '/media/receipt-ron-610.webp',
      alt: 'Real PayPal USD completed payment from Big Ron Jones LLC ($610.00 USD gross, $577.97 USD net)',
    },
    {
      id: 'ron-paypal-300',
      amount: '$300.00',
      currency: 'USD',
      client: 'Big Ron Jones LLC',
      method: 'PayPal Receipt',
      date: 'Oct 2026',
      status: 'ID redacted',
      image: '/media/receipt-ron-300.webp',
      alt: 'Redacted PayPal receipt for $300.00 USD from Big Ron Jones LLC',
    },
    {
      id: 'diego-20',
      amount: '$20.00',
      currency: 'USD',
      client: 'Diego Espinoza',
      method: 'PayPal Receipt',
      date: 'Nov 2026',
      status: 'ID redacted',
      image: '/media/receipt-diego-20.webp',
      alt: 'Redacted PayPal receipt for $20.00 USD from Diego Espinoza',
    },
    {
      id: 'dave-15',
      amount: '$15.00',
      currency: 'USD',
      client: 'Dave Lamer',
      method: 'PayPal Receipt',
      date: 'Oct 2026',
      status: 'ID redacted',
      image: '/media/receipt-dave-15.webp',
      alt: 'Redacted PayPal receipt for $15.00 USD from Dave Lamer',
    },
  ] as readonly VerifiedReceipt[],
} as const;

export const HOW_IT_WORKS = {
  eyebrow: '100-Day Consulting Program',
  heading: 'How we take you from scattered links to a complete sign-up system.',
  sub: 'We start with a free funnel audit, agree on the highest-impact fixes, build them using your existing tools, and hand everything over tested and ready.',
  steps: [
    {
      step: '01',
      phase: 'Bottleneck audit',
      title: 'Where leads drop off',
      body: 'We review your profile, offer page, booking flow and checkout to pinpoint the exact spot between Instagram and payment where people leave.',
    },
    {
      step: '02',
      phase: 'Offer & funnel plan',
      title: 'Your offer & funnel fix',
      body: 'We map the clearest sequence for your 1:1 coaching and paid programs so interested prospects know exactly what happens next.',
    },
    {
      step: '03',
      phase: 'Build & automation',
      title: 'Systems connected end-to-end',
      body: 'We build your landing pages, checkout workflows, booking calendar, automated reminders, DM flows and real-time coach alerts.',
    },
    {
      step: '04',
      phase: 'Test & handover',
      title: 'Your next steps',
      body: 'We test every flow across mobile and desktop, hand the system over cleanly, and leave you with a simple action plan.',
    },
  ],
} as const;

export const FOUNDER = {
  eyebrow: 'Founders',
  heading: 'Built hands-on by the founders.',
  quote:
    'If someone wants to join your coaching today, they shouldn’t guess the next step.',
  people: [
    {
      name: 'Manish Singh Chouhan',
      role: 'Co-founder · Strategy & Funnels',
      bio: 'Leads funnel audits, offer positioning and conversion architecture for online coaches and digital businesses looking to turn organic attention into paying clients.',
      avatar: '/media/founder-manish.webp',
      alt: 'Manish Singh Chouhan, co-founder of SignToScale',
    },
    {
      name: 'Yash Gupta',
      role: 'Co-founder · Systems & Automation',
      bio: 'Leads implementation of booking workflows, checkouts, CRM connections and automated follow-up systems built around the tools clients already rely on.',
      avatar: '/media/founder-yash.webp',
      alt: 'Yash Gupta, co-founder of SignToScale',
    },
  ],
} as const;

export const STUCK_OPTIONS = [
  { value: 'getting_enquiries', label: `Getting ${w.enquiries}` },
  { value: 'booking_calls', label: 'Booking calls' },
  { value: 'show_up', label: 'Getting people to show up' },
  { value: 'closing_calls', label: 'Turning calls into clients' },
  { value: 'selling_programme', label: `Selling a ${w.programme}` },
  { value: 'not_sure', label: "I'm not sure" },
] as const;

export type StuckReasonValue = (typeof STUCK_OPTIONS)[number]['value'] | '';

export const BOOKING = {
  eyebrow: 'Free Funnel Audit',
  heading: 'Start with a focused review of your current setup.',
  sub: 'Book a free 1:1 consultation directly on Calendly, or share your link by email and we will reply with what to fix first.',
  calendlyTitle: 'Pick a time on Calendly',
  calendlyNote: 'Free 1:1 call to review your funnel and identify where leads drop off.',
  formTitle: 'Prefer email? Send your link',
  formSub: 'No call needed first. We will review your link and reply with your first fix.',
} as const;

export const REVIEW_FORM = {
  eyebrow: 'Free Funnel Audit',
  headingStart: 'Book Your ',
  headingAccent: 'Free Funnel Audit',
  heading: 'Book Your Free Funnel Audit',
  support: 'Share your details below and we’ll reply with your audit and booking link.',
  fields: {
    firstName: { label: 'First name', requiredMark: 'required' },
    email: { label: 'Email', requiredMark: 'required' },
    profileOrUrl: {
      label: 'Instagram handle or website',
      helper: 'e.g. @yourname or yoursite.com',
      requiredMark: 'required',
    },
    stuckReason: {
      label: 'Where do you get stuck?',
      optionalMark: 'optional',
      placeholder: 'Choose one (optional)',
    },
  },
  honeypotLabel: 'Leave this field blank',
  submitLabel: 'Book Your Free Funnel Audit',
  savingLabel: 'Saving…',
  privacyNote: 'Used only to reply to your request.',
  privacyLinkLabel: 'Privacy',
  errors: {
    firstName: 'Enter your first name.',
    email: 'Enter a valid email address.',
    profileOrUrl: 'Enter an Instagram handle like @yourname, or a website address.',
    saveFailure: "We couldn't save your request. Please try again.",
    rateLimit: 'Too many attempts. Please wait a few minutes and try again.',
    emailFallbackPrefix: 'Or email us directly at ',
  },
  success: {
    heading: "Thanks, we've received your request.",
    body: "We'll follow up by email.",
    savedWithCalendar: 'Your request is saved. Choose a time on Calendly below.',
    calendarLinkLabel: 'Book your call on Calendly',
    calendarNote: 'Opens in a new tab.',
    backHomeLabel: 'Back to the homepage',
  },
  directVisit: {
    heading: 'No recent request found',
    body: "If you haven't sent a review request yet, head back to the homepage form.",
    ctaLabel: 'Go to the audit form',
  },
} as const;

export const FAQ = {
  eyebrow: 'FAQ',
  heading: 'Common questions',
  items: [
    {
      question: 'Who is this service for?',
      answer:
        'Online coaches, consultants and digital businesses—especially fitness and strength coaches—who already have an audience or incoming interest and want a clearer path from enquiry to paying client.',
    },
    {
      question: 'What services are included?',
      answer:
        'We build across three areas: Acquire (lead generation, audience acquisition, Instagram DM automation), Convert (sales funnels, landing pages, checkout systems, booking workflows), and Scale (CRM integrations, automated follow-ups, business process automation).',
    },
    {
      question: 'How does the 100-day program work?',
      answer:
        'We begin with a focused audit of your current funnel to find where leads drop off, agree on the exact plan, build and connect your pages, checkouts, booking and follow-up systems, then test and hand everything over cleanly.',
    },
    {
      question: 'What is the onboarding process?',
      answer:
        'Start by booking a free funnel audit or sending your Instagram handle or website through the form. We review your current setup, share the main bottleneck we see, and only proceed to implementation once scope and agreement are clear.',
    },
    {
      question: 'How can I book a call?',
      answer:
        'Pick an open slot directly inside the Calendly scheduler on this page (or on the /book page). If you prefer email first, submit your link in the audit form and we will follow up by email.',
    },
    {
      question: 'Will I need to change my tools?',
      answer: 'No. We look at what you already use and keep everything that works.',
    },
    {
      question: 'Do you build it for me?',
      answer: 'Yes. We agree on the plan, build it for you, test everything, and hand it over.',
    },
    {
      question: 'What does the review cost?',
      answer: 'It’s free. If you want us to build the changes, we quote the work separately.',
    },
    {
      question: 'Do you guarantee sales?',
      answer: 'No. We fix how people sign up, and results also depend on your offer and traffic.',
    },
  ],
} as const;

export const CLOSING_CTA = {
  heading: 'Ready to build a business that scales?',
  sub: 'Let’s identify what’s holding back your growth and build a system that moves your business forward.',
  buttonLabel: 'Book Your Free Funnel Audit',
  secondaryLabel: 'Open full calendar',
} as const;

export const FOOTER = {
  tagline: 'Acquire. Convert. Grow.',
  founderCredit: 'Co-founded by Manish Singh Chouhan & Yash Gupta',
  copyrightLine: '©\u00a02026 SignToScale. All rights reserved.',
  privacyLabel: 'Privacy',
  termsLabel: 'Terms',
  disclaimer:
    'Individual client outcomes vary. SignToScale does not guarantee specific income, client volume or close rates.',
} as const;

export const NOT_FOUND = {
  heading: "That page isn't here.",
  body: 'The link may be out of date or typed wrong.',
  ctaLabel: 'Back to the homepage',
} as const;
