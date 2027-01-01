export interface PracticePillar {
  title: string;
  description: string;
}

export interface PracticeHighlight {
  badge: string;
  title: string;
  description: string;
  href: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export const homeHero = {
  eyebrow: 'Chartered Accountant • Advisory & Compliance',
  title: 'Trusted Financial, Tax & Audit Advisory for Growing Businesses',
  description:
    'CA Abhishek Gupta partners with individuals, startups, and established enterprises to simplify direct and indirect taxation, statutory audits, and regulatory compliance with clarity and precision.',
  primaryCta: { label: 'Explore Services', href: '/services' },
  secondaryCta: { label: 'Schedule a Consultation', href: '/#contact' },
  cardTitle: 'Core Practice Pillars',
  pillars: [
    {
      title: 'Direct & Indirect Taxation',
      description: 'Income tax planning, ITR filing, GST advisory, and representation.',
    },
    {
      title: 'Audit & Assurance',
      description: 'Statutory, tax, and internal audits tailored to compliance standards.',
    },
    {
      title: 'Business & ROC Compliance',
      description: 'Company incorporation, annual filings, and virtual CFO support.',
    },
  ] satisfies PracticePillar[],
};

export const homeAbout = {
  answer:
    'CA Abhishek Gupta is a Chartered Accountancy practice providing direct and indirect taxation, statutory and tax audit, ROC compliance, business incorporation, and virtual CFO advisory for individuals, startups, and enterprises in India.',
  facts: [
    { term: 'Practice focus', detail: 'Income Tax, GST, Audit & Assurance, MCA/ROC, Virtual CFO' },
    { term: 'Clients served', detail: 'Individuals, startups, SMEs, and corporate enterprises' },
    { term: 'Engagement model', detail: 'Retainer compliance, project advisory, and statutory audits' },
  ],
};

export const homeHighlights = {
  heading: 'How We Help Clients',
  description:
    'Practical, timely, and compliant financial guidance designed around your business goals.',
  items: [
    {
      badge: 'Taxation',
      title: 'Income Tax & GST',
      description:
        'End-to-end tax return preparation, advance tax computation, GST reconciliation, and structured tax planning for individuals and corporates.',
      href: '/services#direct-tax',
    },
    {
      badge: 'Assurance',
      title: 'Audit & Risk Review',
      description:
        'Thorough statutory audits, tax audits under Section 44AB, and internal control reviews that strengthen financial governance.',
      href: '/services#audit-assurance',
    },
    {
      badge: 'Advisory',
      title: 'Startup & CFO Support',
      description:
        'Entity structuring, MCA/ROC compliance, financial projections, and ongoing advisory as your organization scales.',
      href: '/services#corporate-roc',
    },
  ] satisfies PracticeHighlight[],
};

export const homeFaqs: FaqItem[] = [
  {
    q: 'What services does CA Abhishek Gupta provide?',
    a: 'The practice provides direct and indirect tax advisory (Income Tax Return filing, TDS, GST compliance and reconciliation), statutory and tax audits under Section 44AB, company and LLP incorporation, annual MCA/ROC filings, and virtual CFO support.',
  },
  {
    q: 'Who can engage CA Abhishek Gupta for tax and compliance?',
    a: 'Salaried individuals, professionals, startups, SMEs, partnership firms, LLPs, and private limited companies across India can engage the practice for ongoing compliance, tax filings, audits, and advisory.',
  },
  {
    q: 'Does the practice handle both GST registration and monthly GST returns?',
    a: 'Yes. Services cover new GST registration, GSTR-1 and GSTR-3B filings, annual returns, Input Tax Credit (ITC) reconciliation, and assistance with GST notices and departmental assessments.',
  },
  {
    q: 'How can I schedule a consultation with CA Abhishek Gupta?',
    a: 'You can reach out via email at contact@caabhishekgupta.com to share your requirements and schedule an initial consultation.',
  },
];

export const homeCta = {
  heading: 'Need assistance with tax filing or compliance?',
  description:
    'Review our full list of practice areas or reach out to book an initial consultation.',
  ctaLabel: 'View All Services',
  ctaHref: '/services',
};
