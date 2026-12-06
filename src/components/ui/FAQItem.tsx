import Link from "next/link";

/** Optional "Read: ..." follow-on link under an answer (not part of FAQ JSON-LD). */
export type FaqRead = { href: string; label: string };

/**
 * One question, as a native <details>/<summary> (AI-01, Dec 2026). A closed
 * <details> keeps its answer in the page without the `hidden` attribute, so
 * reading tools, find-in-page and screen readers all reach the text; it also
 * works with JavaScript off. The answer stays identical to the FAQPage JSON-LD.
 */
export function FAQItem({ q, a, read }: { q: string; a: string; read?: FaqRead }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left [&::-webkit-details-marker]:hidden">
        <h3 className="text-lg font-medium text-ink">{q}</h3>
        <span
          aria-hidden
          className="shrink-0 text-lg text-accent-strong transition-transform duration-200 group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="pb-5 text-pretty text-muted">
        {a}
        {read && (
          <p className="mt-3 text-sm">
            Read:{" "}
            <Link prefetch={false} href={read.href} className="font-medium text-accent-strong underline">
              {read.label}
            </Link>
          </p>
        )}
      </div>
    </details>
  );
}

export function FAQList({ faqs }: { faqs: { q: string; a: string; read?: FaqRead }[] }) {
  return (
    <div className="divide-y divide-line border-t border-line">
      {faqs.map((f) => (
        <FAQItem key={f.q} q={f.q} a={f.a} read={f.read} />
      ))}
    </div>
  );
}
