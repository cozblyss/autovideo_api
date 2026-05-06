export type ProductId =
  | "scout"
  | "outreach"
  | "networker"
  | "seo"
  | "founding_team";

export interface Product {
  id: ProductId;
  name: string;
  shortName: string;
  price: number;
  priceLabel: string;
  description: string;
  fileKey: string;
  badge?: string;
  upgradeNote?: string;
  savings?: string;
}

export const PRODUCTS: Record<ProductId, Product> = {
  scout: {
    id: "scout",
    name: "Hunter: Scout",
    shortName: "Scout",
    price: 499,
    priceLabel: "$499",
    description:
      "The Hunter monitors public signals across the contractor's market 24 hours a day — permits, license applications, regulatory filings, lease signings, and industry announcements — to find construction projects before they appear on the platforms everyone else is watching. Every lead is enriched with the decision-maker's name, email, phone, and LinkedIn. A daily report arrives every morning with the pipeline scored and prioritized. The contractor handles their own outreach. Employee X finds who to call and how to reach them. Includes: lead intelligence agent, market adaptation guide, setup quickstart, technical support agent.",
    fileKey: "deliverables/hunter-scout.zip",
    upgradeNote:
      "Already own Scout? Upgrade to Outreach for $500 — pay the difference only.",
  },
  outreach: {
    id: "outreach",
    name: "Hunter: Outreach",
    shortName: "Outreach",
    price: 999,
    priceLabel: "$999",
    description:
      "Everything Scout does plus autonomous personalized outreach emails sent on the contractor's behalf, reply monitoring, interested prospect alerts, and automatic removal of dead leads. Every email uses proven psychological methodology — opened with the specific signal that triggered the lead, personalized to the project, closed with a low-friction ask. Real-time alerts on interested replies. The contractor's only job is to show up to the meeting. Includes: everything in Scout, outreach psychology framework, five vertical email templates, sending and reply monitoring system, auto-archive rules, technical support agent.",
    fileKey: "deliverables/hunter-outreach.zip",
    upgradeNote: "Add more employees anytime. Pay the difference only.",
  },
  networker: {
    id: "networker",
    name: "The Networker",
    shortName: "Networker",
    price: 699,
    priceLabel: "$699",
    description:
      "The Networker builds the referral layer. While The Hunter finds active projects, The Networker builds relationships with the people who control project flow before a lead ever becomes public — architects, engineers, interior designers, tenant rep brokers, commercial real estate developers, and facility managers. One warm relationship with the right architect can mean ten projects a year. The Networker identifies the right contacts, finds their information, sends relationship-building introductions, and maintains a warm cadence automatically. Includes: Networker agent prompt, target contact identification playbook, relationship outreach email variants, relationship tracking system, market adaptation guide, setup quickstart, technical support agent.",
    fileKey: "deliverables/the-networker.zip",
    upgradeNote: "Add more employees anytime. Pay the difference only.",
  },
  seo: {
    id: "seo",
    name: "SEO & Social Manager",
    shortName: "SEO & Social",
    price: 599,
    priceLabel: "$599",
    description:
      "The SEO & Social Manager builds the digital credibility that makes every outreach email and referral introduction land stronger. Keeps Google Business Profile current and review-rich, publishes regular content on LinkedIn and Instagram, maintains the Houzz profile, monitors local search rankings for construction keywords, and automatically reaches out to completed project clients requesting reviews. The contractor's online presence runs on autopilot. Includes: SEO and Social agent prompt, platform playbook for Google, LinkedIn, Instagram and Houzz, review generation sequence, content calendar framework, local SEO keyword guide, setup quickstart, technical support agent.",
    fileKey: "deliverables/seo-social-manager.zip",
    upgradeNote: "Add more employees anytime. Pay the difference only.",
  },
  founding_team: {
    id: "founding_team",
    name: "The Founding Team",
    shortName: "Founding Team",
    price: 1997,
    priceLabel: "$1,997",
    description:
      "All four Employee X agents working simultaneously. The Hunter finds projects and sends outreach. The Networker builds warm referral relationships. The SEO & Social Manager ensures everything prospects find online confirms the right decision. Together they replace an entire business development department — running autonomously, reporting daily, compounding results every week. Individual price would be $2,796. The Founding Team saves $799. Includes: everything in all four employees, master setup guide for running all four together, unified technical support agent covering the full platform.",
    fileKey: "deliverables/founding-team.zip",
    savings: "You save $799 versus buying individually",
  },
};

export const PRODUCT_ORDER: ProductId[] = [
  "scout",
  "outreach",
  "networker",
  "seo",
  "founding_team",
];

export function getProductByPriceId(priceId: string): Product | undefined {
  const map: Record<string, ProductId> = {
    [process.env.STRIPE_PRICE_ID_SCOUT ?? ""]: "scout",
    [process.env.STRIPE_PRICE_ID_OUTREACH ?? ""]: "outreach",
    [process.env.STRIPE_PRICE_ID_NETWORKER ?? ""]: "networker",
    [process.env.STRIPE_PRICE_ID_SEO ?? ""]: "seo",
    [process.env.STRIPE_PRICE_ID_FOUNDING_TEAM ?? ""]: "founding_team",
  };
  const id = map[priceId];
  return id ? PRODUCTS[id] : undefined;
}

export function getStripePriceId(productId: ProductId): string | undefined {
  switch (productId) {
    case "scout":
      return process.env.STRIPE_PRICE_ID_SCOUT;
    case "outreach":
      return process.env.STRIPE_PRICE_ID_OUTREACH;
    case "networker":
      return process.env.STRIPE_PRICE_ID_NETWORKER;
    case "seo":
      return process.env.STRIPE_PRICE_ID_SEO;
    case "founding_team":
      return process.env.STRIPE_PRICE_ID_FOUNDING_TEAM;
  }
}
