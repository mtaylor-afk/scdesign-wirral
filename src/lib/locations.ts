/**
 * Location data for the /areas/[slug] pages. Each entry carries UNIQUE local
 * content — no thin duplicates. Architectural-design wording, design-only.
 *
 * tier: "core" = Wirral (prioritised), "wider" = surrounding areas genuinely
 * served. Conservation/planning claims are hedged — confirm with Wirral Council.
 */

import { workImages, type WorkImageId } from "./work-images";

/**
 * Town photo for an area page (Dec 2026 review C2): Sean's own photos of the
 * towns, captioned with the town name. Deliberately a separate type from
 * WorkImage (whose kinds mirror the CMS vocabulary), so a town scene can never
 * pick up a "Design visualisation" or "Project photo" label.
 */
export type AreaImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

/**
 * A completed local project featured at the top of ONE area page, in place of
 * the town photo (Dec 2026, Wallasey). The town photo stays on the /areas card.
 * The template only uses this when the project still exists, so retiring the
 * case study quietly falls back to the standard area hero.
 */
export type FeaturedProject = {
  /** Case-study slug, linked from the hero's second button. */
  project: string;
  /** Text of that second button. */
  linkLabel: string;
  /** Text of the hero's main button (default `cta.primary.label`). */
  ctaLabel?: string;
  /** Must be a real completed-build photo (`kind: "photo"`), never a render. */
  image: AreaImage & { objectPosition?: string };
};

/** FAQ shown on an area page. `read` renders a guide link under the answer
 *  (visible only, not in the FAQ JSON-LD, the same as lib/faqs.ts). */
export type AreaFaq = { q: string; a: string; read?: { href: string; label: string } };

export type Location = {
  slug: string;
  name: string;
  intro: string;
  local: string; // unique local-flavour paragraph
  emphasis: string[]; // locally relevant service emphasis
  faqs: AreaFaq[];

  /* ---- Optional rich fields (drive the v2 area-page template) ---- */
  tier?: "core" | "wider"; // core = Wirral, wider = surrounding (default core)
  /** Other places this page covers (e.g. Meols on the Hoylake page), so a case
   *  study filed under one of them links here. Only places the page names. */
  alsoCovers?: string[];
  /**
   * Set true to drop this area from search (noindex) AND the sitemap. DEFAULT:
   * unset → indexed. This is the owner-decision switch for the WIDER areas
   * (liverpool, chester, crosby, ellesmere-port, neston) — they are kept indexed
   * for now; flip to `noindex: true` per area once the owner decides.
   */
  noindex?: boolean;
  metaTitle?: string;
  metaDescription?: string;
  propertyContext?: string[]; // paragraphs about local housing stock
  localPlanning?: string[]; // paragraphs about local planning/conservation context
  sections?: { heading: string; body: string[] }[];
  relevantServices?: string[]; // service slugs most relevant locally
  nearby?: string[]; // nearby area slugs
  /** Town photo (set from AREA_IMAGES below, not per entry). */
  image?: AreaImage;
  /** Completed local project shown at the top instead of the town photo. */
  featured?: FeaturedProject;
};

/** Build a featured-project image from a work-images id. Throws at build time
 *  if the id is not a real photo, so a design visualisation can never be
 *  presented as a completed build. */
function featuredPhoto(
  id: WorkImageId,
  alt: string,
  caption: string,
  objectPosition?: string
): FeaturedProject["image"] {
  const img = workImages[id];
  if (img.kind !== "photo") {
    throw new Error(`Featured area image "${id}" must be a photo, not a ${img.kind}.`);
  }
  return { src: img.src, width: img.width, height: img.height, alt, caption, objectPosition };
}

/**
 * Area slug -> town photo id in work-images.ts (Sean's own photos, Dec 2026
 * review C2). Moreton and Hoylake are excluded (the supplied pictures are
 * period scenes, not the towns today); areas without an entry show no image.
 */
const AREA_IMAGES: Partial<Record<string, WorkImageId>> = {
  "new-brighton": "areaNewBrighton",
  wallasey: "areaWallasey",
  birkenhead: "areaBirkenhead",
  bebington: "areaBebington",
  heswall: "areaHeswall",
  "west-kirby": "areaWestKirby",
  bromborough: "areaBromborough",
  upton: "areaUpton",
  "port-sunlight": "areaPortSunlight",
};

const designServices = ["house-extensions", "loft-conversions", "residential-design"];

export const locations: Location[] = [
  /* ============================ CORE WIRRAL ============================ */
  {
    slug: "wallasey",
    name: "Wallasey",
    tier: "core",
    metaTitle: "Architectural Designer Wallasey | Extensions & Planning",
    metaDescription:
      "Wallasey-based architectural design for extensions, loft conversions and planning drawings. Local studio covering Liscard, Egremont, New Brighton and Seacombe.",
    intro:
      "Architectural design for homeowners in Wallasey — extensions, loft conversions and planning drawings, from a studio based right here in the town.",
    local:
      "As a Wallasey-based studio, we know the local mix well — from the Edwardian and Victorian terraces around Liscard and Egremont to the semis of Wallasey Village and the seafront properties of New Brighton. Older homes often reward a sympathetic design approach, and that's exactly the kind of work we enjoy.",
    propertyContext: [
      "Wallasey's housing spans tightly-packed period terraces, bay-fronted Edwardian semis and inter-war housing further from the front. Rear extensions and loft conversions are the most common ways to add space, and the right approach depends a lot on the age and orientation of the house.",
      "On the New Brighton and Egremont seafront, light and outlook are a real asset — we design to make the most of them while keeping the work practical for a coastal setting.",
    ],
    localPlanning: [
      "Parts of Wallasey fall within designated conservation areas, and some streets may carry tighter controls — always confirm the position for your specific address with Wirral Council. We advise on the likely planning route and prepare the drawings your project needs.",
    ],
    emphasis: [
      "Period-property extensions",
      "Loft conversions in semis and terraces",
      "Planning drawings for conservation-sensitive streets",
    ],
    relevantServices: [...designServices, "planning-drawings-wirral"],
    nearby: ["new-brighton", "birkenhead", "moreton", "bebington"],
    // Dec 2026: lead with a completed local extension. The garden-view photo
    // the brief named (external-finish.jpg) is only 320x240, so this uses the
    // finished kitchen from the same project until Sean supplies the full-size
    // garden original (then switch to wvSideExtExternal, same URL upgraded).
    featured: {
      project: "wallasey-village-side-extension",
      linkLabel: "See the Wallasey Village side extension",
      ctaLabel: "Discuss my project with Sean",
      image: featuredPhoto(
        "wvSideExtKitchen",
        "Finished open-plan kitchen with a marble-effect island and a flat rooflight overhead",
        "Completed side extension in Wallasey Village: a new open-plan kitchen, plus a home office, utility and WC.",
        "50% 35%"
      ),
    },
    faqs: [
      {
        q: "Do I need an architect for my Wallasey extension?",
        a: "For a typical home extension, you can work with a Chartered Architectural Technologist. Sean Corser MCIAT designs extensions and prepares planning and technical drawings that builders can use to quote for the work.",
        read: {
          href: "/guides/architect-vs-architectural-designer",
          label: "architects and architectural designers",
        },
      },
      {
        q: "Do you cover all of Wallasey?",
        a: "Yes — Liscard, Egremont, New Brighton, Wallasey Village, Seacombe and the surrounding streets are all firmly within our core area.",
      },
      {
        q: "Can you help with older Wallasey homes?",
        a: "Definitely. A lot of our work is on period properties where the design needs to respect the original character while adding modern, usable space.",
      },
    ],
  },
  {
    slug: "birkenhead",
    name: "Birkenhead",
    tier: "core",
    metaTitle: "Architectural Designer Birkenhead | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Birkenhead homes — extensions, loft conversions and building-regs drawings across Oxton, Prenton and Claughton.",
    intro:
      "Architectural design and planning drawings for Birkenhead homeowners looking to extend, convert a loft or reimagine their space.",
    local:
      "Birkenhead's housing runs from grand Victorian villas near the park to compact terraces and post-war semis. Each calls for a different design response, and we tailor extensions and loft conversions to suit both the property and the street.",
    propertyContext: [
      "Around Birkenhead Park and Claughton you'll find larger Victorian and Edwardian homes that suit more ambitious extensions and well-proportioned loft conversions. Closer to the town centre, compact terraces benefit from clever rear and side-return design that adds light without losing the garden.",
    ],
    localPlanning: [
      "Birkenhead Park and several surrounding streets sit within conservation areas where design quality and materials matter — confirm your address with Wirral Council. We prepare sensitive, well-justified drawings where that context applies.",
    ],
    emphasis: ["Rear & side extensions", "Loft conversions", "Building-regulations drawings"],
    relevantServices: [...designServices],
    nearby: ["oxton", "prenton", "wallasey", "bebington"],
    faqs: [
      {
        q: "Do you work across Birkenhead and Oxton?",
        a: "Yes — Birkenhead, Oxton, Prenton and Claughton are all within easy reach of our Wallasey base.",
      },
      {
        q: "Can you design a larger extension on a villa?",
        a: "We regularly design more ambitious extensions on larger period homes, balancing scale, light and planning considerations.",
      },
    ],
  },
  {
    slug: "bebington",
    name: "Bebington",
    tier: "core",
    metaTitle: "Architectural Designer Bebington | Extensions & Home Design",
    metaDescription:
      "Bespoke architectural design for Bebington homes — extensions, loft conversions and design drawings, including conservation-sensitive work near Port Sunlight.",
    intro:
      "Bespoke architectural design for Bebington homes — thoughtfully planned extensions, loft conversions and design drawings.",
    local:
      "Bebington sits in one of Wirral's most attractive residential settings, close to Port Sunlight and its famously protected streets. We design extensions and alterations that sit comfortably within their surroundings, whether that's a 1930s semi in Higher Bebington or a home near a conservation area.",
    propertyContext: [
      "Lower and Higher Bebington offer a lot of generous inter-war and post-war family homes — ideal candidates for kitchen-diner extensions and loft conversions that genuinely improve day-to-day living.",
    ],
    localPlanning: [
      "Nearby Port Sunlight is a conservation area with strong design controls, and parts of Bebington may carry their own considerations — always confirm the position for your address with Wirral Council before assuming permitted development applies.",
    ],
    emphasis: [
      "Conservation-sensitive design",
      "Kitchen-living extensions",
      "Concept & space planning",
    ],
    relevantServices: [...designServices],
    nearby: ["port-sunlight", "bromborough", "eastham", "prenton"],
    faqs: [
      {
        q: "Can you design within a conservation area?",
        a: "Yes. Conservation-area work needs a sensitive, well-justified design — we prepare drawings with that context in mind and never promise approval.",
      },
      {
        q: "Do you cover Lower and Higher Bebington?",
        a: "Both, along with Spital and the surrounding area.",
      },
    ],
  },
  {
    slug: "heswall",
    name: "Heswall",
    tier: "core",
    metaTitle: "Architectural Designer Heswall | View-Led Extensions",
    metaDescription:
      "Architectural design for Heswall homeowners — premium extensions, loft conversions and planning drawings designed around sloping sites and Dee Estuary views.",
    intro:
      "Architectural design for Heswall homeowners — premium extensions, loft conversions and planning drawings with a view.",
    local:
      "Heswall's elevated, leafy plots often come with sloping sites and fantastic outlooks across the Dee Estuary. We love designing extensions that make the most of those views and levels rather than fighting them.",
    propertyContext: [
      "Heswall has some of Wirral's largest and most individual homes, from substantial detached houses on the hill to characterful properties near the lower village. Split levels and changes in ground level are common — and a genuine design opportunity when handled from the start.",
    ],
    localPlanning: [
      "Some parts of Heswall fall within or near sensitive landscape and conservation designations — confirm your address with Wirral Council. We advise on the likely route and prepare the supporting drawings.",
    ],
    emphasis: ["View-led extension design", "Sloping-site design", "Premium residential design"],
    relevantServices: [...designServices, "planning-drawings-wirral"],
    nearby: ["west-kirby", "neston", "bebington", "greasby"],
    faqs: [
      {
        q: "Can you design for a sloping Heswall plot?",
        a: "Yes — split levels and changes in ground level are an opportunity for great design, and we plan them carefully from the start.",
      },
      {
        q: "Do you handle larger Heswall projects?",
        a: "We're well suited to more ambitious, design-led projects on Heswall's larger plots.",
      },
    ],
  },
  {
    slug: "west-kirby",
    name: "West Kirby",
    tier: "core",
    metaTitle: "Architectural Designer West Kirby | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for West Kirby homes — coastal-aware extensions and loft conversions across West Kirby, Caldy and Newton.",
    intro:
      "Architectural design and planning drawings for West Kirby homes — coastal-aware extensions and loft conversions.",
    local:
      "West Kirby's coastal location and mix of characterful homes near the marine lake mean light, outlook and durability all matter. We design extensions that open up to the light while staying practical for a seaside setting.",
    propertyContext: [
      "From substantial homes in Caldy to family houses around the town and Newton, West Kirby rewards designs that maximise glazing and orientation toward the light and the estuary, while detailing sensibly for a coastal climate.",
    ],
    localPlanning: [
      "Parts of West Kirby and Caldy sit within conservation areas or sensitive landscape settings — confirm your address with Wirral Council. We prepare drawings with that context in mind.",
    ],
    emphasis: [
      "Light-led extension design",
      "Loft conversions",
      "Coastal-aware detailing in drawings",
    ],
    relevantServices: [...designServices],
    nearby: ["hoylake", "heswall", "greasby", "moreton"],
    faqs: [
      {
        q: "Do you cover West Kirby and Caldy?",
        a: "Yes — West Kirby, Caldy and Newton are all within our core Wirral area.",
      },
      {
        q: "Can you maximise light and views?",
        a: "That's a core part of how we design — orientation, glazing and layout all planned around light and outlook.",
      },
    ],
  },
  {
    slug: "hoylake",
    alsoCovers: ["Meols"],
    name: "Hoylake",
    tier: "core",
    metaTitle: "Architectural Designer Hoylake | Coastal Extensions & Design",
    metaDescription:
      "Architectural design for Hoylake and Meols homeowners — character-sensitive extensions, loft conversions and planning drawings by the coast.",
    intro:
      "Architectural design for Hoylake homeowners — extensions, loft conversions and design drawings by the coast.",
    local:
      "Hoylake and Meols have a strong seaside-town character, from cottages to substantial detached homes. We design extensions and conversions that respect that character while delivering the modern, light-filled space families want.",
    propertyContext: [
      "Hoylake's older streets and Meols' mix of period and newer homes both reward a context-aware approach — matching proportions and materials so an extension reads as part of the house, not bolted on.",
    ],
    localPlanning: [
      "Parts of Hoylake and Meols fall within conservation areas — confirm your address with Wirral Council, as permitted development rights are often reduced in those locations.",
    ],
    emphasis: ["Character-sensitive extensions", "Loft conversions", "Planning drawings"],
    relevantServices: [...designServices],
    nearby: ["west-kirby", "moreton", "greasby", "heswall"],
    faqs: [
      {
        q: "Do you work in Hoylake and Meols?",
        a: "Yes — both are firmly within our local area, along with neighbouring West Kirby.",
      },
      {
        q: "Can you design in keeping with the area?",
        a: "Absolutely — sympathetic, context-aware design is central to how we work.",
      },
    ],
  },
  {
    slug: "bromborough",
    name: "Bromborough",
    tier: "core",
    metaTitle: "Architectural Designer Bromborough | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Bromborough homeowners — practical, budget-aware extensions and loft conversions across south Wirral.",
    intro:
      "Architectural design and planning drawings for Bromborough homeowners — practical, well-planned extensions and loft conversions.",
    local:
      "Bromborough's family housing — much of it post-war and later estates — is ideal for value-adding extensions and loft conversions. We focus on practical, budget-aware design that genuinely improves day-to-day living.",
    propertyContext: [
      "Across Bromborough and into Eastham, semis and detached family homes lend themselves to single and two-storey rear extensions and straightforward loft conversions. We keep the design buildable and good value, so the project stays realistic.",
    ],
    localPlanning: [
      "Many Bromborough projects are straightforward for planning, though limits still apply and some areas carry their own conditions — we advise on the likely route, confirmed with Wirral Council.",
    ],
    emphasis: ["Family-home extensions", "Loft conversions", "Budget-aware design"],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["eastham", "bebington", "port-sunlight", "ellesmere-port"],
    faqs: [
      {
        q: "Do you cover Bromborough and Eastham?",
        a: "Yes — Bromborough, Eastham and the surrounding south-Wirral area are all within reach.",
      },
      {
        q: "Can you design to add value?",
        a: "We design with everyday living and resale value both in mind, so the project works for you now and later.",
      },
    ],
  },
  {
    slug: "new-brighton",
    name: "New Brighton",
    tier: "core",
    metaTitle: "Architectural Designer New Brighton | Extensions & Lofts",
    metaDescription:
      "Architectural design for New Brighton homeowners — seafront and period-property extensions, loft conversions and planning drawings on the Wirral coast.",
    intro:
      "Architectural design for New Brighton homeowners — extensions, loft conversions and planning drawings on the Wirral coast.",
    local:
      "New Brighton blends Victorian seafront terraces with later homes and a lively, regenerating front. We design extensions and conversions that make the most of light and outlook while respecting the area's period character.",
    propertyContext: [
      "Many New Brighton homes are bay-fronted period terraces and semis where rear extensions and loft conversions add the most. Sea-facing properties benefit from designs that open up to the view and the light.",
    ],
    localPlanning: [
      "Parts of New Brighton sit within or near conservation areas — confirm your address with Wirral Council, as that affects permitted development and the design approach.",
    ],
    emphasis: ["Seafront-aware design", "Period-terrace extensions", "Loft conversions"],
    relevantServices: [...designServices, "planning-drawings-wirral"],
    nearby: ["wallasey", "moreton", "birkenhead"],
    faqs: [
      {
        q: "Do you cover New Brighton?",
        a: "Yes — New Brighton is part of our core Wallasey area, so we're very local to it.",
      },
      {
        q: "Can you design for a sea-facing home?",
        a: "Yes — we design to make the most of light and outlook while detailing sensibly for the coastal setting.",
      },
    ],
  },
  {
    slug: "moreton",
    name: "Moreton",
    tier: "core",
    metaTitle: "Architectural Designer Moreton, Wirral | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Moreton homeowners — practical extensions, loft conversions and garage conversions across central Wirral.",
    intro:
      "Architectural design and planning drawings for Moreton homeowners — practical extensions, loft conversions and home improvements.",
    local:
      "Moreton's mix of inter-war and post-war family homes is well suited to extensions, loft conversions and garage conversions that add real space without overcomplicating things. We keep the design clear, buildable and good value.",
    propertyContext: [
      "Semis and detached homes across Moreton and Leasowe lend themselves to single and two-storey rear extensions and straightforward lofts. Integral garages are common here too, and converting them is one of the most cost-effective ways to gain a room.",
    ],
    localPlanning: [
      "Most Moreton projects are straightforward for planning, but limits still apply — we advise on the likely route and prepare the drawings, confirmed with Wirral Council.",
    ],
    emphasis: ["Family-home extensions", "Garage conversions", "Loft conversions"],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["upton", "wallasey", "greasby", "hoylake"],
    faqs: [
      {
        q: "Do you cover Moreton and Leasowe?",
        a: "Yes — both are central to Wirral and very close to our base.",
      },
      {
        q: "Can you convert my integral garage?",
        a: "Yes — garage conversions are a popular, cost-effective way to add a room, and we prepare the design and building-regulations drawings.",
      },
    ],
  },
  {
    slug: "upton",
    name: "Upton",
    tier: "core",
    metaTitle: "Architectural Designer Upton, Wirral | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Upton homeowners — extensions, loft conversions and garage conversions across central Wirral.",
    intro:
      "Architectural design and planning drawings for Upton homeowners — extensions, loft conversions and home improvements.",
    local:
      "Upton's suburban family homes are ideal candidates for extensions and loft conversions that add the space a growing family needs. We design practically, with build cost and everyday living both in mind.",
    propertyContext: [
      "Upton has a lot of post-war and later semis and detached houses. Rear and two-storey extensions, loft conversions and garage conversions all feature regularly, and clear drawings let local builders price them accurately.",
    ],
    localPlanning: [
      "Most Upton projects follow a straightforward planning route, though limits apply and some plots carry their own considerations — confirmed with Wirral Council.",
    ],
    emphasis: ["Two-storey extensions", "Loft conversions", "Garage conversions"],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["greasby", "moreton", "prenton", "birkenhead"],
    faqs: [
      {
        q: "Do you cover Upton and Woodchurch?",
        a: "Yes — Upton and the surrounding central-Wirral area are well within our patch.",
      },
      {
        q: "Can builders quote from your drawings?",
        a: "Yes — a clear drawing pack lets local builders price the same scope accurately.",
      },
    ],
  },
  {
    slug: "greasby",
    name: "Greasby",
    tier: "core",
    metaTitle: "Architectural Designer Greasby | Family Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Greasby homeowners — practical, value-adding extensions, loft conversions and garage conversions.",
    intro:
      "Architectural design and planning drawings for Greasby homeowners — practical, value-adding extensions and conversions.",
    local:
      "Greasby is a popular family village with plenty of post-war and later housing that suits extensions and loft conversions. We design with everyday living and resale value both in mind.",
    propertyContext: [
      "Detached and semi-detached family homes across Greasby and Frankby lend themselves to rear and side extensions and straightforward loft conversions. Generous plots often allow a well-proportioned extension without crowding the garden.",
    ],
    localPlanning: [
      "Greasby projects are usually straightforward for planning, though the usual limits apply — we advise on the likely route, confirmed with Wirral Council.",
    ],
    emphasis: ["Family-home extensions", "Loft conversions", "Budget-aware design"],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["upton", "west-kirby", "hoylake", "moreton"],
    faqs: [
      {
        q: "Do you cover Greasby and Frankby?",
        a: "Yes — both are within our core Wirral area.",
      },
      {
        q: "Can you design to add value?",
        a: "We design for everyday living and resale value, so the project works for you now and later.",
      },
    ],
  },
  {
    slug: "oxton",
    name: "Oxton",
    tier: "core",
    metaTitle: "Architectural Designer Oxton | Conservation-Sensitive Design",
    metaDescription:
      "Architectural design and planning drawings for Oxton homes — extensions and alterations handled carefully in a characterful, conservation-sensitive village.",
    intro:
      "Sensitive architectural design and planning drawings for Oxton homeowners — extensions and alterations handled with real care.",
    local:
      "Oxton is one of Wirral's most characterful areas, with handsome Victorian villas and a strong sense of place. Much of Oxton Village is designated as a conservation area, so design quality, materials and proportion matter a great deal — exactly the kind of careful work we enjoy.",
    propertyContext: [
      "Oxton's larger period homes can take well-considered extensions, but the design must respect the original architecture and the street. We focus on proportion, materials and detail so a proposal reads as a natural part of the house.",
    ],
    localPlanning: [
      "Much of Oxton Village is a designated conservation area, which usually reduces permitted development rights and means a full, well-justified planning application is more likely. The exact boundary and any controls must be confirmed for your address with Wirral Council — we then design and present the proposal sensitively, without ever promising approval.",
    ],
    emphasis: [
      "Conservation-sensitive extension design",
      "Period-villa alterations",
      "Well-justified planning drawings",
    ],
    relevantServices: ["house-extensions", "residential-design"],
    nearby: ["birkenhead", "prenton", "bebington", "wallasey"],
    faqs: [
      {
        q: "Is Oxton a conservation area?",
        a: "Much of Oxton Village is designated as a conservation area, but boundaries vary street to street — always confirm your specific address with Wirral Council. We design sensitively for that context.",
      },
      {
        q: "Can I still extend a home in Oxton?",
        a: "Often yes, but the design needs to be sensitive and a full planning application is more likely. We prepare careful, well-justified drawings and never promise approval.",
      },
    ],
  },
  {
    slug: "port-sunlight",
    name: "Port Sunlight",
    tier: "core",
    metaTitle: "Architectural Designer Port Sunlight | Heritage Design",
    metaDescription:
      "Heritage-sensitive architectural design advice for Port Sunlight homeowners. A designated conservation village — confirm any works with Wirral Council first.",
    intro:
      "Heritage-sensitive architectural design advice for Port Sunlight and the surrounding area, where character and conservation come first.",
    local:
      "Port Sunlight is a designated conservation area of national significance — a planned model village with strict protections on its buildings and streetscape. Any alterations here are highly sensitive, and homeowners should always start by confirming what is and isn't possible with Wirral Council.",
    propertyContext: [
      "The village's cottages and terraces are an exceptional, protected ensemble. Where work is possible at all, the emphasis is entirely on preserving character, materials and proportion. We bring a careful, respectful approach to design in and around the village.",
    ],
    localPlanning: [
      "Because Port Sunlight is a designated conservation area (with many listed structures), permitted development rights are typically very limited and additional consents may apply. This is not a setting for assumptions — the council's guidance is the starting point for any project, and we work strictly within it. We never promise approval.",
    ],
    emphasis: [
      "Heritage-sensitive design advice",
      "Careful, well-justified proposals",
      "Work in and around the conservation village",
    ],
    relevantServices: ["residential-design"],
    nearby: ["bebington", "bromborough", "eastham", "prenton"],
    faqs: [
      {
        q: "Can I extend a house in Port Sunlight?",
        a: "Port Sunlight is a highly protected conservation village, so options are very limited and additional consents may apply. Always begin by confirming what's possible with Wirral Council — we then work strictly within that.",
      },
      {
        q: "Do you guarantee approval here?",
        a: "No — and you should be wary of anyone who does. In a setting this sensitive, the council's guidance comes first and every proposal is judged on its merits.",
      },
    ],
  },
  {
    slug: "eastham",
    name: "Eastham",
    tier: "core",
    metaTitle: "Architectural Designer Eastham | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Eastham homeowners — practical extensions, loft conversions and garage conversions across south Wirral.",
    intro:
      "Architectural design and planning drawings for Eastham homeowners — practical extensions, loft conversions and home improvements.",
    local:
      "Eastham combines established family housing with green surroundings near the country park and the Mersey. Its semis and detached homes are well suited to extensions and conversions that add space for a growing family.",
    propertyContext: [
      "Across Eastham and Eastham Village, post-war and later homes lend themselves to rear and two-storey extensions, loft conversions and garage conversions. We keep designs buildable and good value so local builders can price them accurately.",
    ],
    localPlanning: [
      "Eastham Village has historic character and may carry its own considerations — confirm your address with Wirral Council. Most projects elsewhere follow a straightforward planning route within the usual limits.",
    ],
    emphasis: ["Family-home extensions", "Loft conversions", "Garage conversions"],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["bromborough", "bebington", "port-sunlight", "ellesmere-port"],
    faqs: [
      {
        q: "Do you cover Eastham and Eastham Village?",
        a: "Yes — both, along with the surrounding south-Wirral area.",
      },
      {
        q: "Can you design a two-storey extension?",
        a: "Yes — where the plot and street suit it, we design well-proportioned two-storey extensions and prepare the drawings.",
      },
    ],
  },
  {
    slug: "prenton",
    name: "Prenton",
    tier: "core",
    metaTitle: "Architectural Designer Prenton | Extensions & Home Design",
    metaDescription:
      "Architectural design and planning drawings for Prenton homeowners — extensions, loft conversions and bespoke residential design across central Wirral.",
    intro:
      "Architectural design and planning drawings for Prenton homeowners — extensions, loft conversions and bespoke home design.",
    local:
      "Prenton offers a real range of homes, from larger period and inter-war houses to post-war semis. That variety means each project benefits from a design tailored to the specific house and street rather than a one-size-fits-all approach.",
    propertyContext: [
      "Prenton's bigger homes can take ambitious, well-proportioned extensions and loft conversions, while its semis suit practical rear and side-return designs. We tailor the approach to the property in every case.",
    ],
    localPlanning: [
      "Parts of Prenton sit close to conservation areas around Oxton and Birkenhead — confirm your address with Wirral Council. We advise on the likely route and prepare the drawings.",
    ],
    emphasis: ["Period & semi extensions", "Loft conversions", "Bespoke residential design"],
    relevantServices: [...designServices],
    nearby: ["oxton", "birkenhead", "upton", "bebington"],
    faqs: [
      {
        q: "Do you cover Prenton?",
        a: "Yes — Prenton is central to Wirral and very close to our base.",
      },
      {
        q: "Can you design for a larger Prenton home?",
        a: "Yes — we're well suited to ambitious, design-led work on Prenton's larger properties as well as practical semi extensions.",
      },
    ],
  },

  /* ======================= WIDER SURROUNDING AREAS ======================= */
  {
    slug: "neston",
    name: "Neston",
    tier: "wider",
    metaTitle: "Architectural Designer Neston | Extensions & Planning",
    metaDescription:
      "Architectural design for Neston and Parkgate homes — extensions, loft conversions and planning drawings, with village-sensitive and rural-edge design.",
    intro:
      "Architectural design for Neston and Parkgate homes — extensions, loft conversions and planning drawings.",
    local:
      "Neston and Parkgate combine historic streets with newer developments and some lovely rural-edge plots near the Dee. We tailor each design to its specific setting, whether that's a sensitive village street or a more open site.",
    propertyContext: [
      "From period cottages in old Neston and Parkgate to modern family homes on the edges, the area rewards designs that respond to their setting. Rural-edge plots can allow more ambitious, view-led design when handled carefully.",
    ],
    localPlanning: [
      "Neston and Parkgate include conservation areas and sit within Cheshire West and Chester for planning, not Wirral — so the local authority and policies differ. We prepare drawings with the correct local context, confirmed with the relevant authority.",
    ],
    emphasis: ["Village-street-sensitive design", "Rural-edge extensions", "Planning drawings"],
    relevantServices: [...designServices],
    nearby: ["heswall", "ellesmere-port", "west-kirby"],
    faqs: [
      {
        q: "Do you cover Neston and Parkgate?",
        a: "Yes — both, along with Little Neston and the surrounding area.",
      },
      {
        q: "Which council handles Neston planning?",
        a: "Neston falls under Cheshire West and Chester rather than Wirral Council, so policies differ. We prepare drawings with the correct local context.",
      },
    ],
  },
  {
    slug: "ellesmere-port",
    name: "Ellesmere Port",
    tier: "wider",
    metaTitle: "Architectural Designer Ellesmere Port | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Ellesmere Port homeowners — practical, buildable extensions and loft conversions.",
    intro:
      "Architectural design and planning drawings for Ellesmere Port homeowners — practical extensions and loft conversions.",
    local:
      "Ellesmere Port's estates and family homes are perfect candidates for extensions and loft conversions that add real space without overcomplicating things. We keep the design clear, buildable and good value.",
    propertyContext: [
      "Across Ellesmere Port, Whitby and Little Sutton, semis and detached family homes suit single and two-storey extensions and straightforward loft conversions, with clear drawings for accurate builder quotes.",
    ],
    localPlanning: [
      "Ellesmere Port sits within Cheshire West and Chester for planning, not Wirral — the authority and policies differ. We prepare drawings with the correct local context.",
      "Most extensions here are ordinary householder applications, or fall within permitted development where the house still has its rights. Newer estates sometimes carry planning conditions or covenants from when they were built, so it is worth checking the original permission for your road before assuming an extension is straightforward.",
    ],
    sections: [
      {
        heading: "Around the town centre",
        body: [
          "Ellesmere Port grew up where the Shropshire Union Canal meets the Mersey, and the historic canal docks — now home to the National Waterways Museum — are the oldest part of the town. Around them the town centre is largely post-war, with the Port Arcades shopping centre at its heart and Cheshire Oaks a short drive away.",
          "Housing changes as you move out from the centre: post-war and 1960s–70s estates close in, older semis and detached homes around Whitby and Little Sutton, and newer developments towards Great Sutton. That range is why we look at each house before suggesting what kind of extension or loft conversion will work best.",
        ],
      },
    ],
    emphasis: [
      "Single & two-storey extensions",
      "Loft conversions",
      "Straightforward, buildable design",
    ],
    relevantServices: [...designServices, "garage-conversion-drawings-wirral"],
    nearby: ["bromborough", "eastham", "neston"],
    faqs: [
      {
        q: "Do you cover Ellesmere Port and Whitby?",
        a: "Yes — Ellesmere Port, Whitby, Little Sutton and the surrounding area are within our service range.",
      },
      {
        q: "Can you keep the design cost-effective?",
        a: "Yes — we design with build cost in mind so your project stays realistic.",
      },
      {
        q: "Which council deals with planning in Ellesmere Port?",
        a: "Cheshire West and Chester Council handles planning and building control for Ellesmere Port, Whitby and Little Sutton — not Wirral Council. We prepare drawings to suit that authority's requirements.",
      },
    ],
  },
  {
    slug: "liverpool",
    name: "Liverpool",
    tier: "wider",
    metaTitle: "Architectural Designer Liverpool | Extensions & Lofts",
    metaDescription:
      "Architectural design and planning drawings for Liverpool homeowners — extensions, loft conversions and period-property design across the city.",
    intro:
      "Architectural design and planning drawings for Liverpool homeowners — extensions, loft conversions and bespoke home design across the water.",
    local:
      "Liverpool's housing is hugely varied — from Victorian terraces in the inner suburbs to larger homes in areas like Woolton, Allerton and Mossley Hill. We bring careful, design-led thinking to extensions and conversions across the city.",
    propertyContext: [
      "Period terraces and semis in south Liverpool reward sympathetic rear extensions and loft conversions, while larger suburban homes suit more ambitious schemes. We design to suit the original house in each case.",
    ],
    localPlanning: [
      "Liverpool projects fall under Liverpool City Council, with its own conservation areas and policies — separate from Wirral. We prepare drawings with the correct local context, confirmed with the council.",
      "The city has many conservation areas — from the Georgian streets near the centre to suburban villages such as Woolton — and some streets have extra controls on changes to front elevations, windows and roofs. Checking your address early saves redesigning later.",
    ],
    sections: [
      {
        heading: "Around the city centre",
        body: [
          "Liverpool's waterfront, with the Royal Liver Building and its neighbours at the Pier Head, sets the tone for a city with an exceptional stock of historic buildings. Just behind the centre, the Georgian Quarter around Rodney Street and Canning Street is one of the country's finest groups of Georgian terraces.",
          "Further out, Victorian and Edwardian terraces fill neighbourhoods such as Wavertree, Kensington and Aigburth, while the streets around Sefton Park, Mossley Hill, Allerton and Woolton have larger villas and family homes. A small terraced yard and a large suburban garden call for very different extensions, and we design for the house in front of us.",
        ],
      },
    ],
    emphasis: ["Terraced-house extensions", "Loft conversions", "Period-property design"],
    relevantServices: [...designServices, "planning-drawings-wirral"],
    nearby: ["crosby", "wallasey", "birkenhead"],
    faqs: [
      {
        q: "Do you work across the water in Liverpool?",
        a: "Yes — Liverpool is well within our wider service area, including the south Liverpool suburbs.",
      },
      {
        q: "Can you design for a Victorian terrace?",
        a: "Period terraces are a regular part of our work — rear extensions and lofts designed to suit the original house.",
      },
      {
        q: "Do I need planning permission for a rear extension on a Liverpool terrace?",
        a: "Often a modest single-storey rear extension can be built under permitted development, but it depends on the house, its history and whether it is in a conservation area. We check the likely route for your address and confirm it with Liverpool City Council where needed.",
      },
    ],
  },
  {
    slug: "chester",
    name: "Chester",
    tier: "wider",
    metaTitle: "Architectural Designer Chester | Extensions & Design",
    metaDescription:
      "Architectural design for Chester homeowners — sensitive, well-considered extensions, loft conversions and planning drawings in a heritage city.",
    intro:
      "Architectural design for Chester homeowners — sensitive, well-considered extensions, loft conversions and planning drawings.",
    local:
      "Chester's mix of historic and characterful homes means design quality and planning sensitivity are paramount, especially in and around conservation areas. We prepare carefully justified, context-aware drawings to support your project.",
    propertyContext: [
      "From period homes near the city to suburban family housing in the surrounding villages, Chester rewards a careful, context-led approach to extensions and conversions.",
    ],
    localPlanning: [
      "Chester falls under Cheshire West and Chester, with extensive conservation areas and heritage assets. The authority and policies differ from Wirral, and we prepare drawings with that context properly considered.",
      "Much of the historic city centre is a conservation area with a high concentration of listed buildings. Works to a listed building usually need listed building consent as well as, or instead of, planning permission, so the drawings and supporting statement need to explain the design carefully.",
    ],
    sections: [
      {
        heading: "Around the city centre",
        body: [
          "Chester's centre is ringed by its Roman and medieval city walls, the most complete in Britain, and is famous for the Rows — galleried, two-level shopping streets — along with the black-and-white timber-framed buildings, the Eastgate Clock and the cathedral. Very little changes inside the walls without careful thought about the setting.",
          "Beyond the walls, Hoole and Handbridge have rows of Victorian terraces and villas, Curzon Park and parts of Queen's Park have larger period homes, and suburbs such as Upton-by-Chester, Vicars Cross and Blacon are mostly twentieth-century family housing. Each suits a different approach to extending, from discreet rear additions on period streets to larger extensions on modern plots.",
        ],
      },
    ],
    emphasis: ["Conservation-aware design", "Period-home extensions", "Planning drawings"],
    relevantServices: [...designServices],
    nearby: ["ellesmere-port", "neston"],
    faqs: [
      {
        q: "Is Chester within your area?",
        a: "Yes — Chester sits within our wider service area and we're happy to work across the area.",
      },
      {
        q: "Can you handle sensitive planning contexts?",
        a: "We prepare drawings with conservation and heritage context properly considered, and never promise approval.",
      },
      {
        q: "My Chester home is listed — can you help?",
        a: "Yes. Alterations to a listed building normally need listed building consent from Cheshire West and Chester Council. We prepare the drawings and a clear explanation of the design; for some listed buildings the council may also expect a specialist heritage statement, which we can advise on.",
      },
    ],
  },
  {
    slug: "crosby",
    name: "Crosby",
    tier: "wider",
    metaTitle: "Architectural Designer Crosby | Period-Home Extensions",
    metaDescription:
      "Architectural design and planning drawings for Crosby and Blundellsands homeowners — extensions, loft conversions and light-led period-home design.",
    intro:
      "Architectural design and planning drawings for Crosby homeowners — extensions, loft conversions and bespoke home design.",
    local:
      "Crosby and Blundellsands have some superb period and coastal-edge homes where good design really pays off. We design extensions and conversions that enhance the property and make the most of the light and setting.",
    propertyContext: [
      "Larger period homes in Blundellsands and family housing across Crosby both reward considered, light-led design — whether that's a rear extension opening to the garden or a well-planned loft conversion.",
    ],
    localPlanning: [
      "Crosby falls under Sefton Council, with its own conservation areas and policies — separate from Wirral. We prepare drawings with the correct local context.",
      "Parts of Blundellsands and Waterloo lie within conservation areas, where changes to front elevations, boundaries and roofs get closer attention. It is worth checking your address with Sefton Council before settling on a design.",
    ],
    sections: [
      {
        heading: "Around the village centre",
        body: [
          "Crosby village, around Liverpool Road and Moor Lane, is the area's shopping centre, and Crosby Beach — home to Antony Gormley's Another Place, a hundred cast-iron figures looking out to sea — is a short walk away. Being so close to the coast, exposure to wind-driven rain is worth designing for, particularly on west-facing elevations.",
          "Blundellsands is known for large Victorian and Edwardian villas on generous plots, Waterloo has rows of Victorian terraces near the seafront, and inland Crosby has plenty of inter-war and post-war family homes. Our nearest published case study is a rear extension in Formby, just up the coast.",
        ],
      },
    ],
    emphasis: ["Period & coastal-edge extensions", "Loft conversions", "Light-led design"],
    relevantServices: [...designServices],
    nearby: ["liverpool"],
    faqs: [
      {
        q: "Do you cover Crosby and Blundellsands?",
        a: "Yes — both are within our wider service area across the Mersey.",
      },
      {
        q: "Can you design for larger Crosby homes?",
        a: "We're well suited to more ambitious, design-led work on Crosby's larger period properties.",
      },
      {
        q: "Who handles planning in Crosby and Blundellsands?",
        a: "Sefton Council handles planning and building control for Crosby, Blundellsands and Waterloo — not Liverpool or Wirral. We prepare drawings to suit its requirements.",
      },
    ],
  },
];

// Attach the town photos (kept out of the entries above so the slug list stays a
// plain array — scripts/sync-cms-projects.mjs reads this file as text).
for (const l of locations) {
  const id = AREA_IMAGES[l.slug];
  if (!id) continue;
  const img = workImages[id];
  l.image = {
    src: img.src,
    width: img.width,
    height: img.height,
    alt: img.alt,
    caption: l.name,
  };
}

export function getLocation(slug: string): Location | undefined {
  return locations.find((l) => l.slug === slug);
}

export const coreLocations = locations.filter((l) => l.tier !== "wider");
export const widerLocations = locations.filter((l) => l.tier === "wider");
