import { Container, Section, LinkButton } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CTASection } from "@/components/ui/CTASection";
import { JsonLd } from "@/components/JsonLd";
import { ProjectCard } from "@/components/ui/ProjectCard";
import { ProjectFilter } from "@/components/ui/ProjectFilter";
import {
  publishedProjects as projects,
  projectCategories,
  projectCategoryLabels,
  caseStudyTitle,
  type ProjectCategory,
} from "@/lib/projects";
import { pageMeta, pageGraph, itemListJsonLd, nodeId } from "@/lib/seo";

const META = {
  title: "Projects & Portfolio — Architectural Design Wirral",
  description:
    "Architectural design case studies across Wirral and Merseyside: extensions, loft and garage conversions and garden rooms, with the brief, design and drawings.",
  path: "/projects",
};
export const metadata = pageMeta(META);

export default function ProjectsPage() {
  const cats = new Map(projects.map((p) => [p.slug, projectCategories(p)]));
  const options = [
    { key: "all", label: "All", count: projects.length },
    ...(Object.keys(projectCategoryLabels) as ProjectCategory[]).map((key) => ({
      key,
      label: projectCategoryLabels[key],
      count: projects.filter((p) => cats.get(p.slug)?.includes(key)).length,
    })),
  ].filter((o) => o.count > 0);

  return (
    <>
      <JsonLd
        data={pageGraph({
          ...META,
          type: "CollectionPage",
          crumbs: [{ name: "Home", path: "/" }, { name: "Projects & Portfolio", path: "/projects" }],
          mainEntity: nodeId("/projects", "list"),
          nodes: [
            itemListJsonLd(
              "/projects",
              "Case studies",
              projects.map((p) => ({ name: caseStudyTitle(p), path: `/projects/${p.slug}` }))
            ),
          ],
        })}
      />
      <Section tone="card" className="pt-16">
        <Container className="max-w-3xl">
          <Breadcrumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Projects & Portfolio", path: "/projects" },
            ]}
          />
          <h1 className="text-balance text-4xl sm:text-5xl">Projects and Portfolio</h1>
          <p className="mt-5 text-pretty text-lg text-muted">
            Explore our portfolio of architectural design projects across Wirral and Merseyside.
            From house extensions, loft conversions and garage conversions to changes of use, a
            listed-building survey and new community and commercial buildings. Each case study demonstrates our approach to considered design,
            detailed architectural drawings and creating practical, well-designed spaces tailored to
            our clients&apos; homes.
          </p>
          <p className="mt-4 text-sm text-muted">
            Every image is labelled: real photographs, Sean&apos;s drawings, or design visualisations
            of the proposed scheme.
          </p>
          <div className="mt-6">
            <LinkButton href="/portfolio" variant="ghost">
              See design visualisations
            </LinkButton>
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <ProjectFilter options={options}>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p) => (
                <div key={p.slug} data-cats={(cats.get(p.slug) ?? []).join(" ")}>
                  <ProjectCard project={p} headingLevel="h2" />
                </div>
              ))}
            </div>
          </ProjectFilter>
        </Container>
      </Section>

      <CTASection heading="Have a project in mind?" />
    </>
  );
}
