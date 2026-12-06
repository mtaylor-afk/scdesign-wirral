import Link from "next/link";
import { site } from "@/lib/site";

/**
 * "Reviewed by Sean Corser MCIAT" attribution for guide pages, linked to /about/
 * where the credential is explained. ARB-safe: "Chartered Architectural
 * Technologist" (site.credentials), never the protected title "architect".
 * Optional `date` shows the last review.
 */
export function ReviewedBy({ date }: { date?: string }) {
  return (
    <div className="rounded-[var(--radius)] border border-line bg-paper-card p-4 text-sm">
      <p className="text-pretty text-muted">
        <span className="font-medium text-ink">
          Reviewed by{" "}
          <Link prefetch={false} href="/about" className="text-accent-strong underline">
            {site.contactName} {site.credentials.postNominals}
          </Link>
          , {site.credentials.jobTitle}, {site.shortName}.
        </span>{" "}
        {site.contactName} helps Wirral homeowners with architectural design and drawing packs for
        extensions, loft conversions, planning and building regulations. {site.shortName} is a
        design-only practice: your own builder carries out the work.
      </p>
      {date && <p className="mt-1 text-xs text-muted-soft">Last reviewed {date}</p>}
    </div>
  );
}
