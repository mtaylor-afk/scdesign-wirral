/**
 * Full service-area coverage, grouped by region, for the /areas hub.
 *
 * SEO-safe approach: we keep a set of genuinely-unique local AREA PAGES
 * (src/lib/locations.ts) and list the WIDER coverage here as a simple
 * "we also cover" list — NO thin per-town pages (Google penalises templated
 * doorway pages). Towns that DO have a dedicated page link to it; the rest are
 * plain text.
 *
 * Tiers follow Sean's brief (Sep 2026): MAIN areas (Wirral, Cheshire West /
 * Halton / Warrington, North Wales) and SECONDARY areas (Liverpool & Merseyside).
 * Saltney sits under North Wales (it is in Flintshire) for planning accuracy.
 */

import { locations } from "./locations";

const pageSlugs = new Set(locations.map((l) => l.slug));

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export type AreaTier = "main" | "secondary";
export type AreaRegion = {
  region: string;
  tier: AreaTier;
  note?: string;
  towns: string[];
  /** The local planning authority for most of the region's towns. */
  council: string;
  /** Towns in a different authority from the region's default. */
  councilOverrides?: Record<string, string>;
};

/** Local planning authority names, as used in structured data (areaServed). */
export const COUNCILS = {
  wirral: "Metropolitan Borough of Wirral",
  cwac: "Cheshire West and Chester",
  halton: "Borough of Halton",
  warrington: "Borough of Warrington",
  flintshire: "Flintshire",
  wrexham: "Wrexham County Borough",
  liverpool: "Liverpool",
  sefton: "Metropolitan Borough of Sefton",
  knowsley: "Metropolitan Borough of Knowsley",
} as const;

export const serviceAreaRegions: AreaRegion[] = [
  {
    region: "Wirral peninsula",
    tier: "main",
    towns: [
      "Wallasey", "New Brighton", "Leasowe", "Moreton", "Meols", "Hoylake", "West Kirby",
      "Greasby", "Upton", "Birkenhead", "Oxton", "Prenton", "Bebington", "Port Sunlight",
      "Irby", "Pensby", "Heswall", "Bromborough", "Eastham", "Parkgate", "Neston",
      "Little Neston", "Willaston", "South Wirral",
    ],
    council: COUNCILS.wirral,
    // The southern end of the peninsula is in Cheshire West and Chester.
    councilOverrides: {
      Parkgate: COUNCILS.cwac,
      Neston: COUNCILS.cwac,
      "Little Neston": COUNCILS.cwac,
      Willaston: COUNCILS.cwac,
      "South Wirral": COUNCILS.cwac,
    },
  },
  {
    region: "Cheshire & Warrington",
    tier: "main",
    note: "Cheshire West and Chester, Halton (Runcorn) and Warrington councils — we prepare drawings to the right authority's requirements.",
    towns: [
      "Ellesmere Port", "Little Sutton", "Great Sutton", "Whitby", "Frodsham", "Chester",
      "Hoole", "Blacon", "Christleton", "Northwich", "Runcorn", "Warrington",
    ],
    council: COUNCILS.cwac,
    councilOverrides: { Runcorn: COUNCILS.halton, Warrington: COUNCILS.warrington },
  },
  {
    region: "North Wales",
    tier: "main",
    note: "Permitted-development rules differ in Wales — we account for the right local authority in your drawings.",
    towns: ["Saltney", "Connah Quay", "Buckley", "Mold", "Wrexham"],
    council: COUNCILS.flintshire,
    councilOverrides: { Wrexham: COUNCILS.wrexham },
  },
  {
    region: "Liverpool & Merseyside",
    tier: "secondary",
    towns: [
      "Liverpool", "Crosby", "Waterloo", "Bootle", "Southport", "Walton", "Fazakerley",
      "Aintree", "Kirkby", "Knowsley", "West Derby", "Tuebrook", "Norris Green", "Croxteth",
      "Mossley Hill", "Woolton", "Wavertree", "Aigburth", "Childwall", "Belle Vale", "Huyton",
      "Prescot", "Kirkdale",
    ],
    council: COUNCILS.liverpool,
    councilOverrides: {
      Crosby: COUNCILS.sefton,
      Waterloo: COUNCILS.sefton,
      Bootle: COUNCILS.sefton,
      Southport: COUNCILS.sefton,
      Aintree: COUNCILS.sefton,
      Kirkby: COUNCILS.knowsley,
      Knowsley: COUNCILS.knowsley,
      Huyton: COUNCILS.knowsley,
      Prescot: COUNCILS.knowsley,
    },
  },
];

/** Link for a town if it has a dedicated area page, else null. */
export function townLink(name: string): string | null {
  const s = slugify(name);
  return pageSlugs.has(s) ? `/areas/${s}` : null;
}

/**
 * The local planning authority for a town on the coverage list, or undefined
 * when the town is not listed (e.g. a neighbourhood such as Liscard: callers
 * can fall back to the area page it belongs to).
 */
export function councilForTown(town: string): string | undefined {
  const t = town.trim().toLowerCase();
  for (const r of serviceAreaRegions) {
    const hit = r.towns.find((x) => x.toLowerCase() === t);
    if (hit) return r.councilOverrides?.[hit] ?? r.council;
  }
  return undefined;
}

/** Every local planning authority the practice covers, in list order (one source). */
export function servedCouncils(): string[] {
  const out: string[] = [];
  for (const r of serviceAreaRegions)
    for (const t of r.towns) {
      const c = r.councilOverrides?.[t] ?? r.council;
      if (!out.includes(c)) out.push(c);
    }
  return out;
}
