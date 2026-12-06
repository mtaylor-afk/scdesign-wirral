import { notFound } from "next/navigation";
import Link from "next/link";
import { Container, Section, SectionHeading, Card, LinkButton, Badge } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CTASection } from "@/components/ui/CTASection";
import { FAQList } from "@/components/ui/FAQItem";
import { JsonLd } from "@/components/JsonLd";
import { locations, getLocation } from "@/lib/locations";
import { services, getService } from "@/lib/services";
import { guides } from "@/lib/guides";
import { ReviewCta } from "@/components/ui/ReviewCta";
import { RelatedProjects } from "@/components/ui/RelatedProjects";
import { projectsForArea, publishedProjects, spreadByTown, type Project } from "@/lib/projects";
import { councilForTown, COUNCILS } from "@/lib/serviceAreas";
import { Picture, SIZES } from "@/components/ui/Picture";
import { cta, site } from "@/lib/site";
import { pageMeta, pageGraph, nodeId, serviceJsonLd, faqJsonLd, siteUrl } from "@/lib/seo";

export function generateStaticParams() {
  return locations.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loc = getLocation(slug);
  if (!loc)
    return pageMeta({ title: "Area", description: "", path: `/areas/${slug}`, noindex: true });
  return pageMeta({
    title: loc.metaTitle ?? `Architectural Design in ${loc.name}`,
    description:
      loc.metaDescription ??
      `Architectural design, house extensions, loft conversions and planning drawings for ${loc.name} homeowners. ${site.yearsExperience}+ years' experience, based on Wirral.`,
    path: `/areas/${slug}`,
    noindex: loc.noindex,
  });
}

function Prose({ heading, paras }: { heading: string; paras?: string[] }) {
  if (!paras || paras.length === 0) return null;
  return (
    <div>
      <h2 className="text-xl">{heading}</h2>
      {paras.map((p, i) => (
        <p key={i} className="mt-3 text-pretty text-muted">
          {p}
        </p>
      ))}
    </div>
  );
}

export default async function AreaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loc = getLocation(slug);
  if (!loc) notFound();

  // A completed local project featured in the hero (Wallasey only, Dec 2026).
  // Ignored unless the case study is published (drafts get no page), so the
  // hero falls back to the standard town photo + buttons rather than linking
  // to a missing page.
  const featuredSlug = loc.featured?.project;
  const featured =
    featuredSlug && publishedProjects.some((p) => p.slug === featuredSlug)
      ? loc.featured
      : undefined;
  const contactHref = `/contact?source_type=area&area=${slug}`;

  // Relevant services: explicit list if set, else all. Planning and
  // building-regulations drawings apply everywhere, so they are always listed
  // (CL-12, Dec 2026: several area pages promised them but never linked them).
  const relevantSlugs = loc.relevantServices
    ? [
        ...loc.relevantServices,
        ...["planning-drawings-wirral", "building-regulations-drawings-wirral"].filter(
          (s) => !loc.relevantServices!.includes(s)
        ),
      ]
    : undefined;
  const relevant = (relevantSlugs?.map(getService).filter(Boolean) as typeof services) ?? services;

  // Genuine case studies in this area (from Project.relatedAreas). When there
  // are none, fall back to the nearest areas in loc.nearby order (G1, Dec 2026
  // review) — labelled honestly as "nearest", and each card shows its own town.
  // Every local case study (CL-04): six cards, one per neighbourhood first, and
  // the rest as links. The featured project is already in the hero.
  const exactProjects = projectsForArea(slug, Number.POSITIVE_INFINITY).filter(
    (p) => p.slug !== featured?.project
  );
  let localProjects: Project[] = spreadByTown(exactProjects, 6);
  const moreLocalProjects = exactProjects.filter((p) => !localProjects.includes(p));
  if (exactProjects.length === 0) {
    // Round-robin across the nearby areas (one project from each in turn) so a
    // single busy neighbour does not fill every slot.
    const seen = new Set<string>();
    const near: Project[] = [];
    const pools = (loc.nearby ?? []).map((n) => projectsForArea(n));
    for (let round = 0; near.length < 3 && pools.some((p) => p.length > round); round++) {
      for (const pool of pools) {
        const p = pool[round];
        if (p && !seen.has(p.slug) && near.length < 3) {
          seen.add(p.slug);
          near.push(p);
        }
      }
    }
    localProjects = near;
  }
  const projectsAreLocal = exactProjects.length > 0;

  // Nearby: explicit list if set, else first few other areas.
  const nearby =
    (loc.nearby
      ?.map((s) => locations.find((l) => l.slug === s))
      .filter(Boolean) as typeof locations) ?? locations.filter((l) => l.slug !== slug).slice(0, 6);

  // Guides chosen by council (CL-12): the general guides everywhere, and the
  // Wirral Council guides only on pages for towns Wirral Council covers.
  const isWirralCouncil = councilForTown(loc.name) === COUNCILS.wirral;
  const guideSlugs = [
    "do-i-need-planning-permission-for-an-extension",
    "do-i-need-building-regulations-approval",
    "what-drawings-do-builders-need",
    ...(isWirralCouncil
      ? [
          "conservation-area-extensions-wirral",
          "check-wirral-conservation-area-map",
          "wirral-pre-application-advice-home-extension",
          "wirral-householder-planning-application-drawings-checklist",
          "full-plans-vs-building-notice-wirral",
        ]
      : []),
  ];
  const helpfulGuides = guideSlugs
    .map((s) => guides.find((g) => g.slug === s))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <>
      <JsonLd
        data={pageGraph({
          path: `/areas/${slug}`,
          title: `Architectural design in ${loc.name}`,
          description: loc.intro,
          crumbs: [
            { name: "Home", path: "/" },
            { name: "Areas", path: "/areas" },
            { name: loc.name, path: `/areas/${slug}` },
          ],
          mainEntity: nodeId(`/areas/${slug}`, "service"),
          // The image the hero actually shows: the featured project's photo, else the town photo.
          ...(featured
            ? { image: `${siteUrl}${featured.image.src}` }
            : loc.image
              ? { image: `${siteUrl}${loc.image.src}` }
              : {}),
          nodes: [
            serviceJsonLd(
              `Architectural design in ${loc.name}`,
              loc.intro,
              `/areas/${slug}`,
              "Architectural design",
              loc.name
            ),
            faqJsonLd(loc.faqs, `/areas/${slug}`),
          ],
        })}
      />

      <Section tone="card" className="pt-16">
        <Container className="max-w-3xl">
          <Breadcrumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Areas", path: "/areas" },
              { name: loc.name, path: `/areas/${slug}` },
            ]}
          />
          <Badge>Architectural design · {loc.name}</Badge>
          <h1 className="mt-4 text-balance text-4xl sm:text-5xl">
            Architectural design in {loc.name}
          </h1>
          <p className="mt-5 text-pretty text-lg text-muted">{loc.intro}</p>
          {featured ? (
            <>
              {/* Two clear next steps: talk to Sean, or see the finished local
                  project. Full-width and allowed to wrap on narrow phones. */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <LinkButton
                  href={contactHref}
                  track="area-cta"
                  className="w-full !h-auto min-h-11 py-2.5 text-center sm:w-auto"
                >
                  {featured.ctaLabel ?? cta.primary.label}
                </LinkButton>
                <LinkButton
                  href={`/projects/${featured.project}`}
                  variant="ghost"
                  className="w-full !h-auto min-h-11 py-2.5 text-center sm:w-auto"
                >
                  {featured.linkLabel}
                </LinkButton>
              </div>
              <p className="mt-4 text-sm text-muted">
                Want to picture an idea first?{" "}
                <Link prefetch={false}
                  href={cta.visualiser.href}
                  className="whitespace-nowrap font-medium text-accent-strong underline"
                >
                  {cta.visualiser.label}
                </Link>
              </p>
              <figure className="mt-10">
                {/* A real completed-build photo (featuredPhoto() enforces it).
                    Likely the largest thing on screen, so fetch it first. */}
                <Picture
                  src={featured.image.src}
                  sizes={SIZES.column}
                  alt={featured.image.alt}
                  width={featured.image.width}
                  height={featured.image.height}
                  decoding="async"
                  fetchPriority="high"
                  className="aspect-[16/9] w-full rounded-[var(--radius)] object-cover"
                  style={
                    featured.image.objectPosition
                      ? { objectPosition: featured.image.objectPosition }
                      : undefined
                  }
                />
                <figcaption className="mt-2 text-center text-sm text-muted">
                  {featured.image.caption}
                </figcaption>
              </figure>
            </>
          ) : (
            <div className="mt-7 flex flex-wrap gap-3">
              <LinkButton href={contactHref} track="area-cta">
                {cta.primary.label}
              </LinkButton>
              <LinkButton href={cta.visualiser.href} variant="ghost">
                {cta.visualiser.label}
              </LinkButton>
            </div>
          )}
          {!featured && loc.image && (
            <figure className="mt-10">
              {/* Sean's own photo of the town (C2), captioned with the town name. */}
              <Picture
                src={loc.image.src}
                sizes={SIZES.column}
                alt={loc.image.alt}
                width={loc.image.width}
                height={loc.image.height}
                decoding="async"
                className="aspect-[16/9] w-full rounded-[var(--radius)] object-cover"
              />
              <figcaption className="mt-2 text-center text-sm text-muted">
                {loc.image.caption}
              </figcaption>
            </figure>
          )}
        </Container>
      </Section>

      <Section>
        <Container className="max-w-3xl space-y-10">
          <p className="text-pretty text-lg text-muted">{loc.local}</p>
          <Prose heading={`Homes in ${loc.name}`} paras={loc.propertyContext} />
          <Prose heading="Local planning context" paras={loc.localPlanning} />
          {loc.sections?.map((s) => (
            <Prose key={s.heading} heading={s.heading} paras={s.body} />
          ))}
          <div>
            <h2 className="text-xl">How we help in {loc.name}</h2>
            <ul className="mt-4 space-y-2">
              {loc.emphasis.map((e) => (
                <li key={e} className="flex gap-3 text-ink">
                  <span className="text-accent-strong" aria-hidden>
                    ◆
                  </span>
                  {e}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      <Section tone="card">
        <Container>
          <SectionHeading eyebrow="Services" title={`Our services for ${loc.name} homes`} />
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {relevant.map((s) => (
              <Card key={s.slug} hover>
                <h3 className="text-lg">
                  <Link prefetch={false} href={`/services/${s.slug}`} className="hover:text-accent-strong">
                    {s.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-muted">{s.blurb}</p>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section>
        <Container className="max-w-3xl">
          <SectionHeading eyebrow="Questions" title={`${loc.name} — common questions`} />
          <div className="mt-8">
            <FAQList faqs={loc.faqs} />
          </div>
        </Container>
      </Section>

      <Section tone="card">
        <Container>
          <h2 className="text-xl">Nearby areas we cover</h2>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {nearby.map((o) => (
              <li key={o.slug}>
                <Link prefetch={false}
                  href={`/areas/${o.slug}`}
                  className="inline-flex rounded-full border border-line bg-paper-card px-4 py-2 text-sm text-ink-soft hover:border-accent hover:text-accent-strong"
                >
                  {o.name}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section>
        <Container className="max-w-3xl space-y-8">
          <div>
            <h2 className="text-xl">Helpful guides</h2>
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {helpfulGuides.map((g) => (
                <li key={g.slug}>
                  <Link prefetch={false}
                    href={`/guides/${g.slug}`}
                    className="inline-flex rounded-full border border-line bg-paper-card px-4 py-2 text-sm text-ink-soft hover:border-accent hover:text-accent-strong"
                  >
                    {g.navLabel ?? g.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <ReviewCta />
        </Container>
      </Section>

      {/* Real local work. Sean's brief asks for a link to a genuine nearby
          project at the foot of each area page; `relatedAreas` on the case
          studies makes that possible for the first time. */}
      <RelatedProjects
        projects={localProjects}
        more={projectsAreLocal ? moreLocalProjects : []}
        moreHeading={`More case studies in ${loc.name}`}
        heading={
          projectsAreLocal
            ? `Projects in and around ${loc.name}`
            : `Our nearest projects to ${loc.name}`
        }
        intro={
          projectsAreLocal
            ? `Real SC Design Wirral case studies near ${loc.name} — the brief, the design response and the drawings prepared.`
            : `We don't have a published case study in ${loc.name} yet. These are the nearest real SC Design Wirral projects — each card shows its town.`
        }
        tone="mist"
      />

      <CTASection
        heading={`Designing a project in ${loc.name}?`}
        sub={`Send Sean your name and one way to contact you for an honest first view — with no obligation. A ${loc.name} postcode helps him confirm the local planning context, but you can get in touch without having everything ready.`}
        track="area-cta"
        ctaHref={`/contact?source_type=area&area=${slug}`}
      />
    </>
  );
}
