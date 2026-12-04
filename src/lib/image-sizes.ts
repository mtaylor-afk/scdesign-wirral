/**
 * `sizes` hints for responsive images, matched to the real layout (Dec 2026).
 * Kept apart from the WebP variant table so client components can import it
 * without bundling that table.
 *
 * Container is `max-w-6xl` (1152px) with px-5 / sm:px-6 / lg:px-8 padding. A
 * `max-w-3xl` passed to Container does NOT narrow it: cn() is plain clsx, and
 * max-w-6xl comes later in the CSS. So a "column" image is up to 1088px wide.
 */
export const SIZES = {
  /** 1 / 2 / 3-column card grids inside the container. */
  card: "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
  /** Full-width media in a Container (case-study hero, area town photo, sliders). */
  column:
    "(min-width: 1152px) 1088px, (min-width: 1024px) calc(100vw - 4rem), (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2.5rem)",
  /** Gallery tiles (2-3 across). */
  gallery: "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
} as const;
