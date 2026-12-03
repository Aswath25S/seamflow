// SPEC 1 glossary. Each term on the page gets a tooltip with this text.
export const GLOSSARY = {
  checker: "An organisation that tests, inspects or certifies products or companies",
  notifiedBody: "A checker officially approved by an EU government to certify products under an EU product law",
  accreditation: "Official recognition that a checker is competent to issue certificates (e.g. ISO certificates)",
  productType: "A family of products a checker is approved for (e.g. implants, lifts, pressure equipment)",
  parentGroup: "The company that owns one or more checkers",
  legallyRequired: "Products can't be sold without this certificate",
  voluntary: "Certification chosen by the company (e.g. ISO 9001), not required by product law",
  capacityPain: "Scarce: so few approved checkers that queues build up (Seamflow calls this capacity pain)",
  competitionPain: "Crowded: so many checkers that they compete for the same manufacturers (competition pain)",
  platformDeal: "One agreement covering all of a group's checkers",
  estimate: "A number built from labelled assumptions, not a published fact",
} as const;
export type GlossaryKey = keyof typeof GLOSSARY;
