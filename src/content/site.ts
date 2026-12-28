/**
 * Single source of truth for public SignToScale copy, marquee chips,
 * offer wording, CTAs, proof, confirmation/error messages, FAQ, and legal metadata.
 *
 * Calm, plain, human first-person voice. Compact length.
 * Never place former brand names or private planning notes in this file.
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
  programme: isUS ? 'program' : 'programme',
} as const;

export const SITE_META = {
  brandPrefix: 'SignTo',
  brandAccent: 'Scale',
  brandFull: 'SignToScale',
  founderName: 'Manish Singh Chouhan & Yash Gupta',
  title: 'SignToScale | Client Sign-Up & Funnel Systems for Online Coaches',
  description:
    'SignToScale (Sign to Scale), co-founded by Manish Singh Chouhan and Yash Gupta, builds offer pages, booking funnels, programme checkouts and follow-up systems that help online coaches scale.',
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
    { label: 'Results', href: '#work' },
    { label: 'Review', href: '#review' },
  ],
  mobileCta: 'Book review',
  ctaPlacementHeader: 'header',
} as const;

export const HERO = {
  eyebrow: 'For online coaches',
  headlineStart: 'We Help Coaches ',
  headlineAccent: 'Sign More Clients',
  headlineEnd: ' and Scale Their Business.',
  supportPrefix: 'Our ',
  supportBold: '100 Day Consulting Program',
  supportSuffix: ' helps founders and coaches consistently attract, convert and sign clients through organic content, sales funnels and automation.',
  step1: 'Watch the video',
  step2: 'Book your call',
  videoLabel: 'My journey: how we help online coaches scale',
  videoCaption: 'Watch the short video first, then book your free funnel audit below.',
  unmuteLabel: 'Turn sound on',
  muteLabel: 'Mute',
  playLabel: 'Play',
  pauseLabel: 'Pause',
  ctaLabel: 'Book your call',
  microcopy: 'Free funnel audit. We reply by email.',
} as const;

export interface MarqueeItem {
  icon?: 'page' | 'checkout' | 'calendar' | 'message' | 'content' | 'funnel';
  avatar?: string;
  avatarAlt?: string;
  title: string;
  subtitle: string;
}

export const MARQUEE_ITEMS: readonly MarqueeItem[] = [
  {
    avatar: '/media/client-ron-jones.webp',
    avatarAlt: 'Big Ron Jones',
    title: '4x revenue',
    subtitle: 'Big Ron Jones · @bigronjones',
  },
  {
    icon: 'funnel',
    title: 'High + low ticket',
    subtitle: 'Complete funnel systems',
  },
  {
    icon: 'checkout',
    title: 'Trial & checkout',
    subtitle: 'Smooth online payments',
  },
  {
    avatar: '/media/client-ron-strength.webp',
    avatarAlt: 'Big Ron Jones, Online Strength Coach',
    title: '559k+ audience',
    subtitle: 'Online Strength Coach',
  },
  {
    icon: 'calendar',
    title: 'Call booking',
    subtitle: 'Calendar + reminders',
  },
  {
    icon: 'message',
    title: 'DM-to-call flows',
    subtitle: 'Automated follow-up',
  },
  {
    icon: 'content',
    title: 'Organic content',
    subtitle: 'Clear bio-to-offer path',
  },
  {
    icon: 'page',
    title: 'Offer pages',
    subtitle: 'Built for mobile bios',
  },
] as const;

export const WALKAWAY = {
  eyebrow: 'On the call',
  heading: 'What You Walk Away With',
  items: [
    {
      index: '01 · Bottleneck',
      title: 'Where leads drop off',
      body: 'We show you the exact spot between Instagram and payment where people leave.',
    },
    {
      index: '02 · Audit',
      title: 'Your offer & funnel fix',
      body: 'We review your page, booking flow, and checkout so more people actually join.',
    },
    {
      index: '03 · Plan',
      title: 'Your next steps',
      body: 'We give you a simple list of fixes to do first with the tools you already use.',
    },
  ],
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
  label: 'Example flow',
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
  eyebrow: 'Client result',
  headingStart: 'How we helped ',
  headingAccent: 'Big Ron Jones scale',
  cardBadge: 'CASE 01',
  clientName: 'Big Ron Jones',
  clientHandle: '@bigronjones',
  clientProfileUrl: 'https://www.instagram.com/bigronjones/',
  clientSiteUrl: 'https://www.bigronjones.com/',
  clientRole: 'Online Strength Coach · 559k followers',
  clientAvatar: '/media/client-ron-jones.webp',
  clientPhoto: '/media/client-ron-gym.webp',
  cardHeading: `4x revenue with a complete high and low ticket funnel`,
  paragraph1: `We built Ron’s full sign-up system for his low ticket offers and high ticket coaching ${w.programme}s. That included paid trial checkout, call booking, follow ups, and instant alerts when someone took action.`,
  disclosureLabel: 'See the breakdown',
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
  resultLabel: 'Result:',
  resultText: '4x revenue from the system we built, giving people a clear way to try, book, and buy.',
  receiptsEyebrow: 'Payment Receipts & Results',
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
  eyebrow: 'Payment receipts',
  headingStart: 'Verified ',
  headingAccent: 'client payouts',
  sub: 'Real USD payments from our coaching clients. We redacted transaction IDs and private details.',
  featured: {
    id: 'ron-activity',
    amount: '$610.00',
    currency: 'USD',
    client: 'Big Ron Jones LLC',
    method: 'PayPal Activity',
    date: '01 Aug 2026',
    status: 'Completed',
    image: '/media/receipt-ron-610.webp',
    alt: 'Real PayPal USD completed payment from Big Ron Jones LLC ($610.00 USD gross, $577.97 USD net)',
    wide: true,
  } as VerifiedReceipt,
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

export const FOUNDER = {
  label: 'Co-founders',
  quote:
    'If someone wants to join your coaching today, they shouldn’t guess the next step.',
  people: [
    {
      name: 'Manish Singh Chouhan',
      role: 'Co-founder',
      avatar: '/media/founder-manish.webp',
      alt: 'Manish Singh Chouhan, co-founder of SignToScale',
    },
    {
      name: 'Yash Gupta',
      role: 'Co-founder',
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

export const REVIEW_FORM = {
  eyebrow: 'Step 2',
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
  submitLabel: 'Book your free funnel audit',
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

export const CLOSING_CTA = {
  heading: 'Ready to scale with our system?',
  sub: 'Book a quick call to see if we’re a fit.',
  buttonLabel: 'Book your call',
} as const;

export const FAQ = {
  heading: 'Quick answers',
  items: [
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

export const FOOTER = {
  founderCredit: 'Built by Manish Singh Chouhan',
  copyrightLine: '©\u00a02026 SignToScale. All rights reserved.',
  founderLine: 'Built by Manish Singh Chouhan · © 2026 SignToScale. All rights reserved.',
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
