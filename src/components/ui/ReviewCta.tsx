import { Card, LinkButton } from "./index";
import { site } from "@/lib/site";

/**
 * Reusable "leave a review" module. Shows a Google review button ONLY when a real
 * URL is configured (`site.googleReviewUrl` ← NEXT_PUBLIC_GOOGLE_REVIEW_URL);
 * otherwise it shows only the genuine invitation copy — never a broken link, an
 * internal "to be added" note, or an invented review/rating. `google_review_click`
 * is tracked in ClickTracking by matching the href against site.googleReviewUrl.
 *
 *  - tone="card"   → light card for the homepage / contact / reviews pages
 *  - tone="footer" → compact dark-friendly block for the footer
 */
export function ReviewCta({ tone = "card" }: { tone?: "card" | "footer" }) {
  // The direct "write a review" link wins once Sean supplies it; until then
  // this is the public reviews link, labelled exactly as before.
  const reviewHref = site.googleWriteReviewUrl || site.googleReviewUrl;
  const reviewLabel = site.googleWriteReviewUrl ? "Write a Google review" : "Leave a Google review";
  const hasUrl = Boolean(reviewHref);

  if (tone === "footer") {
    return (
      <div className="mt-5 max-w-xs">
        <p className="text-sm text-paper/70">
          Worked with Sean? Your honest review helps other Wirral homeowners.
        </p>
        {hasUrl && (
          <a
            href={reviewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-sm font-medium text-paper/80 underline hover:text-white"
          >
            {reviewLabel}
          </a>
        )}
      </div>
    );
  }

  return (
    <Card>
      <h2 className="text-xl">Worked with Sean?</h2>
      <p className="mt-2 text-pretty text-muted">
        Your honest review helps other Wirral homeowners choosing who to trust with their project.
      </p>
      {hasUrl && (
        <div className="mt-4">
          <LinkButton href={reviewHref} external>
            {reviewLabel}
          </LinkButton>
        </div>
      )}
    </Card>
  );
}
