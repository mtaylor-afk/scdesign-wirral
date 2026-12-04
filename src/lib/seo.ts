import type { Metadata } from "next";
import { site } from "./site";
import { NOINDEX } from "./base";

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
export function pageMeta({ title, description, path, noindex, image }: PageMetaInput): Metadata {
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
    robots: noindex || NOINDEX ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: site.name,
      locale: "en_GB",
      type: "website",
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

/** Towns/areas SC genuinely serves — used for LocalBusiness areaServed. */
export const areasServed = [
  "Wallasey",
  "Wirral",
  "Birkenhead",
  "Bebington",
  "Heswall",
  "West Kirby",
  "Hoylake",
  "Bromborough",
  "New Brighton",
  "Moreton",
  "Upton",
  "Greasby",
  "Oxton",
  "Port Sunlight",
  "Eastham",
  "Prenton",
  "Neston",
  "Ellesmere Port",
  "Liverpool",
  "Chester",
  "Crosby",
  // Wider areas from Sean's brief (Sep 2026) — genuinely served, no local pages.
  "Warrington",
  "Runcorn",
  "Northwich",
  "Frodsham",
  "Southport",
  "Wrexham",
  "Mold",
  "Cheshire West and Chester",
  "Flintshire",
];

const serviceTypes = [
  "Architectural design",
  "House extension drawings",
  "Loft conversion design",
  "Planning drawings",
  "Building regulations drawings",
  "Permitted development advice",
  "Lawful development certificate drawings",
  "Garage conversion drawings",
];

/** WebSite JSON-LD — pairs with the LocalBusiness entity for site identity. */
export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    url: absUrl("/"),
    inLanguage: "en-GB",
    publisher: { "@id": `${siteUrl}/#business` },
  };
}

/** LocalBusiness / GeneralContractor-style JSON-LD (service-area aware). */
export function localBusinessJsonLd() {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${siteUrl}/#business`,
    name: site.name,
    description: site.positioning,
    url: absUrl("/"),
    telephone: site.phoneE164,
    email: site.email,
    image: `${siteUrl}${ogImage.path}`,
    logo: `${siteUrl}${site.logo}`,
    areaServed: areasServed.map((name) => ({ "@type": "Place", name })),
    serviceType: serviceTypes,
    knowsAbout: serviceTypes,
    sameAs: [
      site.socials.facebook,
      site.socials.instagram,
      site.socials.instagramWork,
    ].filter(Boolean),
    founder: { "@id": `${siteUrl}/about#sean-corser` },
  };
  // Service-area business: no `address` at all (Google's guidance for
  // service-area businesses that work from home) — rely on areaServed.
  return data;
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absUrl(it.path),
    })),
  };
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
/** "June 2026" → "2026-06" (valid schema.org Date). undefined if unparseable. */
function monthYearToIso(s?: string): string | undefined {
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
}) {
  const url = absUrl(opts.path);
  const iso = monthYearToIso(opts.reviewed);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.title,
    description: opts.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    // Sean is the named author/reviewer — safe Person ref (no ARB/RIBA claims).
    author: {
      "@type": "Person",
      "@id": `${siteUrl}/about#sean-corser`,
      name: site.contactName,
      url: absUrl("/about"),
    },
    publisher: { "@id": `${siteUrl}/#business` },
    ...(opts.image ? { image: `${siteUrl}${opts.image}` } : {}),
    // dateModified only when the stated review month parses — never fabricated.
    ...(iso ? { dateModified: iso } : {}),
  };
}

export function serviceJsonLd(
  name: string,
  description: string,
  path: string,
  serviceType = "Architectural design",
  /** A single town for an area page (SEO review, Dec 2026); else the whole region. */
  town?: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    serviceType,
    areaServed: town ? { "@type": "City", name: town } : site.serviceArea,
    provider: { "@type": "ProfessionalService", "@id": `${siteUrl}/#business`, name: site.name },
    url: absUrl(path),
  };
}

/**
 * Person JSON-LD for Sean Corser. ARB-safe: "Chartered Architectural Technologist"
 * (CIAT / MCIAT) — NEVER the protected title "architect" (Architects Act 1997).
 * MCIAT/"Chartered Architectural Technologist" — confirmed current (June 2026).
 */
export function personJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${siteUrl}/about#sean-corser`,
    name: site.contactName,
    jobTitle: site.credentials.jobTitle, // "Chartered Architectural Technologist"
    hasCredential: [
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "Professional membership",
        name: `${site.credentials.postNominals} — ${site.credentials.jobTitle}`,
        recognizedBy: {
          "@type": "Organization",
          name: "Chartered Institute of Architectural Technologists (CIAT)",
        },
      },
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "degree",
        name: site.credentials.degree, // "BSc Architectural Technology"
      },
    ],
    worksFor: { "@id": `${siteUrl}/#business` },
    url: absUrl("/about"),
    // The headshot already shown on / and /about/ (only when one is set).
    ...(site.headshot ? { image: `${siteUrl}${site.headshot.src}` } : {}),
  };
}

/**
 * ProfilePage JSON-LD for /about/ — the page every Article author @id points
 * to. mainEntity references the Person block above by @id (no new facts).
 */
export function profilePageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: absUrl("/about"),
    mainEntity: { "@id": `${siteUrl}/about#sean-corser` },
  };
}
