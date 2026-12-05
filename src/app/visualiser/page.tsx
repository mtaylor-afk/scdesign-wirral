import { Container, Section, Card, LinkButton } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { VisualiserApp } from "@/components/visualiser/VisualiserApp";
import { CTASection } from "@/components/ui/CTASection";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, pageGraph } from "@/lib/seo";
import { withBase } from "@/lib/base";
import { cta } from "@/lib/site";

const META = {
  title: "Extension Concept Visualiser — Wirral",
  description:
    "Upload a photo of your home and create an AI concept to explore ideas before speaking to Sean. Concept only — not an architectural drawing or planning advice.",
  path: "/visualiser",
};
export const metadata = pageMeta(META);

export default function VisualiserPage() {
  return (
    <>
      <JsonLd
        data={pageGraph({
          ...META,
          crumbs: [{ name: "Home", path: "/" }, { name: "Visualiser", path: "/visualiser" }],
        })}
      />
      <Section tone="card" className="pt-8">
        <Container className="max-w-3xl">
          <Breadcrumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Visualiser", path: "/visualiser" },
            ]}
          />
          <h1 className="text-balance text-4xl sm:text-5xl">See your idea come to life</h1>
          <p className="mt-5 text-pretty text-lg text-muted">
            Upload a photo of your home and create an AI concept visualisation to explore
            possibilities before speaking to Sean. It&apos;s a fun, no-pressure first step toward a
            real conversation.
          </p>
        </Container>
      </Section>

      <Section className="pt-6">
        <Container>
          <p className="mx-auto mb-6 max-w-3xl text-sm text-muted">
            By uploading a photo you confirm you have the right to use it. Your photo is used to
            create the concept and isn&apos;t kept on our website servers afterwards. We email you
            the result, and a copy of your photo, the concept and the details you enter goes to SC
            Design Wirral so Sean can see what was created. Generate your concept below — you&apos;ll
            also get an estimated build-price guide — then, if you&apos;d like an honest first view,
            send it to Sean with a short note. A postcode helps but isn&apos;t required.
          </p>

          <div className="mx-auto mb-6 max-w-3xl">
            <Card>
              <h2 className="text-lg">Photo tips for the best concept</h2>
              <div className="mt-3 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold text-ink">Works well</p>
                  <ul className="mt-2 space-y-1.5 text-sm text-muted">
                    <li>A clear, daylight photo</li>
                    <li>The rear elevation or the front of the house</li>
                    <li>The garden, garage or side return you want to change</li>
                    <li>Enough context to see the whole area</li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Best avoided</p>
                  <ul className="mt-2 space-y-1.5 text-sm text-muted">
                    <li>Blurry or dark photos</li>
                    <li>A blocked or partial view</li>
                    <li>Standing too close to the house</li>
                    <li>No surrounding context</li>
                  </ul>
                </div>
              </div>
              <p className="mt-4 text-sm text-muted">
                <span className="font-semibold text-ink">For extensions, canopies and loft changes:</span>{" "}
                upload a wide daylight photo showing the whole wall, roof, door or area you want to change —
                plus nearby windows, gutters and the ground or patio where any supports might go.
              </p>
            </Card>
          </div>

          <VisualiserApp />

          <div className="mx-auto mt-8 max-w-3xl rounded-[var(--radius)] border border-accent-soft bg-accent-soft/40 p-4 text-sm text-ink-soft">
            <strong className="font-semibold">Concept visualisation only.</strong> This is not an
            architectural drawing, not planning advice, and not confirmation that a design is
            buildable or likely to receive approval. Real design always starts with a proper look at
            your property. See the{" "}
            <a href={withBase("/visualiser-terms/")} className="underline">
              visualiser terms
            </a>{" "}
            and{" "}
            <a href={withBase("/privacy-policy/")} className="underline">
              privacy policy
            </a>
            .
          </div>
        </Container>
      </Section>

      <Section tone="card">
        <Container className="max-w-3xl space-y-5">
          <Card>
            <h2 className="text-lg">What happens next?</h2>
            <p className="mt-2 text-pretty text-muted">
              Like the direction? Choose to send your concept to Sean with a short note (a postcode
              helps but isn&apos;t required), and we&apos;ll give you an honest first view of the
              likely design route. From there, real
              design begins with a proper look at your property — the concept is only ever a starting
              point for the conversation.
            </p>
          </Card>
          <Card>
            <h2 className="text-lg">Curious what it might cost?</h2>
            <p className="mt-2 text-pretty text-muted">
              Your concept comes with a quick estimated build price. For more control — project
              type, size and finish — try the full cost estimate. Always an estimate, never a quote.
            </p>
            <div className="mt-4">
              <LinkButton href="/cost-estimate" variant="ghost">
                Try the cost estimate
              </LinkButton>
            </div>
          </Card>
          <Card>
            <h2 className="text-lg">Want to turn a concept into planning or builder drawings?</h2>
            <p className="mt-2 text-pretty text-muted">
              The visualiser is only a starting point. When you&apos;re ready, we can prepare the
              planning drawings, building-regulations drawings and builder-quotation packs your
              project actually needs.
            </p>
            <div className="mt-4">
              <LinkButton href="/contact" track="contact-cta">
                {cta.primary.label}
              </LinkButton>
            </div>
          </Card>
        </Container>
      </Section>

      <CTASection heading="Prefer to just talk it through?" />
    </>
  );
}
