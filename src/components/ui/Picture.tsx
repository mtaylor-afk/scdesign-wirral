import type { ImgHTMLAttributes } from "react";
import { withBase } from "@/lib/base";
import { webpSrcSet } from "@/lib/picture";

/**
 * Drop-in replacement for a plain <img> that serves responsive WebP when the
 * image has generated variants (scripts/make-image-variants.mjs, Dec 2026 review
 * A2 + A3). Phones download a 480px or 800px WebP instead of the full JPEG/PNG.
 *
 * The original file stays as the <img> fallback, and an image with no variants
 * renders exactly as before. <picture> adds no box of its own, so absolutely
 * positioned / object-fit styling on the <img> behaves the same.
 *
 * `src` is the site-relative path (no basePath); `sizes` describes the rendered
 * width so the browser can pick the right file.
 */
export function Picture({
  src,
  sizes,
  alt,
  ...img
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes"> & {
  src: string;
  sizes: string;
  alt: string;
}) {
  const srcSet = webpSrcSet(src);
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={withBase(src)} alt={alt} {...img} />
  );
  if (!srcSet) return image;
  return (
    <picture>
      <source type="image/webp" srcSet={srcSet} sizes={sizes} />
      {image}
    </picture>
  );
}

/** Common `sizes` values for the site's layouts. */
export const SIZES = {
  /** 1 / 2 / 3-column card grids inside the max-w-6xl container. */
  card: "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
  /** Full-width media inside a max-w-3xl column (case-study hero, area hero). */
  column: "(min-width: 800px) 768px, 100vw",
  /** Gallery tiles (2-3 across). */
  gallery: "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
} as const;
