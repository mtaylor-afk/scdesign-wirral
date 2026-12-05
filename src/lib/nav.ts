/** Primary navigation structure (shared by desktop + mobile). */

import { services } from "./services";
import { locations } from "./locations";

export type NavLink = { label: string; href: string };
export type NavNode = NavLink & { children?: NavLink[] };

/**
 * Top-level nav. Groups (Services / Local Areas / Guides) carry children that
 * derive from the data arrays, so adding a service/area/guide auto-updates the
 * menu.
 *
 * Order is Sean's (brief, Sep 2026): Services, Visualiser, Projects & Portfolio,
 * Local Areas, Guides, About, Socials. The URLs are unchanged — only the labels
 * and the order move, so nothing Google has indexed is disturbed.
 */
export const primaryNav: NavNode[] = [
  {
    label: "Services",
    href: "/services",
    children: [
      ...services.map((s) => ({ label: s.short, href: `/services/${s.slug}` })),
      { label: "All services", href: "/services" },
    ],
  },
  { label: "Visualiser", href: "/visualiser" },
  {
    label: "Projects & Portfolio",
    href: "/projects",
    children: [
      { label: "Case studies", href: "/projects" },
      { label: "Design visualisations", href: "/portfolio" },
    ],
  },
  {
    label: "Local Areas",
    href: "/areas",
    children: [
      // Every core Wirral town (TECH-01, Dec 2026: a .slice(0, 10) dropped five).
      // The wider areas stay on /areas until Search Console data says otherwise.
      ...locations
        .filter((l) => l.tier !== "wider")
        .map((l) => ({ label: l.name, href: `/areas/${l.slug}` })),
      { label: "All areas", href: "/areas" },
    ],
  },
  {
    // Curated to the most commercially + homeowner-useful guides (not auto-sliced):
    // the full set lives on the /guides hub and via in-page links.
    label: "Guides",
    href: "/guides",
    children: [
      { label: "Interactive planning guide", href: "/homeowners-guide" },
      {
        label: "Do I need planning permission?",
        href: "/guides/do-i-need-planning-permission-for-an-extension",
      },
      { label: "Do I need building regs?", href: "/guides/do-i-need-building-regulations-approval" },
      {
        label: "Full Plans vs Building Notice",
        href: "/guides/full-plans-vs-building-notice-wirral",
      },
      {
        label: "Planning application drawings",
        href: "/guides/wirral-householder-planning-application-drawings-checklist",
      },
      {
        label: "Planning vs Lawful Development Certificate",
        href: "/guides/planning-permission-vs-lawful-development-certificate",
      },
      {
        label: "Garage conversion rules",
        href: "/guides/garage-conversion-planning-building-regulations-wirral",
      },
      { label: "After planning permission", href: "/guides/after-planning-permission-next-steps" },
      { label: "All guides", href: "/guides" },
    ],
  },
  { label: "About", href: "/about" },
  { label: "Socials", href: "/socials" },
];

/** Flat list of every top-level destination (used by the footer "Explore" col). */
export const exploreLinks: NavLink[] = [
  { label: "Services", href: "/services" },
  { label: "Local areas we cover", href: "/areas" },
  { label: "Guides", href: "/guides" },
  { label: "Projects & portfolio", href: "/projects" },
  { label: "Design visualisations", href: "/portfolio" },
  { label: "Reviews", href: "/reviews" },
  { label: "Process", href: "/process" },
  { label: "About", href: "/about" },
  { label: "FAQs", href: "/faqs" },
  { label: "Visualiser", href: "/visualiser" },
  { label: "Cost estimate", href: "/cost-estimate" },
  { label: "Socials", href: "/socials" },
  { label: "Contact", href: "/contact" },
];

// Footer labels follow Sean's own service names (brief, Sep 2026).
export const footerDesignServices: NavLink[] = [
  { label: "House extensions design & planning", href: "/services/house-extensions" },
  { label: "Loft conversion design & planning", href: "/services/loft-conversions" },
  { label: "Full architectural design services", href: "/services/residential-design" },
  { label: "Front porch extension design", href: "/services/front-porch-extension-design" },
  { label: "Bespoke garden room design", href: "/services/bespoke-garden-room-design" },
  { label: "Garage conversion drawings", href: "/services/garage-conversion-drawings-wirral" },
];

export const footerPlanningServices: NavLink[] = [
  {
    label: "Planning permission drawings & consultancy",
    href: "/services/planning-drawings-wirral",
  },
  {
    label: "Building regulations drawings & technical packages",
    href: "/services/building-regulations-drawings-wirral",
  },
  { label: "Change of use applications", href: "/services/change-of-use-applications" },
  {
    label: "Measured building surveys & existing drawings",
    href: "/services/measured-building-surveys",
  },
  { label: "Concept design & feasibility studies", href: "/services/concept-design-feasibility" },
];

export const footerLegalLinks: NavLink[] = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "Visualiser Terms", href: "/visualiser-terms" },
];
