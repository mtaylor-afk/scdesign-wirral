#!/usr/bin/env node
/**
 * Prebuild guard for the responsive WebP variants (Dec 2026 engineering review).
 *
 * Fails the build when the committed variants could serve the wrong picture:
 *   - an original changed (re-processed, new blur/whiteout) but its WebP files
 *     were not regenerated — browsers would keep showing the old image;
 *   - a variant listed for an image is missing (a <source> 404 shows a broken
 *     image: browsers do not fall back to the <img>);
 *   - a WebP variant exists with no original (e.g. an image held back for
 *     privacy whose WebP copies were left behind and are still public).
 * Fix any failure with `npm run images:variants`. public/work/cms is skipped
 * (CMS uploads never get variants). Takes well under a second.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const DIRS = ["work", "portfolio", "examples", "guide"];
const SKIP = /^work\/cms(\/|$)/;
const VARIANT = /\.(w\d+\.)?webp$/;
const lockFile = path.join(root, "scripts/image-variants.lock.json");
const lock = fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile, "utf8")) : {};

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}
const relOf = (f) => path.relative(path.join(root, "public"), f).split(path.sep).join("/");

const problems = [];
const listed = new Set();
for (const d of DIRS) {
  for (const f of walk(path.join(root, "public", d))) {
    const rel = relOf(f);
    if (SKIP.test(rel)) continue;
    if (VARIANT.test(f)) {
      const base = f.replace(VARIANT, "");
      if (![".jpg", ".jpeg", ".png"].some((e) => fs.existsSync(base + e)))
        problems.push(`orphan variant (original gone): /${rel}`);
      continue;
    }
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    const src = "/" + rel;
    listed.add(src);
    const entry = lock[src];
    if (!entry) {
      problems.push(`no variants recorded for ${src}`);
      continue;
    }
    const h = crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 16);
    if (entry.h !== h) problems.push(`${src} changed since its WebP variants were made`);
    for (const [, s] of entry.v)
      if (s !== src && !fs.existsSync(path.join(root, "public", s))) problems.push(`missing variant ${s}`);
  }
}
for (const src of Object.keys(lock)) if (!listed.has(src)) problems.push(`lock lists ${src}, which no longer exists`);

if (problems.length) {
  console.error(`check-image-variants: ${problems.length} problem(s) — run \`npm run images:variants\`\n`);
  for (const p of problems.slice(0, 40)) console.error("  " + p);
  if (problems.length > 40) console.error(`  … and ${problems.length - 40} more`);
  process.exit(1);
}
console.log(`check-image-variants: ${listed.size} originals, variants up to date`);
