#!/usr/bin/env node
/**
 * Post-build SEO guard (Dec 2026 review B1/B2). Run after `npm run build`:
 *
 *   npm run seo:check
 *
 * Reads every out/**\/index.html that is indexable (no noindex robots meta),
 * skipping the guest/admin areas, and fails on:
 *   - a <title> over 60 characters, or two pages with the same title
 *   - a meta description over 160 or under 100 characters, or a duplicate
 *   - anything other than exactly one <h1>, or two pages with the same H1
 *   - an H1 that appears after the footer (the A1 loading.tsx regression)
 *   - a missing / relative og:image, or a canonical that is not this page
 *   - the bare title "architect(s)" in a title or description (ARB rule) —
 *     except the guide that explains the difference
 *   - a sitemap URL or a public/_redirects target with no built page
 *   - structured data (SD-12, Dec 2026): a JSON-LD block that doesn't parse;
 *     any Review / AggregateRating / rating (never self-review markup); any
 *     address (service-area business); "architect" in a Person/business
 *     jobTitle or description; no #business node; a FAQ question or answer that
 *     isn't in the visible page; a breadcrumb whose last item isn't the
 *     canonical; an Article date that isn't ISO; a non-https sameAs; a
 *     reference to a site-wide @id that the page doesn't define
 *   - an "N+ years" figure that differs from site.yearsExperience (AI-03)
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const out = path.join(root, "out");
if (!fs.existsSync(out)) {
  console.error("seo-check: no out/ folder — run `npm run build` first.");
  process.exit(2);
}

const SKIP = /^\/(MTCW|WVROOFING|samantha|admin|components-preview|_next)(\/|$)/i;
const ARB_OK = new Set(["/guides/architect-vs-architectural-designer/"]);
const SITE = "https://scdesignwirral.co.uk";
const YEARS = Number(
  fs.readFileSync(path.join(root, "src", "lib", "site.ts"), "utf8").match(/yearsExperience:\s*(\d+)/)?.[1]
);
const SITE_IDS = ["#website", "#business", "#sean-corser", "#ciat", "#logo"];
const norm = (t) => decode(String(t)).replace(/\s+/g, " ").trim();

/** Every node in a parsed JSON-LD value (objects, nested), depth-first. */
function* nodes(v) {
  if (Array.isArray(v)) for (const x of v) yield* nodes(x);
  else if (v && typeof v === "object") {
    yield v;
    for (const x of Object.values(v)) yield* nodes(x);
  }
}
const types = (n) => [].concat(n["@type"] ?? []);

function checkJsonLd(html, url, canonical, err) {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const parsed = [];
  for (const raw of scripts) {
    try {
      parsed.push(JSON.parse(raw));
    } catch (e) {
      err(`JSON-LD does not parse: ${e.message}`);
    }
  }
  const all = [...nodes(parsed)];
  const defined = new Set(all.filter((n) => n["@id"] && Object.keys(n).length > 1).map((n) => n["@id"]));
  if (![...defined].some((id) => id.endsWith("/#business"))) err("JSON-LD has no #business node");
  // Visible text only: drop scripts, styles and tags.
  const visible = norm(
    html
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " ")
  );
  for (const n of all) {
    const t = types(n);
    if (t.some((x) => /^(Review|AggregateRating|Rating)$/.test(x)) || "aggregateRating" in n || "review" in n || "ratingValue" in n)
      err(`JSON-LD contains review/rating markup (${t.join(",") || Object.keys(n).join(",")})`);
    if ("address" in n || t.includes("PostalAddress")) err("JSON-LD contains an address");
    if (t.some((x) => /^(Person|ProfessionalService|LocalBusiness|Organization)$/.test(x)))
      for (const k of ["jobTitle", "description", "disambiguatingDescription"])
        if (typeof n[k] === "string" && /\barchitects?\b/i.test(n[k])) err(`JSON-LD ${t[0]}.${k} uses "architect"`);
    if (t.includes("Question")) {
      const q = norm(n.name ?? "");
      const a = norm(n.acceptedAnswer?.text ?? "");
      if (!visible.includes(q)) err(`FAQ question not visible on the page: ${q}`);
      if (!visible.includes(a)) err(`FAQ answer not visible on the page: ${a.slice(0, 60)}…`);
    }
    if (t.includes("BreadcrumbList")) {
      const last = n.itemListElement?.[n.itemListElement.length - 1]?.item;
      if (last !== canonical) err(`breadcrumb ends at ${last}, not the canonical ${canonical}`);
    }
    for (const k of ["dateModified", "datePublished", "lastReviewed"])
      if (k in n && !/^\d{4}-\d{2}(-\d{2}(T[\d:.+-Z]+)?)?$/.test(n[k])) err(`JSON-LD ${k} is not an ISO date: ${n[k]}`);
    for (const sa of [].concat(n.sameAs ?? [])) if (!/^https:\/\//.test(sa)) err(`sameAs is not https: ${sa}`);
    // A bare {"@id": …} reference to a site-wide entity must resolve on this page.
    if (n["@id"] && Object.keys(n).length === 1 && SITE_IDS.some((s) => n["@id"].endsWith(s)) && !defined.has(n["@id"]))
      err(`JSON-LD references ${n["@id"]} but the page doesn't define it`);
  }
  // AI-03: one experience figure everywhere (the 6 years as a builder is "6 years", no "+").
  for (const m of visible.matchAll(/(\d+)\+\s*years/gi))
    if (Number(m[1]) !== YEARS) err(`"${m[0]}" differs from site.yearsExperience (${YEARS}+)`);
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : d.name === "index.html" ? [p] : [];
  });
}

const errors = [];
const seen = { title: new Map(), desc: new Map(), h1: new Map() };
let pages = 0;

for (const file of walk(out)) {
  const rel = "/" + path.relative(out, path.dirname(file)).split(path.sep).join("/");
  const url = rel === "/" ? "/" : `${rel}/`;
  if (SKIP.test(url)) continue;
  const html = fs.readFileSync(file, "utf8");
  const robots = html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
  if (/noindex/i.test(robots)) continue;
  pages++;
  const err = (m) => errors.push(`${url}  ${m}`);

  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
  const desc = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")));
  const og = html.match(/<meta property="og:image" content="([^"]*)"/)?.[1] ?? "";
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "";

  if (!title) err("missing <title>");
  else if (title.length > 60) err(`title ${title.length} chars (max 60): ${title}`);
  if (!desc) err("missing meta description");
  else if (desc.length > 160 || desc.length < 100) err(`description ${desc.length} chars (want 100-160)`);
  if (h1s.length !== 1) err(`${h1s.length} <h1> elements (want 1)`);
  const h1At = html.indexOf("<h1");
  const footAt = html.indexOf("<footer");
  if (h1At >= 0 && footAt >= 0 && h1At > footAt) err("<h1> appears after the <footer>");
  if (!/^https:\/\//.test(og)) err(`og:image missing or not absolute: ${og || "(none)"}`);
  if (canonical !== `${SITE}${url}`) err(`canonical ${canonical || "(none)"} is not ${SITE}${url}`);
  checkJsonLd(html, url, canonical, err);
  if (!ARB_OK.has(url) && (/\barchitects?\b/i.test(title) || /\barchitects?\b/i.test(desc)))
    err(`uses the protected title "architect": ${title} / ${desc}`);

  for (const [k, v] of [["title", title], ["desc", desc], ["h1", h1s[0]]]) {
    if (!v) continue;
    if (seen[k].has(v)) err(`duplicate ${k} — also on ${seen[k].get(v)}: ${v}`);
    else seen[k].set(v, url);
  }
}

const exists = (p) => {
  const clean = p.replace(/[?#].*$/, "").replace(/^\/+/, "");
  return (
    fs.existsSync(path.join(out, clean, "index.html")) ||
    (clean && fs.existsSync(path.join(out, clean))) ||
    clean === ""
  );
};

const sitemap = path.join(out, "sitemap.xml");
if (fs.existsSync(sitemap)) {
  for (const m of fs.readFileSync(sitemap, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const p = m[1].replace(SITE, "");
    if (!exists(p)) errors.push(`sitemap.xml  ${m[1]} has no built page`);
  }
}

// AI-05: every link in the generated llms.txt resolves, and it lists every
// indexable case study and guide.
const llms = path.join(out, "llms.txt");
if (fs.existsSync(llms)) {
  const txt = fs.readFileSync(llms, "utf8");
  const urls = new Set([...txt.matchAll(/\(?(https:\/\/scdesignwirral\.co\.uk[^\s)]*)/g)].map((m) => m[1]));
  for (const u of urls) {
    const p = u.replace(SITE, "") || "/";
    if (!exists(p) && !exists(p + ".html")) errors.push(`llms.txt  ${u} has no built page`);
  }
  for (const file of walk(out)) {
    const rel = "/" + path.relative(out, path.dirname(file)).split(path.sep).join("/") + "/";
    if (!/^\/(projects|guides)\/[^/]+\/$/.test(rel)) continue;
    if (/noindex/i.test(fs.readFileSync(file, "utf8").match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "")) continue;
    if (!urls.has(`${SITE}${rel}`)) errors.push(`llms.txt  does not list ${rel}`);
  }
} else errors.push("llms.txt  missing from out/");

const redirects = path.join(root, "public", "_redirects");
if (fs.existsSync(redirects)) {
  for (const line of fs.readFileSync(redirects, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [, to] = t.split(/\s+/);
    if (to && to.startsWith("/") && !to.includes(":") && !to.includes("*") && !exists(to))
      errors.push(`_redirects  target ${to} has no built page (${t})`);
  }
}

if (errors.length) {
  console.error(`seo-check: ${errors.length} problem(s) across ${pages} indexable pages\n`);
  for (const e of errors) console.error("  " + e);
  process.exit(1);
}
console.log(`seo-check: ${pages} indexable pages OK (titles ≤60, descriptions 100-160, one unique H1, og, canonical, JSON-LD, sitemap, redirects)`);
