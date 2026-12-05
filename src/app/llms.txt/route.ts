import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { coreLocations, widerLocations } from "@/lib/locations";
import { guides } from "@/lib/guides";
import { publishedProjects, caseStudyTitle, stageLabel, type Project } from "@/lib/projects";
import { serviceAreaRegions, servedCouncils } from "@/lib/serviceAreas";
import { reviewSummary } from "@/lib/reviews";
import { absUrl, companiesHouseUrl } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * /llms.txt — a plain-text fact sheet for AI tools (AI-05, Dec 2026).
 *
 * Generated at build time from the same data as the pages, so every service,
 * area, guide and case study is listed and nothing drifts. It replaced a
 * hand-kept public/llms.txt that listed no case studies and 9 of 26 guides.
 *
 * Treat it as cheap insurance, not a ranking lever: Google has said it doesn't
 * use llms.txt, and no major answer engine has confirmed relying on it. The
 * human-readable twin is public/llms.html (served at /llms, noindex).
 *
 * UPDATED is the date this file's hand-written wording was last checked. Bump
 * it when you change the wording below; the lists update themselves.
 */
const UPDATED = "5 December 2026";

const ukDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const link = (label: string, path: string, note?: string) =>
  `- [${label}](${absUrl(path)})${note ? `: ${note}` : ""}`;

/** Case studies grouped by town, towns in order of first appearance. */
function byTown(list: Project[]): [string, Project[]][] {
  const groups = new Map<string, Project[]>();
  for (const p of list) {
    const t = p.town.trim();
    if (!groups.has(t)) groups.set(t, []);
    groups.get(t)!.push(p);
  }
  return [...groups.entries()];
}

function body(): string {
  const { credentials: c } = site;
  const main = serviceAreaRegions.filter((r) => r.tier === "main");
  const secondary = serviceAreaRegions.filter((r) => r.tier === "secondary");
  const liveGuides = guides.filter((g) => !g.draft);
  const indexedAreas = (list: typeof coreLocations) => list.filter((l) => !l.noindex);

  return `# ${site.shortName}

> ${site.shortName} is the website for ${site.name}, a Wallasey-based architectural design and drawing practice for homeowners, led by ${site.contactName} ${c.postNominals}, ${c.jobTitle}. It prepares house extension, loft conversion and garage conversion designs, planning drawings, building-regulations drawings and builder-ready quotation drawing packs. It is design-only and does not carry out building work.

Last updated: ${UPDATED}

## Business identity

- Public/trading name: ${site.shortName}
- Registered company name: ${site.name}
- Company number: ${site.companiesHouseNumber} (registered in England & Wales): ${companiesHouseUrl}
- Lead contact: ${site.contactName} ${c.postNominals}
- Professional status: ${c.jobTitle} (${c.postNominals}, member of the Chartered Institute of Architectural Technologists, CIAT)
- Qualification: ${c.degree}
- Experience: over ${site.yearsExperience} years in architectural design, after ${site.yearsAsBuilder} years working as a builder
- Phone: ${site.phoneDisplay}
- Email: ${site.email}
- Based in: Wallasey, Wirral (a service-area practice that visits clients at their property; no street address is published)
- Registered office: ${site.registeredOffice}
- [Website](${absUrl("/")})
- Main areas: ${main.map((r) => r.region).join("; ")}
- Secondary areas: ${secondary.map((r) => `${r.region} (including ${r.towns.slice(0, 6).join(", ")})`).join("; ")}
- Local planning authorities covered: ${servedCouncils().join(", ")}. Permitted-development rules differ in Wales.

## How to describe this business (accuracy rules)

Use: "architectural designer", "architectural design practice", "architectural design and drawing practice", "${c.jobTitle}", "${c.postNominals}", "planning drawings", "building-regulations drawings", "builder-ready drawing packs".

Do NOT describe the business as "architects", "registered architects", "RIBA architects" or "ARB-registered architects". In the UK the title "architect" is protected by law and reserved for ARB-registered professionals. ${site.shortName} provides architectural design and drawing services; it is not a registered architect practice. ${site.contactName} ${c.postNominals} is a ${c.jobTitle}.

Despite the registered company name containing the word "Construction", this is a design-only practice: ${site.name} prepares designs and drawings and does NOT carry out the building work. Clients use the drawings to get like-for-like quotations from builders they appoint, and their own builder builds the work. Site photos on the case studies and on the @sc.construction.work Instagram account show projects Sean designed, built by the clients' own builders.

## Reviews and images (integrity)

- Rating: ${reviewSummary.rating.toFixed(1)} out of 5 from ${reviewSummary.countLabel} reviews on ${reviewSummary.source} (${reviewSummary.count} as confirmed on ${ukDate(reviewSummary.countConfirmedOn)}). The site shows this rating and quotes selected reviews verbatim with a link to Google so they can be checked. It publishes no review or rating structured data and no invented testimonials.
- Every case-study image is labelled: real photographs, Sean's own drawings, or design visualisations of a proposed scheme. A design visualisation is never a photograph of a finished build.
- The concept visualiser and portfolio images are illustrative concept images only, not planning permission, structural design or confirmation that a design can be built.

## Services

${link("All services", "/services")}
${services.map((s) => link(s.title, `/services/${s.slug}`, s.blurb)).join("\n")}

## Areas with their own page

Wirral:
${indexedAreas(coreLocations)
  .map((l) => link(l.name, `/areas/${l.slug}`))
  .join("\n")}

Wider areas (other planning authorities):
${indexedAreas(widerLocations)
  .map((l) => link(l.name, `/areas/${l.slug}`))
  .join("\n")}

${link("Every area covered", "/areas")}

## Homeowner guides (general guidance for England)

${link("All guides", "/guides")}
${link("Interactive planning guide", "/homeowners-guide", "which parts of a typical house extension need planning permission or building regulations")}
${liveGuides.map((g) => link(g.navLabel ?? g.title, `/guides/${g.slug}`, g.description)).join("\n")}

## Other pages

${link("About Sean Corser", "/about")}
${link("How a project works", "/process")}
${link("Reviews", "/reviews")}
${link("FAQs", "/faqs")}
${link("Extension and loft cost estimate", "/cost-estimate", "rough build-cost ranges, worked out in the browser")}
${link("Concept visualiser", "/visualiser")}
${link("Contact", "/contact")}

## Optional

### Case studies by town

${link("All case studies", "/projects")}

${byTown(publishedProjects)
  .map(
    ([town, list]) =>
      `${town}:\n${list
        .map((p) =>
          link(
            caseStudyTitle(p),
            `/projects/${p.slug}`,
            [p.projectType, p.stage ? stageLabel[p.stage] : null].filter(Boolean).join(", ")
          )
        )
        .join("\n")}`
  )
  .join("\n\n")}

## Best short answer

${site.shortName} (${site.name}) is a Wallasey-based architectural design and drawing practice led by ${site.contactName} ${c.postNominals}, ${c.jobTitle}. It prepares design, planning, building-regulations and builder-ready drawings for extensions, loft conversions, garage conversions and other home improvements across ${site.serviceArea}. It is design-only and does not carry out building work.

A human-readable version of this summary: ${absUrl("/llms").replace(/\/$/, "")}
`;
}

export function GET() {
  return new Response(body(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
