import { Fragment } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Container, Section, Card } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CTASection } from "@/components/ui/CTASection";
import { BeforeAfterSlider } from "@/components/ui/BeforeAfterSlider";
import { webpSrcSet } from "@/lib/picture";
import { WorkFigure, WorkGallery } from "@/components/ui/WorkGallery";
import { SIZES } from "@/components/ui/Picture";
import { StageBadge } from "@/components/ui/StageBadge";
import { RelatedProjects } from "@/components/ui/RelatedProjects";
import { JsonLd } from "@/components/JsonLd";
import {
  publishedProjects,
  getProject,
  relatedCaseStudies,
  caseStudyTitle,
  stageLabel,
  projectCategories,
  GENERIC_SERVICES,
  type Project,
} from "@/lib/projects";
import type { WorkImage } from "@/lib/media";
import {
  pageMeta,
  pageGraph,
  nodeId,
  articleJsonLd,
  projectShareCard,
  placeJsonLd,
  siteUrl,
} from "@/lib/seo";
import { councilForTown, COUNCILS } from "@/lib/serviceAreas";
import { getService } from "@/lib/services";
import { guides } from "@/lib/guides";
import { locations } from "@/lib/locations";
import { slugHash } from "@/lib/projects";

/**
 * The area page for a case study — only when the project's own town names
 * that area (e.g. "Liscard, Wallasey" → Wallasey). Never a nearby town.
 */
function areaFor(p: Project) {
  for (const slug of p.relatedAreas ?? []) {
    const loc = locations.find((l) => l.slug === slug);
    const names = [loc?.name, ...(loc?.alsoCovers ?? [])].filter(Boolean) as string[];
    if (loc && names.some((n) => p.town.toLowerCase().includes(n.toLowerCase()))) return loc;
  }
  return undefined;
}

/** Where the work is, for the Article markup: the town only, never a street. */
function projectLocation(p: Project) {
  const town = p.town.trim();
  if (/^(north west|merseyside)$/i.test(town)) return undefined;
  if (/^wirral$/i.test(town)) return { "@type": "AdministrativeArea", name: COUNCILS.wirral };
  const area = areaFor(p) ?? locations.find((l) => (p.relatedAreas ?? []).includes(l.slug));
  const council =
    councilForTown(town.replace(/,.*$/, "")) ?? (area ? councilForTown(area.name) : undefined);
  return placeJsonLd(town, council);
}

/** The cover as an ImageObject whose caption says what kind of image it is. */
function coverImageObject(img: WorkImage) {
  const caption =
    img.kind === "photo"
      ? `Photograph: ${img.alt}.`
      : img.kind === "drawing"
        ? `Drawing by SC Design Wirral: ${img.alt}.`
        : `Design visualisation, not a photograph of a completed build: ${img.alt}.`;
  return {
    "@type": "ImageObject",
    url: `${siteUrl}${img.src}`,
    width: img.width,
    height: img.height,
    caption,
  };
}

// Varied, plain wording so the same sentence is not repeated on every page.
const areaLines: ((name: string) => [string, string, string])[] = [
  (n) => ["", `More about designing in ${n}`, ""],
  (n) => ["Planning something in ", n, "? See our local page."],
  (n) => ["Read about our work and local planning in ", n, "."],
  (n) => ["See more of our work around ", n, "."],
];

// Only the known (real) projects are built; no on-demand fallback.
export const dynamicParams = false;

export function generateStaticParams() {
  return publishedProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project)
    return pageMeta({
      title: "Project",
      description: "",
      path: `/projects/${slug}`,
      noindex: true,
    });
  return pageMeta({
    // B1: location-first seoTitle, or "Town: title" for CMS case studies.
    title: caseStudyTitle(project),
    description: project.metaDescription ?? project.summary ?? project.brief,
    path: `/projects/${slug}`,
    // B5: the project's own share card (label baked in for non-photos).
    image: projectShareCard(project),
    ogType: "article",
  });
}

function Detail({ heading, body }: { heading: string; body?: string }) {
  if (!body) return null;
  return (
    <div>
      <h2 className="text-xl">{heading}</h2>
      <p className="mt-2 text-pretty text-muted">{body}</p>
    </div>
  );
}

/** Honest image note generated from the kinds of image actually shown. */
function imageNote(p: Project): string {
  const imgs: WorkImage[] = [
    ...(p.cover ? [p.cover] : []),
    ...(p.gallery ?? []),
    ...(p.beforeAfter ? [p.beforeAfter.before, p.beforeAfter.drawing, p.beforeAfter.after] : []),
  ].filter((i): i is WorkImage => Boolean(i));
  const kinds = new Set(imgs.map((i) => i.kind));
  const parts: string[] = [];
  // Only a completed project's photos show the finished build; on a concept,
  // in-planning or under-construction page they show the property itself.
  if (kinds.has("photo"))
    parts.push(
      p.stage === "completed"
        ? "Photos show the real project — designed by SC Design Wirral and built by the homeowner's own builder."
        : "Photos are of the real property."
    );
  if (kinds.has("drawing")) parts.push("Drawings are SC Design Wirral's own.");
  if (kinds.has("render"))
    parts.push(
      "Images labelled “Design visualisation” show the proposed design, not a photograph of a finished build."
    );
  return parts.join(" ");
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  const ba = project.beforeAfter;
  const showSlider = Boolean(ba?.aligned && ba.before);
  const note = imageNote(project);
  const services = (project.relatedServices ?? [])
    .map((s) => getService(s))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .slice(0, 3);
  const area = areaFor(project);
  // TECH-14 / CONT-15: the town in the H1 where it is a real place (not a
  // region such as "North West"), unless the title already names it.
  const town = project.town.trim();
  const realTown = !/^(north west|wirral|merseyside)$/i.test(town);
  const heading =
    realTown && !project.title.toLowerCase().includes(town.replace(/,.*$/, "").toLowerCase())
      ? `${project.title} in ${town}`
      : project.title;
  // Who / where / what in one extractable list, with SC's role stated on every
  // case study whatever its stage (AI-08: progress photos must never read as
  // SC Design building the work).
  const facts: [string, string][] = [
    ["Location", town],
    ["Property", project.propertyType],
    ["Project", project.projectType],
    ...(project.stage ? [["Stage", stageLabel[project.stage]] as [string, string]] : []),
    [
      "Our role",
      "Design and drawings. SC Design Wirral is design-only: any building work is carried out by the client's own builder.",
    ],
  ];
  // "Read the guide" (CONT-09): guides linked from this project's services,
  // the specific services first and the two generic drawing services last.
  // Home projects only: the guides are written for homeowners, so they would
  // misdescribe a commercial, community or survey job.
  const homeProject = projectCategories(project).some((c) => c !== "other");
  const guideLinks = (
    homeProject
      ? [
          ...new Set(
            [...(project.relatedServices ?? [])]
              .sort((a, b) => Number(GENERIC_SERVICES.has(a)) - Number(GENERIC_SERVICES.has(b)))
              .flatMap((s) => getService(s)?.relatedGuides ?? [])
              .filter((h) => h.startsWith("/guides/"))
          ),
        ]
      : []
  )
    .map((h) => guides.find((g) => `/guides/${g.slug}` === h && !g.draft))
    .filter((g): g is NonNullable<typeof g> => Boolean(g))
    .slice(0, 3);
  const areaLine = area ? areaLines[slugHash(project.slug) % areaLines.length](area.name) : null;

  return (
    <>
      <JsonLd
        data={pageGraph({
          path: `/projects/${slug}`,
          title: caseStudyTitle(project),
          description: project.metaDescription ?? project.summary ?? project.brief,
          crumbs: [
            { name: "Home", path: "/" },
            { name: "Projects & Portfolio", path: "/projects" },
            { name: project.title, path: `/projects/${slug}` },
          ],
          mainEntity: nodeId(`/projects/${slug}`, "article"),
          nodes: [
            articleJsonLd({
              title: caseStudyTitle(project),
              description: project.metaDescription ?? project.summary ?? project.brief,
              path: `/projects/${slug}`,
              reviewed: project.reviewed,
              images: project.cover ? [coverImageObject(project.cover)] : [],
              image: projectShareCard(project).path,
              about: (project.relatedServices ?? []).map((s) =>
                nodeId(`/services/${s}`, "service")
              ),
              contentLocation: projectLocation(project),
            }),
          ],
        })}
      />

      {/* AI-09: the case study / guide itself, apart from the asides below. */}
      <article>
        <Section tone="card" className="pt-16">
          <Container className="max-w-3xl">
            <Breadcrumbs
              items={[
                { name: "Home", path: "/" },
                { name: "Projects & Portfolio", path: "/projects" },
                { name: project.title, path: `/projects/${slug}` },
              ]}
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-strong">
                {project.town} · {project.propertyType} · {project.projectType}
              </p>
              <StageBadge stage={project.stage} />
            </div>
            <h1 className="mt-3 text-balance text-4xl sm:text-5xl">{heading}</h1>
            <p className="mt-5 text-pretty text-lg text-muted">{project.brief}</p>
          </Container>
        </Section>

        {showSlider && ba?.before ? (
          <Section>
            <Container className="max-w-3xl">
              <BeforeAfterSlider
                before={ba.before.src}
                after={ba.after.src}
                beforeSrcSet={webpSrcSet(ba.before.src)}
                afterSrcSet={webpSrcSet(ba.after.src)}
                beforeAlt={ba.before.alt}
                afterAlt={ba.after.alt}
                caption={`Before → ${ba.after.kind === "render" ? "design visualisation" : "after"}. Drag to compare.`}
                priority
              />
            </Container>
          </Section>
        ) : project.cover ? (
          <Section>
            <Container className="max-w-3xl">
              <WorkFigure
                image={project.cover}
                aspect="3 / 2"
                zoom={project.cover.kind === "drawing"}
                sizes={SIZES.column}
                priority
              />
            </Container>
          </Section>
        ) : null}

        {project.gallery && project.gallery.length > 0 && (
          <Section tone="mist">
            <Container>
              <h2 className="text-2xl">Project images</h2>
              <WorkGallery images={project.gallery} className="mt-6" />
            </Container>
          </Section>
        )}

        <Section tone="card">
          <Container className="max-w-3xl space-y-8">
            <div>
              <h2 className="text-xl">Project facts</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                {facts.map(([k, v]) => (
                  <Fragment key={k}>
                    <dt className="font-medium text-ink">{k}</dt>
                    <dd className="text-pretty text-muted">{v}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
            <Detail heading="The challenge" body={project.challenge} />
            <Detail heading="Our design response" body={project.designResponse} />
            <Detail heading="Planning route" body={project.planningRoute} />
            <Detail heading="Building regulations" body={project.buildingRegsRoute} />
            <div>
              <h2 className="text-xl">Drawings prepared</h2>
              <ul className="mt-3 space-y-2">
                {/* Packs are combined (planning + building regs), so de-duplicate. */}
                {[...new Set(project.drawings)].map((d) => (
                  <li key={d} className="flex gap-3 text-ink-soft">
                    <span className="mt-1 text-accent-strong" aria-hidden>
                      ◆
                    </span>
                    {d}
                  </li>
                ))}
              </ul>
            </div>
            <Detail heading="Outcome" body={project.outcome} />

            {project.testimonial && (
              <Card>
                <blockquote className="text-pretty text-lg text-ink">
                  “{project.testimonial.quote}”
                </blockquote>
                <p className="mt-3 text-sm text-muted">— {project.testimonial.attribution}</p>
              </Card>
            )}

            {project.press && project.press.length > 0 && (
              <div>
                <h2 className="text-xl">In the press</h2>
                <ul className="mt-3 space-y-2">
                  {project.press.map((a) => (
                    <li key={a.url} className="text-pretty text-ink-soft">
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-accent-strong underline"
                      >
                        {a.title}
                      </a>{" "}
                      <span className="text-muted">— {a.publisher}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {note && <p className="text-xs text-muted">{note}</p>}
            {services.length > 0 && (
              <div>
                <h2 className="text-xl">Related services</h2>
                <ul className="mt-3 flex flex-wrap gap-2.5">
                  {services.map((s) => (
                    <li key={s.slug}>
                      <Link prefetch={false}
                        href={`/services/${s.slug}`}
                        className="inline-flex rounded-full border border-line bg-paper-card px-4 py-2 text-sm text-ink-soft hover:border-accent hover:text-accent-strong"
                      >
                        {s.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {guideLinks.length > 0 && (
              <div>
                <h2 className="text-xl">Guides for this kind of project</h2>
                <ul className="mt-3 flex flex-wrap gap-2.5">
                  {guideLinks.map((g) => (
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
            )}
            {area && areaLine && (
              <p className="text-pretty text-muted">
                {areaLine[0]}
                <Link prefetch={false}
                  href={`/areas/${area.slug}`}
                  className="font-medium text-accent-strong underline"
                >
                  {areaLine[1]}
                </Link>
                {areaLine[2]}
              </p>
            )}
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link prefetch={false} href="/projects" className="font-medium text-accent-strong underline">
                All projects &amp; portfolio
              </Link>
              <Link prefetch={false} href="/portfolio" className="font-medium text-accent-strong underline">
                Design visualisations
              </Link>
            </p>
          </Container>
        </Section>
      </article>

      <RelatedProjects
        projects={relatedCaseStudies(project)}
        heading="More projects like this"
        intro="Other SC Design Wirral case studies of a similar type."
      />

      <CTASection heading="Planning something similar?" />
    </>
  );
}
