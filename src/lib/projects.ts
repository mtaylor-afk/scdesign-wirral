/**
 * Real project case studies. We never invent projects — every entry is genuine
 * SC Design work supplied by Sean (June 2026 design pack + the project photos and
 * drawings in his Sep 2026 website brief). Copy describes only what the images
 * and drawings show; general area only (no street address); no invented dates,
 * planning references or testimonials. Sean refines specifics via
 * PROJECTS-QUESTIONS.txt.
 *
 * Imagery is labelled by kind (see lib/media.ts): "photo" = real photograph,
 * "drawing" = Sean's drawings, "render" = design visualisation — a render is never
 * presented as a completed build.
 *
 * The /projects hub, /projects/[slug] template, /before-and-after page and the
 * sitemap all read from this array.
 */
import { portfolioImages, wi, type WorkImage } from "./media";
import { brief2Projects } from "./projects-brief2";
import { cmsProjects } from "./projects-cms";

export type BeforeAfterSet = {
  /** Short, minimal caption for the before & after page. */
  label: string;
  before?: WorkImage;
  drawing?: WorkImage;
  after: WorkImage;
  /** Same viewpoint → an interactive drag-to-compare slider is meaningful. */
  aligned?: boolean;
};

/**
 * How far along the project is. Half the case studies in Sean's Sep 2026 brief
 * are schemes that are in planning, under construction or not yet started, and
 * the honest thing is to say so on the card and the page rather than let a
 * design visualisation read as a finished build.
 */
export type ProjectStage = "completed" | "under-construction" | "in-planning" | "concept";

/**
 * The <title> body for a case study (B1, Dec 2026 review): the project's own
 * seoTitle when set (location first), otherwise "Town: title" for a CMS-published
 * project, trimmed at a word boundary to fit 60 characters. A general area
 * ("North West", "Wirral") is not treated as a town.
 */
export function caseStudyTitle(p: { seoTitle?: string; title: string; town: string }): string {
  if (p.seoTitle) return p.seoTitle;
  const town = p.town.replace(/,.*$/, "").trim();
  const t = /^(north west|wirral|merseyside)$/i.test(town) ? p.title : `${town}: ${p.title}`;
  return t.length <= 60 ? t : t.slice(0, 61).replace(/\s+\S*$/, "");
}

export const stageLabel: Record<ProjectStage, string> = {
  completed: "Completed",
  "under-construction": "Under construction",
  "in-planning": "In planning",
  concept: "Concept design",
};

export type Project = {
  slug: string;
  title: string;
  town: string; // general area, NOT a full street address
  propertyType: string;
  projectType: string;
  /**
   * Unset = stage unknown: no badge is shown, rather than implying "Completed"
   * for a scheme only shown as drawings or a design visualisation (Dec 2026
   * honesty review). Set it explicitly whenever it is known.
   */
  stage?: ProjectStage;
  brief: string;
  challenge?: string;
  designResponse?: string;
  planningRoute?: string;
  buildingRegsRoute?: string;
  drawings: string[];
  outcome?: string;
  /** Hub card + page hero image (labelled by kind). */
  cover?: WorkImage;
  /** Further labelled photos / drawings / renders for the case-study page. */
  gallery?: WorkImage[];
  /** Feeds /before-and-after (minimal-caption visual comparison). */
  beforeAfter?: BeforeAfterSet;
  testimonial?: { quote: string; attribution: string }; // ONLY if real + permissioned
  /** Genuine press coverage, linked (never reproduced — the publisher owns it). */
  press?: { title: string; publisher: string; url: string }[];
  reviewed: string;

  status?: "draft" | "published";
  summary?: string; // one-line teaser for the hub card
  constraints?: string;
  /** Sean supplied the images for the site; true once the homeowner's OK is confirmed. */
  homeownerPermissionConfirmed?: boolean;
  relatedServices?: string[]; // service slugs
  relatedAreas?: string[]; // area slugs
  seoTitle?: string;
  metaDescription?: string;
};

/**
 * The earlier set, from Sean's June 2026 design pack; the Sep 2026 case studies
 * in projects-brief2.ts run ahead of these in Sean's order.
 *
 * Dec 2026: six June entries were the same jobs as named-town Sep case studies
 * (confirmed by image comparison) and were consolidated into them with 301s in
 * public/_redirects — dormer-loft-conversion → wallasey-village-loft-conversion,
 * garage-conversion-living-room → wallasey-village-garage-conversion,
 * single-storey-extension-roof-lantern → wallasey-village-side-rear-extension,
 * garage-conversion-boot-room → liscard-garage-conversion-kitchen,
 * brick-garden-room → neston-rear-extension,
 * rear-extension-garden-remodel → wallasey-village-side-extension.
 * Their slugs are in RETIRED_SLUGS (serverlib/cms-vocab.js).
 */
const legacyProjects: Project[] = [
  {
    slug: "rear-extension-roof-lantern",
    title: "Rear extension with roof lantern",
    seoTitle: "Wirral Rear Extension with Roof Lantern", // B1: location first (Dec 2026)
    town: "Wirral",
    propertyType: "Detached house",
    projectType: "Single-storey rear extension",
    summary: "A flat-roof rear extension in Wirral with a central roof lantern and bi-fold doors, shown as a design visualisation of the proposed scheme.",
    brief:
      "Create a bright, open rear living space with as much natural light as possible and a wide opening onto the garden.",
    challenge:
      "A deeper single-storey extension can leave the middle of the plan dark; the design needed to pull daylight right into the centre of the new space.",
    designResponse:
      "A flat-roof rear extension in matching brick with a central glazed roof lantern and bi-fold doors. The lantern lights the heart of the plan while the bi-folds open the living space fully onto the garden.",
    planningRoute:
      "Single-storey rear extensions are frequently achievable under permitted development within the size limits — confirmed against the specific property first.",
    buildingRegsRoute:
      "Building-regulations drawings would cover the flat-roof construction, the lantern, structure, insulation and drainage.",
    drawings: [
      "Proposed plans and elevations",
      "Design visualisation",
      "Building-regulations drawing package",
    ],
    outcome:
      "A bright, contemporary rear living space that stays light through the middle thanks to the roof lantern.",
    cover: portfolioImages.lanternExtension,
    reviewed: "June 2026",
    status: "published",
    homeownerPermissionConfirmed: true,
    relatedServices: ["house-extensions", "residential-design"],
  },
  {
    slug: "new-detached-house-design",
    title: "New detached house design",
    seoTitle: "New Detached House Design", // B1: location first (Dec 2026)
    town: "North West",
    propertyType: "New-build detached house",
    projectType: "New house — planning & technical drawings",
    summary:
      "A contemporary detached family home with glazed feature gables and a double garage — plans, elevations, sections, roof plan and 3D views.",
    brief:
      "Design a contemporary detached family home with feature glazed gables, open-plan living and a double garage.",
    designResponse:
      "Twin glazed gables anchor the design, with a finishes schedule keyed onto every elevation. The drawing set runs from floor and roof plans through elevations and sections to 3D line views, so the planning application, building control and builders all work from the same information.",
    planningRoute:
      "A new dwelling needs full planning permission — the plans, elevations and 3D views are prepared to support the application.",
    buildingRegsRoute:
      "The technical set — sections, a wall-type key and specification — carries the scheme through building control and into builders' quotations.",
    drawings: [
      "Ground-floor plan with wall key and room schedule",
      "Front, rear and side elevations with external finishes",
      "Sections through the house",
      "Roof plan",
      "3D line views",
    ],
    cover: wi("houseSketchViews", "3D line views"),
    gallery: [
      // Dec 2026 review (S8): Sean asked for this visualisation to be added.
      wi("houseRender", "Design visualisation of the proposed house"),
      wi("houseSketchViews", "3D line views"),
      wi("houseFrontSide", "Front and side elevations"),
      wi("houseRearSide", "Rear and side elevations"),
      wi("houseFloorPlan", "Ground-floor plan"),
      wi("houseRoofPlan", "Roof plan"),
      wi("houseSectionsAB", "Sections A and B"),
      wi("houseSectionsCF", "Further sections"),
    ],
    reviewed: "September 2026",
    status: "published",
    homeownerPermissionConfirmed: false,
    relatedServices: ["residential-design", "planning-drawings-wirral", "building-regulations-drawings-wirral"],
  },
  {
    slug: "single-storey-commercial-building",
    title: "Single-storey commercial building",
    seoTitle: "Single-Storey Commercial Building", // B1: location first (Dec 2026)
    town: "North West",
    propertyType: "Commercial premises",
    projectType: "New-build commercial unit",
    summary: "A compact new-build commercial unit in the North West with parking and a clean, contemporary frontage, shown as a design visualisation.",
    brief:
      "Design a compact, robust single-storey commercial building with its own parking and a clean, contemporary face to the street.",
    challenge:
      "A small commercial footprint needed to feel welcoming and well-proportioned while working hard practically — entrance, glazing and parking all resolved on a tight plot.",
    designResponse:
      "A single-storey building in buff brick with a slate-effect hipped roof, generous frontage glazing, and a dedicated parking layout with clearly marked bays and protective bollards.",
    planningRoute:
      "Commercial schemes follow their own planning route, including any change-of-use considerations — established with the local authority for the specific site.",
    buildingRegsRoute:
      "Commercial building-regulations requirements — including accessible access and fire safety — would be covered in the technical drawing package.",
    drawings: [
      "Site and parking layout",
      "Proposed plans and elevations",
      "Design visualisation",
    ],
    outcome:
      "A tidy, contemporary commercial unit that makes the most of a compact site — design capability beyond domestic extensions.",
    cover: portfolioImages.singleStorey,
    reviewed: "June 2026",
    status: "published",
    homeownerPermissionConfirmed: true,
    relatedServices: ["change-of-use-applications", "concept-design-feasibility"],
  },
  {
    slug: "chapel-to-gallery-conversion",
    title: "Chapel conversion to art gallery",
    seoTitle: "Chapel Conversion to an Art Gallery", // B1: location first (Dec 2026)
    town: "North West",
    propertyType: "Former chapel",
    projectType: "Change of use & conversion",
    summary: "A former chapel in the North West reimagined as an art gallery, keeping its original character with a clear new identity — shown as a design visualisation.",
    brief:
      "Convert a characterful former chapel into a welcoming public art gallery while respecting its original architecture.",
    challenge:
      "Giving a historic building a confident new public use without losing the character that makes it special — a careful balance of old and new.",
    designResponse:
      "The conversion keeps the chapel's stonework and proportions while introducing a crisp rendered gable, a clear new entrance and signage, and a simple landscaped forecourt — giving the building an unmistakable new identity as a gallery.",
    planningRoute:
      "A change of use, potentially alongside conservation or heritage considerations for a building of this character — established with the local authority before the design develops.",
    buildingRegsRoute:
      "Conversion building-regulations work would cover access, insulation, services and any structural alterations.",
    drawings: [
      "Existing and proposed plans and elevations",
      "Design visualisation",
      "Change-of-use supporting drawings",
    ],
    outcome:
      "A redundant building given a viable, attractive new life — showing how thoughtful conversion can unlock a property's potential.",
    cover: portfolioImages.chapelGallery,
    gallery: [wi("chapelRender", "Design render of the conversion")],
    reviewed: "June 2026",
    status: "published",
    homeownerPermissionConfirmed: true,
    relatedServices: ["change-of-use-applications", "concept-design-feasibility"],
  },
  {
    slug: "pharmacy-fit-out",
    title: "Pharmacy shopfront & fit-out",
    seoTitle: "Pharmacy Shopfront & Fit-Out", // B1: location first (Dec 2026)
    town: "North West",
    propertyType: "Retail unit",
    projectType: "Commercial fit-out",
    summary: "A bright, accessible pharmacy shopfront and fit-out within a retail parade in the North West, shown as a design visualisation of the proposed scheme.",
    brief:
      "Design a bright, welcoming pharmacy unit within a retail parade, with clear branding and an accessible entrance.",
    challenge:
      "Working within an existing retail shell to create a calm, legible space that reads clearly from outside and works efficiently within.",
    designResponse:
      "A fully glazed shopfront with branded window graphics and signage, an accessible automatic entrance, and a clean, well-lit interior arranged around the dispensing counter and a private consultation space.",
    planningRoute:
      "Shopfront and signage changes can need advertisement consent and, depending on the unit, planning input — confirmed with the local authority for the specific premises.",
    buildingRegsRoute:
      "Fit-out building-regulations work would cover accessibility, fire safety, services and the shopfront.",
    drawings: [
      "Shopfront elevation and signage",
      "Proposed internal layout",
      "Design visualisation",
    ],
    outcome:
      "A bright, accessible retail space with a strong street presence — commercial fit-out design alongside the residential work.",
    cover: portfolioImages.pharmacy,
    reviewed: "June 2026",
    status: "published",
    homeownerPermissionConfirmed: true,
    relatedServices: ["change-of-use-applications", "measured-building-surveys"],
  },
];

/**
 * Every case study, in the order they appear on /projects and in the sitemap:
 * the ones Sean publishes himself through /admin/ first (newest work leads),
 * then Sean's Sep 2026 running order, then the June 2026 set. Reordering the
 * hand-authored sets is a matter of moving entries within brief2Projects — the
 * hub, the home page's featured three and the sitemap all follow this array.
 *
 * cmsProjects is GENERATED from content/projects/*.json by
 * scripts/sync-cms-projects.mjs (npm "prebuild"). It is an empty array until
 * Sean publishes something, so this costs nothing until it is used.
 */
// F3 (Dec 2026 review): Sean confirmed every homeowner in the Sep 2026 set has
// agreed to their project being published ("confirmed by all home owners").
const brief2Confirmed: Project[] = brief2Projects.map((p) => ({
  ...p,
  homeownerPermissionConfirmed: true,
}));

export const projects: Project[] = [...cmsProjects, ...brief2Confirmed, ...legacyProjects];

export const publishedProjects = projects.filter((p) => p.status !== "draft");

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/** "Liscard, Wallasey" → "liscard": the town a case study is filed under. */
function townKey(p: Project): string {
  return p.town.replace(/,.*$/, "").trim().toLowerCase();
}

/**
 * Spread a list across towns — one project from each town in turn, keeping the
 * published order within a town — so a busy town does not fill every slot
 * (CL-04, Dec 2026: every money page used to show the same three Wallasey
 * Village jobs).
 */
export function spreadByTown(list: Project[], limit = Number.POSITIVE_INFINITY): Project[] {
  const groups = new Map<string, Project[]>();
  for (const p of list) {
    const k = townKey(p);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  const out: Project[] = [];
  for (let round = 0; out.length < limit; round++) {
    let added = false;
    for (const g of groups.values()) {
      if (g[round] && out.length < limit) {
        out.push(g[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  return out;
}

/**
 * Case studies to show on a service page — the "few clickable links from the
 * projects page" Sean's brief asks for on nearly every service. Up to six, one
 * per town first, so the page carries real local evidence from across the area.
 */
export function projectsForService(serviceSlug: string, limit = 6): Project[] {
  return spreadByTown(
    publishedProjects.filter((p) => p.relatedServices?.includes(serviceSlug)),
    limit
  );
}

/**
 * Case studies to show as examples on a guide (CONT-09). The guides are written
 * for homeowners, so only home projects (extensions, lofts, garage conversions)
 * are used, narrowed to the guide's subject where it has one; the conservation
 * guides use the Port Sunlight survey. The list is rotated by the guide's slug
 * BEFORE the one-per-town spread, so the picks come from different towns and
 * still vary from guide to guide.
 */
export function projectsForGuide(
  g: { slug: string; ctaService?: string; category?: string },
  limit = 3
): Project[] {
  const s = g.slug;
  const svc = g.ctaService?.replace(/^\/services\//, "");
  const isHome = (p: Project) => projectCategories(p).some((c) => c !== "other");
  let fits: (p: Project) => boolean;
  if (/conservation/.test(s)) fits = (p) => p.slug === "port-sunlight-measured-survey";
  else if (/loft/.test(s)) fits = (p) => projectCategories(p).includes("loft-conversions");
  else if (/garage/.test(s)) fits = (p) => projectCategories(p).includes("garage-conversions");
  else if (svc && !GENERIC_SERVICES.has(svc))
    fits = (p) => isHome(p) && Boolean(p.relatedServices?.includes(svc));
  else fits = isHome;
  const all = publishedProjects.filter(fits);
  if (all.length === 0) return [];
  const start = slugHash(s) % all.length;
  return spreadByTown([...all.slice(start), ...all.slice(0, start)], limit);
}

/** Case studies in a given area (Project.relatedAreas), in published order. */
export function projectsForArea(areaSlug: string, limit = 3): Project[] {
  return publishedProjects.filter((p) => p.relatedAreas?.includes(areaSlug)).slice(0, limit);
}

/** The two drawing services nearly every project carries — too generic to match on. */
export const GENERIC_SERVICES = new Set(["planning-drawings-wirral", "building-regulations-drawings-wirral"]);

/**
 * Other case studies to show at the foot of one (CONT-16, Dec 2026): the same
 * kind of project first (extension / loft / garage / other), then a shared
 * specific service (ignoring the two drawing services nearly every project
 * has), then the same project type — so a loft conversion offers more loft
 * conversions, not a social club. The generic services are only a last resort.
 */
export function relatedCaseStudies(project: Project, limit = 3): Project[] {
  const others = publishedProjects.filter((p) => p.slug !== project.slug);
  const cats = projectCategories(project);
  const specific = (project.relatedServices ?? []).filter((s) => !GENERIC_SERVICES.has(s));
  const score = (p: Project) =>
    (projectCategories(p).some((c) => cats.includes(c)) ? 4 : 0) +
    (p.relatedServices?.some((s) => specific.includes(s)) ? 2 : 0) +
    (p.projectType === project.projectType ? 1 : 0);
  // Rotate the start point deterministically by slug so every relevant case
  // study gets a fair share of "More projects like this" links (SEO audit 8.6),
  // instead of every page pointing at the same first three.
  const rotate = (list: Project[]) => {
    if (list.length === 0) return list;
    const start = slugHash(project.slug) % list.length;
    return [...list.slice(start), ...list.slice(0, start)];
  };
  const sameKind = others.filter((p) => score(p) >= 4);
  if (sameKind.length >= limit) return rotate(sameKind).slice(0, limit);
  // Not enough of the same kind: keep them all, then the closest of the rest
  // (a shared specific service or type, then a shared generic service).
  const extra = others
    .filter(
      (p) =>
        !sameKind.includes(p) &&
        (score(p) > 0 || p.relatedServices?.some((s) => project.relatedServices?.includes(s)))
    )
    .sort((a, b) => score(b) - score(a));
  return [...sameKind, ...extra].slice(0, limit);
}

/** Filter categories for the /projects hub (D1). A project can sit in several. */
export const projectCategoryLabels = {
  extensions: "Extensions",
  "loft-conversions": "Loft conversions",
  "garage-conversions": "Garage conversions",
  other: "Other projects",
} as const;
export type ProjectCategory = keyof typeof projectCategoryLabels;

export function projectCategories(p: Project): ProjectCategory[] {
  const svc = p.relatedServices ?? [];
  const type = p.projectType.toLowerCase();
  const cats: ProjectCategory[] = [];
  if (svc.includes("house-extensions") || /extension/.test(type)) cats.push("extensions");
  if (svc.includes("loft-conversions") || /loft|dormer/.test(type)) cats.push("loft-conversions");
  if (svc.includes("garage-conversion-drawings-wirral") || /garage/.test(type))
    cats.push("garage-conversions");
  if (cats.length === 0) cats.push("other");
  return cats;
}

/** Small stable string hash (FNV-1a) — deterministic across builds. */
export function slugHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// The "coming soon" placeholder cards and the /projects empty state they fed
// were removed in Sep 2026 — with 40+ real case studies published, that branch
// was unreachable dead code.
