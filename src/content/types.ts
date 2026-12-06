export type ContentSection = {
  id: string;
  heading: string;
  body: string[];
};

export type Benefit = {
  title: string;
  description: string;
};

export type Step = {
  title: string;
  description: string;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type RelatedLink = {
  label: string;
  to: string;
  description?: string;
};

export type CallToAction = {
  title: string;
  description: string;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel?: string;
  secondaryTo?: string;
};

export type PageContentBase = {
  /** Visible H1 */
  h1: string;
  eyebrow?: string;
  summary: string;
  sections: ContentSection[];
  benefits?: Benefit[];
  steps?: Step[];
  faq?: FaqItem[];
  relatedLinks: RelatedLink[];
  cta: CallToAction;
};

export type ServicePageContent = PageContentBase & {
  kind: 'service';
};

export type IndustryPageContent = PageContentBase & {
  kind: 'industry';
};

export type ChecklistGroup = {
  id: string;
  title: string;
  items: string[];
};

export type ResourcePageContent = PageContentBase & {
  kind: 'resource';
  /** ISO date YYYY-MM-DD */
  datePublished: string;
  dateModified: string;
  authorName: string;
  /** Optional printable control list. Rendered as a real checklist, not as SEO filler. */
  checklist?: readonly ChecklistGroup[];
};

export type HubChildGroup = {
  id: string;
  title: string;
  /** Published route ids, in display order. Unlisted children still render in a leftover group. */
  routeIds: readonly string[];
};

/** Hub listing page. Publish only when the group already has indexable children. */
export type HubPageContent = PageContentBase & {
  kind: 'hub';
  group: 'servicios' | 'industrias' | 'recursos' | 'buenas-practicas' | 'innovacion' | 'investigacion';
  childGroups?: readonly HubChildGroup[];
};

/** Case study content — only publish when every evidence field is verified. */
export type CaseStudyEvidence = {
  label: string;
  value: string;
  /** Source note for editors; not rendered unless desired */
  verified: boolean;
};

export type CaseStudyPageContent = PageContentBase & {
  kind: 'case-study';
  datePublished: string;
  dateModified: string;
  authorName: string;
  sector: string;
  /** Display name or anonymous descriptor */
  clientLabel: string;
  /** true = named client authorized; false = anonymous descriptor only */
  clientNamed: boolean;
  problem: string[];
  approach: string[];
  outcomes: string[];
  learnings?: string[];
  evidence: CaseStudyEvidence[];
  testimonial?: {
    quote: string;
    attribution: string;
    authorized: boolean;
  };
};

export type FaqPageContent = Pick<PageContentBase, 'h1' | 'summary'> & {
  kind: 'faq';
  faq: FaqItem[];
};

export type InteriorPageContent =
  | FaqPageContent
  | ServicePageContent
  | IndustryPageContent
  | ResourcePageContent
  | CaseStudyPageContent
  | HubPageContent;
