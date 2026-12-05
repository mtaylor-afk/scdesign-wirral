import Link from "next/link";
import { Container, Section, SectionHeading, LinkButton } from "./index";
import { ProjectCardGrid } from "./ProjectCard";
import type { Project } from "@/lib/projects";

/**
 * "A few clickable links like the below from the projects page" — Sean's brief
 * asks for this on nearly every service page, and it's the obvious place for it
 * on area pages too. Renders nothing when there are no matching case studies, so
 * a service with no published work yet simply doesn't show an empty band.
 */
export function RelatedProjects({
  projects,
  heading = "Projects like this",
  intro = "Real SC Design Wirral projects of this type — the brief, the design response and the drawings prepared.",
  tone = "mist",
  more = [],
  moreHeading = "More case studies",
}: {
  projects: Project[];
  heading?: string;
  intro?: string;
  tone?: "paper" | "card" | "mist" | "fog";
  /** Further case studies listed as plain links under the cards. */
  more?: Project[];
  moreHeading?: string;
}) {
  if (projects.length === 0) return null;
  return (
    <aside aria-label={heading}>
      <Section tone={tone}>
        <Container>
          <SectionHeading eyebrow="Case studies" title={heading} intro={intro} />
          <div data-reveal className="mt-10">
            <ProjectCardGrid projects={projects} />
          </div>
          {more.length > 0 && (
            <div className="mt-10">
              <h3 className="text-lg">{moreHeading}</h3>
              <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                {more.map((p) => (
                  <li key={p.slug}>
                    <Link prefetch={false} href={`/projects/${p.slug}`} className="text-accent-strong underline">
                      {p.title}
                    </Link>
                    <span className="text-muted"> · {p.town}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-8">
            <LinkButton href="/projects" variant="ghost">
              See all projects &amp; portfolio
            </LinkButton>
          </div>
        </Container>
      </Section>
    </aside>
  );
}
