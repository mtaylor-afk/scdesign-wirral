#!/usr/bin/env node
/**
 * Responsive WebP variants for the site's images (Dec 2026 review A2 + A3).
 *
 *   npm run images:variants        (also run automatically by process-brief-images.mjs)
 *
 * Walks the already-processed images in public/{work,portfolio,examples,guide}
 * (Sean's original brief media is not kept, so variants are made from these),
 * and next to each foo.jpg / foo.png writes:
 *   foo.w480.webp, foo.w800.webp  (only when narrower than the source — never upscaled)
 *   foo.webp                      (full width — only when smaller than the original)
 * Photos/renders: lossy WebP q78. PNG drawings: lossless WebP, so line work stays
 * crisp. A variant that is not smaller than the original is skipped.
 *
 * public/work/cms/ is NEVER touched: the CMS orphan sweep (sync-cms-projects.mjs)
 * fails the build on any unreferenced file there, and the admin publisher refuses
 * paths it did not write. CMS images render as a plain <img> (no entry here).
 *
 * Writes src/lib/image-variants.ts (original src -> [width, src][] — the WebP
 * files, topped by the original itself when no full-width WebP was kept) and
 * scripts/image-variants.lock.json (a sha1 of each original), which
 * scripts/check-image-variants.mjs uses in prebuild to fail on stale or missing
 * variants. An original whose hash is unchanged is not re-encoded, so a re-run
 * only rewrites what actually changed. Variants with no original are deleted.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
export const DIRS = ["work", "portfolio", "examples", "guide"];
export const SKIP = /^work\/cms(\/|$)/;
const WIDTHS = [480, 800];
const VARIANT = /\.(w\d+\.)?webp$/;
const LOCK = path.join(root, "scripts/image-variants.lock.json");

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}
const relOf = (f) => path.relative(path.join(root, "public"), f).split(path.sep).join("/");
const sha1 = (f) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 16);

const lock = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, "utf8")) : {};

// Remove variants whose original has gone (e.g. an image set to publish:false).
let removed = 0;
for (const d of DIRS) {
  for (const f of walk(path.join(root, "public", d))) {
    if (!VARIANT.test(f) || SKIP.test(relOf(f))) continue;
    const base = f.replace(VARIANT, "");
    if (![".jpg", ".jpeg", ".png"].some((e) => fs.existsSync(base + e))) {
      fs.unlinkSync(f);
      removed++;
    }
  }
}

const map = {};
const newLock = {};
let written = 0;
let reused = 0;
for (const d of DIRS) {
  for (const file of walk(path.join(root, "public", d))) {
    const ext = path.extname(file).toLowerCase();
    if (![".jpg", ".jpeg", ".png"].includes(ext)) continue;
    const rel = relOf(file);
    if (SKIP.test(rel)) continue;
    const src = "/" + rel;
    const stem = file.slice(0, -ext.length);
    const h = sha1(file);

    // Unchanged original whose variants are all still on disk: keep as-is.
    const prev = lock[src];
    if (
      prev &&
      prev.h === h &&
      prev.v.every(([, s]) => s === src || fs.existsSync(path.join(root, "public", s)))
    ) {
      newLock[src] = prev;
      if (prev.v.length) map[src] = prev.v;
      reused++;
      continue;
    }

    const meta = await sharp(file).metadata();
    const origBytes = fs.statSync(file).size;
    const png = ext === ".png";
    const enc = (img) => (png ? img.webp({ lossless: true, effort: 6 }) : img.webp({ quality: 78, effort: 5 }));
    const entries = [];
    for (const w of WIDTHS) {
      const out = `${stem}.w${w}.webp`;
      if (meta.width <= w) {
        if (fs.existsSync(out)) fs.unlinkSync(out);
        continue;
      }
      const buf = await enc(sharp(file).resize({ width: w })).toBuffer();
      if (buf.length >= origBytes) {
        if (fs.existsSync(out)) fs.unlinkSync(out);
        continue;
      }
      fs.writeFileSync(out, buf);
      written++;
      entries.push([w, src.slice(0, -ext.length) + `.w${w}.webp`]);
    }
    const full = `${stem}.webp`;
    const buf = await enc(sharp(file)).toBuffer();
    if (buf.length < origBytes) {
      fs.writeFileSync(full, buf);
      written++;
      entries.push([meta.width, src.slice(0, -ext.length) + ".webp"]);
    } else {
      if (fs.existsSync(full)) fs.unlinkSync(full);
      // No smaller full-width WebP: the original itself is the largest
      // candidate, so a wide or high-DPI screen never gets an upscaled 480/800.
      if (entries.length) entries.push([meta.width, src]);
    }
    newLock[src] = { h, v: entries };
    if (entries.length) map[src] = entries;
  }
}

const keys = Object.keys(map).sort();
const body = keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])},`).join("\n");
fs.writeFileSync(
  path.join(root, "src/lib/image-variants.ts"),
  `/**
 * GENERATED by scripts/make-image-variants.mjs — do not edit by hand.
 * Original image src -> responsive WebP variants as [width, src] (ascending).
 * Used by components/ui/Picture.tsx; an image with no entry renders as a plain <img>.
 */
export const imageVariants: Record<string, [number, string][]> = {
${body}
};
`
);
const lockKeys = Object.keys(newLock).sort();
fs.writeFileSync(LOCK, JSON.stringify(Object.fromEntries(lockKeys.map((k) => [k, newLock[k]])), null, 0).replace(/\},"/g, '},\n"') + "\n");
console.log(
  `image variants: ${keys.length} images with variants (${reused} unchanged, ${written} files written, ${removed} orphans removed)`
);
