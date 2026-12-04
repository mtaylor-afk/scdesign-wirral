#!/usr/bin/env node
/**
 * Post-build link + asset check (Dec 2026 engineering review). Run after
 * `npm run build` (it is part of `npm run validate`, so CI runs it):
 *
 *   node scripts/check-built-links.mjs
 *
 * For every out/**\/*.html it resolves each internal src, href, srcset/srcSet
 * candidate and og:image / twitter:image (production host stripped) and fails
 * if the file is not in out/ and no public/_redirects rule covers it. This
 * matters for the WebP <source> sets: a missing candidate shows a broken image —
 * browsers do not fall back to the <img>.
 *
 * It also guards the A1 fix: fails if a page streams its content behind a
 * loading spinner (<template id="B:…"> or animate-spin inside <main>), which
 * is what a root loading.tsx does to a static export.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const out = path.join(root, "out");
if (!fs.existsSync(out)) {
  console.error("check-built-links: no out/ folder — run `npm run build` first.");
  process.exit(2);
}
const HOST = /^https?:\/\/(www\.)?scdesignwirral\.co\.uk/i;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : d.name.endsWith(".html") ? [p] : [];
  });
}

// _redirects sources (exact paths and "/prefix/*" splats).
const redirectExact = new Set();
const redirectPrefix = [];
const rf = path.join(root, "public", "_redirects");
if (fs.existsSync(rf)) {
  for (const line of fs.readFileSync(rf, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const from = t.split(/\s+/)[0];
    if (from.endsWith("*")) redirectPrefix.push(from.slice(0, -1));
    else redirectExact.add(from.replace(/\/$/, ""));
  }
}

const cache = new Map();
function resolves(p) {
  if (cache.has(p)) return cache.get(p);
  let clean = p.replace(/[?#].*$/, "");
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  const rel = clean.replace(/^\/+/, "");
  const ok =
    clean === "/" ||
    (rel && fs.existsSync(path.join(out, rel)) && fs.statSync(path.join(out, rel)).isFile()) ||
    fs.existsSync(path.join(out, rel, "index.html")) ||
    fs.existsSync(path.join(out, rel + ".html")) ||
    redirectExact.has(clean.replace(/\/$/, "")) ||
    redirectPrefix.some((pre) => clean.startsWith(pre));
  cache.set(p, ok);
  return ok;
}

const problems = [];
let checked = 0;
const files = walk(out);
for (const file of files) {
  const page = "/" + path.relative(out, file).split(path.sep).join("/");
  const html = fs.readFileSync(file, "utf8");
  const urls = new Set();
  for (const m of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/\s(?:srcset|srcSet)="([^"]+)"/g))
    for (const part of m[1].split(",")) urls.add(part.trim().split(/\s+/)[0]);
  for (const m of html.matchAll(/<meta (?:property|name)="(?:og:image|twitter:image)" content="([^"]+)"/g))
    urls.add(m[1]);
  for (let u of urls) {
    u = u.replace(/&amp;/g, "&");
    if (HOST.test(u)) u = u.replace(HOST, "") || "/";
    if (!u.startsWith("/") || u.startsWith("//")) continue; // external, mailto:, tel:, #, data:
    checked++;
    if (!resolves(u)) problems.push(`${page}  →  ${u}`);
  }
  const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? "";
  if (/<template id="B:/.test(html) || /animate-spin/.test(main))
    problems.push(`${page}  content is streamed behind a loading spinner (is there a loading.tsx?)`);
}

if (problems.length) {
  console.error(`check-built-links: ${problems.length} problem(s) in ${files.length} pages\n`);
  for (const p of problems.slice(0, 60)) console.error("  " + p);
  if (problems.length > 60) console.error(`  … and ${problems.length - 60} more`);
  process.exit(1);
}
console.log(`check-built-links: ${files.length} pages, ${checked} internal references — all resolve`);
