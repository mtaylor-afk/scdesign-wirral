import type { Metadata } from "next";
import { site } from "./site";
import { NOINDEX } from "./base";
import { services } from "./services";
import { servedCouncils, councilForTown } from "./serviceAreas";
import { workImages } from "./work-images";

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://scdesignwirral.co.uk";

/**
 * Absolute URL with a trailing slash to match `trailingSlash: true` — so every
 * emitted canonical / sitemap / JSON-LD URL is the final 200 URL (no 307 hop).
 */
export function absUrl(path: string): string {
  if (!path || path === "/") return `${siteUrl}/`;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${p.endsWith("/") ? p : `${p}/`}`;
}

/**
 * The SC brand card (app/og-image.png/route.tsx) — the default share image on
 * every page. The alt matches what the card actually shows.
 */
export const ogImage = {
  path: "/og-image.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "SC Design Wirral — architectural design for extensions, loft conversions and planning drawings across Wirral, Cheshire & Merseyside",
} as const;

/** A page-specific share image (defaults to the brand card). */
export type ShareImage = { path: string; width: number; height: number; type: string; alt: string };

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  image?: ShareImage;
  /** og:type — "article" for guides and case studies (TECH-12). */
  ogType?: "website" | "article";
};

/**
 * The share card for a case study (B5), generated at /og/projects/<slug>.jpg by
 * app/og/projects/[file]/route.tsx. `label` is baked into the card for anything
 * that is not a real photograph, and repeated in the alt text.
 */
export function projectShareCard(p: {
  slug: string;
  title: string;
  town: string;
  cover?: { kind: "photo" | "drawing" | "render"; src?: string; width?: number; height?: number };
}): ShareImage & { label: string | null } {
  const label =
    p.cover?.kind === "render" ? "Design visualisation" : p.cover?.kind === "drawing" ? "Drawing" : null;
  // ?v= changes whenever the card would look different, so Facebook/WhatsApp
  // fetch the new card instead of a cached one (static hosting ignores it).
  // (The cover's dimensions are included so an in-place upgrade busts the cache.)
  const c = p.cover;
  const version = shortHash(`${c?.kind ?? ""}|${p.title}|${p.town}|${c?.src ?? ""}|${c?.width ?? ""}x${c?.height ?? ""}`);
  return {
    path: `/og/projects/${p.slug}.jpg?v=${version}`,
    width: 1200,
    height: 630,
    type: "image/jpeg",
    alt: `${label ? `${label}: ` : ""}${p.title} — ${p.town}`,
    label,
  };
}

/** Longest <title> we emit — Google shows roughly 60 characters (B1, Dec 2026). */
export const TITLE_MAX = 60;

/**
 * The page <title>: the brand is appended only while the result stays within
 * TITLE_MAX (B1, Dec 2026 review). Google already shows the site name above each
 * result, so the suffix is a bonus, never worth truncating the page's own words.
 */
export function brandedTitle(title: string): string {
  if (/SC Design/i.test(title)) return title;
  const full = `${title} | ${site.shortName}`;
  return full.length <= TITLE_MAX ? full : title;
}

/** Small stable string hash (FNV-1a, base 36) for cache-busting query strings. */
function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** Build per-page metadata with canonical + Open Graph + Twitter. */
/**
 * Robots for an indexable page. max-image-preview:large lets Google and Discover
 * show the project photos at full size (TECH-13, Dec 2026).
 */
export const INDEXABLE_ROBOTS = { index: true, follow: true, "max-image-preview": "large" } as const;

export function pageMeta({ title, description, path, noindex, image, ogType }: PageMetaInput): Metadata {
  const url = absUrl(path);
  const share = image ?? ogImage;
  const fullTitle = brandedTitle(title);
  return {
    // `absolute` bypasses the layout title.template so the brand is never
    // appended twice (the section-1.2 double-brand bug).
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    // Explicit per-page robots so indexability never depends on metadata-merge
    // behaviour. NEXT_PUBLIC_NOINDEX forces noindex for preview/non-prod builds.
    robots: noindex || NOINDEX ? { index: false, follow: false } : INDEXABLE_ROBOTS,
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: site.name,
      locale: "en_GB",
      type: ogType ?? "website",
      // Explicit on every page: a nested openGraph object replaces the parent's
      // wholesale, so an inherited file-based image only ever reached "/".
      images: [
        {
          url: share.path,
          width: share.width,
          height: share.height,
          type: share.type,
          alt: share.alt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [{ url: share.path, alt: share.alt }],
    },
  };
}

/**
 * Stable @ids for the site-wide entities (one linked graph, SD-01/SD-06).
 * Every page's own nodes point at these by @id; they are defined once, in the
 * root layout. Sean's id uses the canonical /about/ form (trailing slash).
 */
export const ids = {
  website: `${siteUrl}/#website`,
  business: `${siteUrl}/#business`,
  person: `${absUrl("/about")}#sean-corser`,
  ciat: `${siteUrl}/#ciat`,
  logo: `${siteUrl}/#logo`,
} as const;

/** The @id of a node that belongs to one page, e.g. nodeId("/faqs", "faq"). */
export function nodeId(path: string, fragment: string): string {
  return `${absUrl(path)}#${fragment}`;
}

/** Companies House register page for the company (public, stable URL pattern). */
export const companiesHouseUrl = `https://find-and-update.company-information.service.gov.uk/company/${site.companiesHouseNumber}`;

/**
 * Incorporation date on the Companies House register (CLAUDE.md, verified June
 * 2026; matches public directories). The company, not the practice's design
 * history — Sean's experience predates it.
 */
const FOUNDING_DATE = "2018-08-10";

/** Topics the practice is expert in (not a copy of the service names). */
const KNOWS_ABOUT = [
  "Architectural technology",
  "House extension design",
  "Loft conversion design",
  "Garage conversions",
  "Planning applications in England",
  "Permitted development rights",
  "Lawful development certificates",
  "Building Regulations in England",
  "Conservation areas",
  "Measured building surveys",
];

const CIAT = {
  "@type": "Organization",
  "@id": ids.ciat,
  name: "Chartered Institute of Architectural Technologists",
  alternateName: "CIAT",
  sameAs: "https://en.wikipedia.org/wiki/Chartered_Institute_of_Architectural_Technologists",
};

/** One AdministrativeArea node per local planning authority. */
function councilArea(name: string) {
  return { "@type": "AdministrativeArea", name };
}

/** WebSite JSON-LD — pairs with the business entity for site identity. */
export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": ids.website,
    name: site.name,
    alternateName: [site.shortName, "SC Design & Construction"],
    url: absUrl("/"),
    inLanguage: "en-GB",
    publisher: { "@id": ids.business },
  };
}

/**
 * The business entity (service-area aware). name stays the legal name, which is
 * also the Google Business Profile name; the display brand is an alternateName.
 * Never an address (service-area business), a rating or a review.
 */
export function localBusinessJsonLd() {
  const photo = workImages.prentonRearFinish; // owner-confirmed photo of a completed build
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": ids.business,
    name: site.name,
    legalName: site.name,
    alternateName: [site.shortName, "SC Design & Construction"],
    description: site.positioning,
    disambiguatingDescription: `A design-only architectural design and drawing practice led by ${site.contactName} ${site.credentials.postNominals}, ${site.credentials.jobTitle}. Despite "Construction" in the company name, it does not carry out building work: homeowners appoint their own builder to build from the drawings.`,
    url: absUrl("/"),
    telephone: site.phoneE164,
    email: site.email,
    logo: {
      "@type": "ImageObject",
      "@id": ids.logo,
      url: `${siteUrl}${site.logo}`,
      width: 256,
      height: 256,
      caption: site.shortName,
    },
    image: [
      ...(site.headshot ? [`${siteUrl}${site.headshot.src}`] : []),
      `${siteUrl}${photo.src}`,
    ],
    founder: { "@id": ids.person },
    foundingDate: FOUNDING_DATE,
    identifier: {
      "@type": "PropertyValue",
      propertyID: "Companies House company number",
      value: site.companiesHouseNumber,
    },
    areaServed: servedCouncils().map(councilArea),
    knowsAbout: KNOWS_ABOUT,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Architectural design services",
      itemListElement: services.map((s) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          "@id": nodeId(`/services/${s.slug}`, "service"),
          name: s.title,
          url: absUrl(`/services/${s.slug}`),
        },
      })),
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: site.phoneE164,
      email: site.email,
      areaServed: "GB",
      availableLanguage: "en-GB",
    },
    sameAs: [
      site.socials.facebook,
      site.socials.instagram,
      site.socials.instagramWork,
      companiesHouseUrl,
    ].filter(Boolean),
  };
  // Service-area business: no `address` at all (Google's guidance for
  // service-area businesses that work from home) — rely on areaServed.
  return data;
}

/**
 * Sean, compact — on every page (via the layout) so the business's founder and
 * every author/reviewer reference resolves. /about/ adds the full profile.
 * ARB-safe: "Chartered Architectural Technologist" (MCIAT), NEVER "architect".
 */
export function personSummaryJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": ids.person,
    name: site.contactName,
    honorificSuffix: site.credentials.postNominals,
    jobTitle: site.credentials.jobTitle,
    url: absUrl("/about"),
    ...(site.headshot ? { image: `${siteUrl}${site.headshot.src}` } : {}),
    worksFor: { "@id": ids.business },
    memberOf: { "@id": ids.ciat },
  };
}

/** The site-wide nodes, emitted once by the root layout. */
export function siteJsonLd() {
  return [webSiteJsonLd(), localBusinessJsonLd(), personSummaryJsonLd(), { "@context": "https://schema.org", ...CIAT }];
}

type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(items: Crumb[]) {
  const last = items[items.length - 1];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    ...(last ? { "@id": nodeId(last.path, "breadcrumb") } : {}),
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absUrl(it.path),
    })),
  };
}

/** FAQPage. Pass the page path to give it an @id within the page's graph. */
export function faqJsonLd(faqs: { q: string; a: string }[], path?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    ...(path ? { "@id": nodeId(path, "faq"), url: absUrl(path) } : {}),
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export type WebPageType = "WebPage" | "CollectionPage" | "ContactPage" | "ProfilePage" | "AboutPage";

/**
 * The page node every page's graph hangs from (SD-06): part of the WebSite,
 * linked to its breadcrumb and its main entity by @id.
 */
export function webPageJsonLd(o: {
  path: string;
  title: string;
  description?: string;
  type?: WebPageType;
  breadcrumb?: boolean;
  mainEntity?: string;
  about?: string;
  /** Absolute URL of the page's main real image. */
  image?: string;
  extra?: Record<string, unknown>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": o.type ?? "WebPage",
    "@id": nodeId(o.path, "webpage"),
    url: absUrl(o.path),
    name: o.title,
    ...(o.description ? { description: o.description } : {}),
    inLanguage: "en-GB",
    isPartOf: { "@id": ids.website },
    ...(o.about ? { about: { "@id": o.about } } : {}),
    ...(o.breadcrumb === false ? {} : { breadcrumb: { "@id": nodeId(o.path, "breadcrumb") } }),
    ...(o.mainEntity ? { mainEntity: { "@id": o.mainEntity } } : {}),
    ...(o.image ? { primaryImageOfPage: { "@type": "ImageObject", url: o.image } } : {}),
    ...(o.extra ?? {}),
  };
}

/**
 * One page's structured data: its WebPage node, its breadcrumb and any further
 * nodes (Service, Article, FAQPage, ItemList…). JsonLd renders the array as a
 * single @graph script.
 */
export function pageGraph(o: Parameters<typeof webPageJsonLd>[0] & {
  crumbs?: Crumb[];
  nodes?: Record<string, unknown>[];
}): Record<string, unknown>[] {
  const { crumbs, nodes, ...page } = o;
  return [
    webPageJsonLd({ ...page, breadcrumb: page.breadcrumb ?? Boolean(crumbs) }),
    ...(crumbs ? [breadcrumbJsonLd(crumbs)] : []),
    ...(nodes ?? []),
  ];
}

/** An ItemList of child pages for a hub's CollectionPage (SD-17). */
export function itemListJsonLd(path: string, name: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": nodeId(path, "list"),
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: absUrl(it.path),
    })),
  };
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
/** "June 2026" → "2026-06" (valid schema.org Date). undefined if unparseable. */
export function monthYearToIso(s?: string): string | undefined {
  if (!s) return undefined;
  const m = s.trim().toLowerCase().match(/^([a-z]+)\s+(\d{4})$/);
  if (!m) return undefined;
  const i = MONTHS.indexOf(m[1]);
  return i < 0 ? undefined : `${m[2]}-${String(i + 1).padStart(2, "0")}`;
}

export function articleJsonLd(opts: {
  title: string;
  description: string;
  path: string;
  reviewed?: string;
  /** Site-relative image path (made absolute here). */
  image?: string;
  /** Extra images (already absolute), listed before `image`. */
  images?: Record<string, unknown>[];
  /** Node refs this article is about (e.g. a service @id). */
  about?: string[];
  /** Where the work is: a town (never a street). */
  contentLocation?: Record<string, unknown>;
}) {
  const url = absUrl(opts.path);
  const iso = monthYearToIso(opts.reviewed);
  const imgs = [
    ...(opts.images ?? []),
    ...(opts.image ? [`${siteUrl}${opts.image}`] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: opts.title,
    description: opts.description,
    url,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    isPartOf: { "@id": `${url}#webpage` },
    // Sean is the named author/reviewer — safe Person ref (no ARB/RIBA claims).
    author: { "@type": "Person", "@id": ids.person, name: site.contactName, url: absUrl("/about") },
    publisher: { "@id": ids.business },
    ...(imgs.length ? { image: imgs.length === 1 ? imgs[0] : imgs } : {}),
    ...(opts.about?.length ? { about: opts.about.map((id) => ({ "@id": id })) } : {}),
    ...(opts.contentLocation ? { contentLocation: opts.contentLocation } : {}),
    // dateModified only when the stated review month parses — never fabricated.
    ...(iso ? { dateModified: iso } : {}),
  };
}

/** A town node with its council, for areaServed / contentLocation. */
export function placeJsonLd(town: string, council?: string) {
  const c = council ?? councilForTown(town);
  return {
    "@type": "Place",
    name: town,
    ...(c ? { containedInPlace: councilArea(c) } : {}),
  };
}

export function serviceJsonLd(
  name: string,
  description: string,
  path: string,
  serviceType = "Architectural design",
  /** A single town for an area page (SEO review, Dec 2026); else every council served. */
  town?: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": nodeId(path, "service"),
    name,
    description,
    serviceType,
    areaServed: town ? placeJsonLd(town) : servedCouncils().map(councilArea),
    provider: { "@id": ids.business },
    audience: { "@type": "Audience", audienceType: "Homeowners" },
    url: absUrl(path),
    mainEntityOfPage: { "@id": nodeId(path, "webpage") },
  };
}

/**
 * Sean's full profile for /about/ (merges with the site-wide summary by @id).
 * ARB-safe: "Chartered Architectural Technologist" (CIAT / MCIAT) — NEVER the
 * protected title "architect" (Architects Act 1997). Facts only from his own
 * bio (site.bioQuote) and site.credentials.
 */
export function personJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": ids.person,
    name: site.contactName,
    honorificSuffix: site.credentials.postNominals,
    jobTitle: site.credentials.jobTitle, // "Chartered Architectural Technologist"
    description: `${site.contactName} ${site.credentials.postNominals} is a ${site.credentials.jobTitle} with over ${site.yearsExperience} years of experience in architectural design across Merseyside, specialising in residential design, and previously spent ${site.yearsAsBuilder} years working as a builder on residential projects.`,
    hasOccupation: { "@type": "Occupation", name: site.credentials.jobTitle },
    hasCredential: [
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "Professional membership",
        name: `${site.credentials.postNominals} — ${site.credentials.jobTitle}`,
        recognizedBy: { "@id": ids.ciat },
      },
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "degree",
        name: site.credentials.degree, // "BSc Architectural Technology"
      },
    ],
    memberOf: { "@id": ids.ciat },
    knowsAbout: KNOWS_ABOUT,
    worksFor: { "@id": ids.business },
    url: absUrl("/about"),
    // The headshot already shown on / and /about/ (only when one is set).
    ...(site.headshot ? { image: `${siteUrl}${site.headshot.src}` } : {}),
  };
}
