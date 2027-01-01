export interface ServiceCategory {
  id: string;
  badge: string;
  title: string;
  description: string;
  items: string[];
}

export const servicesPageMeta = {
  title: 'Services | CA Abhishek Gupta',
  description:
    'Explore Chartered Accountancy services by CA Abhishek Gupta: Income Tax, GST compliance, statutory and tax audits, and ROC advisory.',
  eyebrow: 'Practice Areas',
  heading: 'Professional Services',
  intro: 'Comprehensive Chartered Accountancy services for individuals, SMEs, and corporations.',
  sectionHeading: 'Core Advisory & Compliance Practice',
  sectionDescription:
    'Structured tax, audit, and corporate governance services aligned with Indian statutory requirements.',
};

export const serviceCategories: ServiceCategory[] = [
  {
    id: 'direct-tax',
    badge: '01 • Direct Tax',
    title: 'Income Tax & Advisory',
    description: 'Accurate compliance and proactive tax structuring for individuals and businesses.',
    items: [
      'Income Tax Return (ITR) filings for individuals, firms & corporates',
      'Advance tax & TDS compliance and return filings',
      'Tax planning, capital gains advisory, and notice representation',
    ],
  },
  {
    id: 'indirect-tax',
    badge: '02 • Indirect Tax',
    title: 'GST Compliance & Filings',
    description: 'Seamless Goods & Services Tax management to avoid penalties and ITC mismatches.',
    items: [
      'GST registration, GSTR-1, GSTR-3B & annual return filings',
      'Input Tax Credit (ITC) reconciliation and audit support',
      'Advisory on GST applicability and departmental notices',
    ],
  },
  {
    id: 'audit-assurance',
    badge: '03 • Assurance',
    title: 'Audit & Assurance',
    description: 'Independent verification that builds stakeholder confidence and regulatory readiness.',
    items: [
      'Statutory audit under the Companies Act',
      'Tax audit under Section 44AB of the Income Tax Act',
      'Internal audit and process control evaluations',
    ],
  },
  {
    id: 'corporate-roc',
    badge: '04 • Corporate',
    title: 'Business Setup & ROC',
    description: 'Structured support from incorporation through ongoing statutory governance.',
    items: [
      'Company, LLP, and partnership registration',
      'Annual MCA/ROC filings and statutory register maintenance',
      'Financial reporting, MIS, and virtual CFO advisory',
    ],
  },
];

export const servicesCta = {
  heading: 'Ready to get started?',
  description: 'Reach out via email or phone in the footer below to discuss your requirements.',
  ctaLabel: 'Back to Home',
  ctaHref: '/',
};
