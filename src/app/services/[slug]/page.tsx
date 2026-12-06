import { notFound } from "next/navigation";
import Link from "next/link";
import { Container, Section, SectionHeading, Card, LinkButton } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CTASection } from "@/components/ui/CTASection";
import { GoogleRatingLine } from "@/components/ui/Testimonials";
import { FAQList } from "@/components/ui/FAQItem";
import { WorkGallery } from "@/components/ui/WorkGallery";
import { RelatedProjects } from "@/components/ui/RelatedProjects";
import { getServiceMedia } from "@/lib/media";
import { projectsForService } from "@/lib/projects";
import { JsonLd } from "@/components/JsonLd";
import { services, getService } from "@/lib/services";
import { guides } from "@/lib/guides";
import { locations } from "@/lib/locations";
import { cta } from "@/lib/site";
import { pageMeta, pageGraph, nodeId, serviceJsonLd, faqJsonLd } from "@/lib/seo";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service)
    return pageMeta({
      title: "Service",
      description: "",
      path: `/services/${slug}`,
      noindex: true,
    });
  return pageMeta({
    title: service.metaTitle ?? service.title,
    description: service.metaDescription ?? service.blurb,
    path: `/services/${slug}`,
  });
}

function relatedServiceCards(slugs: string[] = []) {
  return slugs.map((s) => getService(s)).filter((s): s is NonNullable<typeof s> => Boolean(s));
}

// Priority Wirral areas linked from every service page (service → area linking).
const priorityAreaSlugs = [
  "wallasey", "birkenhead", "bebington", "oxton", "port-sunlight",
  "heswall", "west-kirby", "new-brighton", "hoylake", "moreton",
];
const priorityAreas = priorityAreaSlugs
  .map((s) => locations.find((l) => l.slug === s))
  .filter((l): l is NonNullable<typeof l> => Boolean(l));

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((it) => (
        <li key={it} className="flex gap-3 text-pretty text-ink-soft">
          <span className="mt-1 shrink-0 text-accent-strong" aria-hidden>
            ◆
          </span>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

function Prose({ heading, paras }: { heading: string; paras?: string[] }) {
  if (!paras || paras.length === 0) return null;
  return (
    <div>
      <h2 className="text-2xl">{heading}</h2>
      {paras.map((p, i) => (
        <p key={i} className="mt-3 text-pretty text-muted">
          {p}
        </p>
      ))}
    </div>
  );
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();

  const related = relatedServiceCards(service.relatedServices);
  const relatedGuidePaths = service.relatedGuides ?? [];
  const heading = service.h1 ?? service.title;
  const media = getServiceMedia(slug);

  return (
    <>
      <JsonLd
        data={pageGraph({
          path: `/services/${slug}`,
          title: service.title,
          description: service.blurb,
          crumbs: [
            { name: "Home", path: "/" },
            { name: "Services", path: "/services" },
            { name: service.title, path: `/services/${slug}` },
          ],
          mainEntity: nodeId(`/services/${slug}`, "service"),
          nodes: [
            serviceJsonLd(service.title, service.blurb, `/services/${slug}`, service.serviceType),
            faqJsonLd(service.faqs, `/services/${slug}`),
          ],
        })}
      />

      <Section tone="card" className="pt-16">
        <Container className="max-w-3xl">
          <Breadcrumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Services", path: "/services" },
              { name: service.title, path: `/services/${slug}` },
            ]}
          />
          <h1 className="text-balance text-4xl sm:text-5xl">{heading}</h1>
          <p className="mt-5 text-pretty text-lg text-muted">{service.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton href={cta.primary.href}>{cta.primary.label}</LinkButton>
            <LinkButton href={cta.visualiser.href} variant="ghost">
              {cta.visualiser.label}
            </LinkButton>
          </div>
          <GoogleRatingLine className="mt-5" />
        </Container>
      </Section>

      {/* Who this is for / what's included / what may be separate */}
      {(service.whoFor || service.included || service.notIncluded) && (
        <Section>
          <Container className="max-w-3xl space-y-10">
            {service.whoFor && (
              <div>
                <h2 className="text-2xl">Who this is for</h2>
                <BulletList items={service.whoFor} />
              </div>
            )}
            <div className="grid gap-6 sm:grid-cols-2">
              {service.included && (
                <Card>
                  <h2 className="text-xl">What&apos;s included</h2>
                  <BulletList items={service.included} />
                </Card>
              )}
              {service.notIncluded && (
                <Card>
                  <h2 className="text-xl">What may be separate</h2>
                  <BulletList items={service.notIncluded} />
                </Card>
              )}
            </div>
          </Container>
        </Section>
      )}

      {/* Points grid (always present) */}
      <Section tone={service.whoFor ? "card" : "paper"}>
        <Container>
          <SectionHeading eyebrow="What we do" title={`How we help — ${service.short}`} />
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {service.points.map((p) => (
              <Card key={p.title}>
                <h3 className="text-xl">{p.title}</h3>
                <p className="mt-2 text-pretty text-muted">{p.body}</p>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      {/* Examples of this work — Sean's photos, drawings and labelled visualisations */}
      {media.gallery && media.gallery.length > 0 && (
        <Section tone="mist">
          <Container>
            <SectionHeading
              eyebrow="Examples"
              title="Examples of this work"
              intro="Photos, drawings and design visualisations by SC Design — each one labelled, so you always know what you're looking at."
            />
            <WorkGallery images={media.gallery} className="mt-8" />
            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link prefetch={false} href="/projects" className="font-medium text-accent-strong underline">
                Read the case studies
              </Link>
              <Link prefetch={false} href="/portfolio" className="font-medium text-accent-strong underline">
                Design visualisations
              </Link>
            </p>
          </Container>
        </Section>
      )}

      {/* Case studies of this service — Sean's "clickable links from the
          projects page". Renders nothing until a project is tagged with this
          service slug in projects.ts. */}
      <RelatedProjects
        projects={projectsForService(service.slug)}
        heading={`${service.short} projects we've designed`}
        tone={media.gallery && media.gallery.length > 0 ? "paper" : "mist"}
      />

      {/* Planning / building regs / local / send-first / extra prose */}
      {(service.planningRoute ||
        service.buildingRegsRoute ||
        service.localConsiderations ||
        service.sendFirst ||
        service.sections) && (
        <Section>
          <Container className="max-w-3xl space-y-10">
            <Prose heading="Planning permission route" paras={service.planningRoute} />
            <Prose heading="Building regulations route" paras={service.buildingRegsRoute} />
            {service.sections?.map((s) => <Prose key={s.heading} heading={s.heading} paras={s.body} />)}
            <Prose
              heading={`Local considerations across ${"Wirral"}`}
              paras={service.localConsiderations}
            />
            {service.sendFirst && (
              <div>
                <h2 className="text-2xl">What to send Sean</h2>
                <p className="mt-3 text-pretty text-muted">
                  You do not need a full brief or drawings to get started. Send your name and one way
                  to contact you — the rest is optional, and you can share more whenever it suits you.
                </p>
                <h3 className="mt-6 text-lg font-semibold text-ink">Minimum to get started</h3>
                <BulletList
                  items={[
                    "Your name",
                    "A phone number or email address",
                    "A sentence about what you're thinking of doing",
                  ]}
                />
                <h3 className="mt-6 text-lg font-semibold text-ink">
                  Helpful extras if you have them
                </h3>
                <BulletList items={service.sendFirst} />
                <p className="mt-4 text-sm text-muted">
                  Not sure yet? That&apos;s fine — send what you have and Sean will guide you on the
                  rest. Photos can follow by WhatsApp or email whenever you&apos;re ready.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <LinkButton
                    href={`/contact?source_type=service&source_page=${encodeURIComponent(
                      `/services/${slug}`
                    )}`}
                    track="service-cta"
                  >
                    {cta.primary.label}
                  </LinkButton>
                  <LinkButton href={cta.whatsapp.href} variant="ghost" external track="whatsapp-click">
                    {cta.whatsapp.label}
                  </LinkButton>
                </div>
              </div>
            )}
          </Container>
        </Section>
      )}

      <Section tone="card">
        <Container className="max-w-3xl">
          <SectionHeading eyebrow="Questions" title={`${service.short} — common questions`} />
          <div className="mt-8">
            <FAQList faqs={service.faqs} />
          </div>
        </Container>
      </Section>

      {/* Related services + guides */}
      {(related.length > 0 || relatedGuidePaths.length > 0) && (
        <Section>
          <Container className="max-w-3xl">
            {related.length > 0 && (
              <>
                <h2 className="text-xl">Related services</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {related.map((r) => (
                    <Card key={r.slug} hover>
                      <h3 className="text-lg">
                        <Link prefetch={false}
                          href={`/services/${r.slug}`}
                          className="hover:text-accent-strong"
                        >
                          {r.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm text-muted">{r.blurb}</p>
                    </Card>
                  ))}
                </div>
              </>
            )}
            {relatedGuidePaths.length > 0 && (
              <>
                <h2 className="mt-10 text-xl">Helpful guides</h2>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {relatedGuidePaths.map((href) => {
                    const g = guides.find((gg) => `/guides/${gg.slug}` === href);
                    const label = g
                      ? (g.navLabel ?? g.title)
                      : href === "/cost-estimate"
                        ? "Extension & loft cost estimate"
                        : href.replace(/^\//, "").replace(/-/g, " ").replace(/\//g, " · ");
                    return (
                      <li key={href}>
                        <Link prefetch={false}
                          href={href}
                          className="inline-flex rounded-full border border-line bg-paper-card px-4 py-2 text-sm text-ink-soft hover:border-accent hover:text-accent-strong"
                        >
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Container>
        </Section>
      )}

      <Section tone="card">
        <Container className="max-w-3xl">
          <h2 className="text-xl">Areas we cover</h2>
          <p className="mt-2 text-sm text-muted">
            {service.short} for homeowners across Wirral, including:
          </p>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {priorityAreas.map((a) => (
              <li key={a.slug}>
                <Link prefetch={false}
                  href={`/areas/${a.slug}`}
                  className="inline-flex rounded-full border border-line bg-paper-card px-4 py-2 text-sm text-ink-soft hover:border-accent hover:text-accent-strong"
                >
                  {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <CTASection track="service-cta" />
    </>
  );
}
