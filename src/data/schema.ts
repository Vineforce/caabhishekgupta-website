import { SITE } from './site';
import { homeFaqs } from './home';
import { serviceCategories } from './services';

const abs = (path: string) => new URL(path, SITE.url).href;

export const ORG_ID = `${SITE.url}/#organization`;
export const WEBSITE_ID = `${SITE.url}/#website`;
export const PERSON_ID = `${SITE.url}/#founder`;

export const organizationNode = {
  '@type': ['AccountingService', 'ProfessionalService', 'Organization'],
  '@id': ORG_ID,
  name: SITE.legalName,
  url: `${SITE.url}/`,
  description: SITE.description,
  email: SITE.email,
  address: {
    '@type': 'PostalAddress',
    addressLocality: SITE.office.locality,
    addressRegion: SITE.office.region,
    addressCountry: SITE.office.country,
  },
  areaServed: SITE.areaServed.map((name) => ({ '@type': 'Country', name })),
  founder: { '@id': PERSON_ID },
  knowsAbout: [
    'Income Tax Return (ITR) Filing',
    'Direct Tax Advisory & Planning',
    'Goods and Services Tax (GST) Compliance',
    'Statutory Audit',
    'Tax Audit under Section 44AB',
    'Internal Audit',
    'MCA and ROC Compliance',
    'Company & LLP Incorporation',
    'Virtual CFO Advisory',
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: SITE.email,
    url: abs('/#contact'),
    availableLanguage: ['English', 'Hindi'],
  },
};

export const founderNode = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: SITE.founder.name,
  jobTitle: SITE.founder.jobTitle,
  worksFor: { '@id': ORG_ID },
  url: `${SITE.url}/`,
};

export const websiteSchema = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: SITE.name,
  url: `${SITE.url}/`,
  publisher: { '@id': ORG_ID },
  inLanguage: SITE.locale,
};

export function webPageNode(opts: {
  path: string;
  name: string;
  description: string;
  type?: string;
}) {
  const url = abs(opts.path);
  return {
    '@type': opts.type ?? 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORG_ID },
    inLanguage: SITE.locale,
  };
}

export function breadcrumbNode(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}

export function faqPageNode(faqs = homeFaqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export const serviceCatalogNodes = serviceCategories.map((cat) => ({
  '@type': 'Service',
  name: cat.title,
  description: cat.description,
  url: abs(`/services#${cat.id}`),
  provider: { '@id': ORG_ID },
  areaServed: SITE.areaServed.map((name) => ({ '@type': 'Country', name })),
}));
