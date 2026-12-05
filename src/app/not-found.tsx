import type { Metadata } from "next";
import { Container, Section, LinkButton } from "@/components/ui";
import { NotFoundBeacon } from "@/components/NotFoundBeacon";

// A real title and a single robots directive (the layout's "index, follow"
// would otherwise sit beside Next's own noindex on the 404 page).
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <Section>
      <NotFoundBeacon />
      <Container className="py-16 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent-strong">404</p>
        <h1 className="mt-3 text-4xl">Page not found</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">
          The page you were looking for doesn&apos;t exist or has moved. Let&apos;s get you back on
          track.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <LinkButton href="/">Back to home</LinkButton>
          <LinkButton href="/contact" variant="ghost">
            Contact Sean
          </LinkButton>
        </div>
      </Container>
    </Section>
  );
}
