export interface PracticeOffice {
  label: string;
  locality: string;
  region: string;
  country: string;
}

export const SITE = {
  name: 'CA Abhishek Gupta',
  legalName: 'CA Abhishek Gupta',
  tagline: 'Chartered Accountants & Financial Advisors',
  description:
    'CA Abhishek Gupta — Chartered Accountant offering income tax advisory, GST compliance, statutory and tax audits, ROC filings, and virtual CFO services.',
  url: 'https://www.caabhishekgupta.com',
  locale: 'en-IN',
  email: 'contact@caabhishekgupta.com',
  contactPath: '/#contact',
  areaServed: ['India'],
  office: {
    label: 'Practice Office',
    locality: 'India',
    region: 'India',
    country: 'IN',
  } satisfies PracticeOffice,
  founder: {
    name: 'CA Abhishek Gupta',
    jobTitle: 'Chartered Accountant',
    credentials: 'Chartered Accountant (ICAI)',
  },
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Services', href: '/services' },
    { label: 'Contact', href: '/#contact' },
  ],
} as const;
