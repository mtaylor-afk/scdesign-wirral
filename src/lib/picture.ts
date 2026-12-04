import { withBase } from "./base";
import { imageVariants } from "./image-variants";

/**
 * The WebP `srcset` for a site image, or undefined when it has no generated
 * variants (scripts/make-image-variants.mjs). Call this in server components and
 * pass the string down, so the variant table never ships in client bundles.
 */
export function webpSrcSet(src: string | undefined): string | undefined {
  if (!src) return undefined;
  const v = imageVariants[src];
  if (!v || v.length === 0) return undefined;
  return v.map(([w, s]) => `${withBase(s)} ${w}w`).join(", ");
}
