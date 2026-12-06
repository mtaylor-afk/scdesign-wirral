// Deployment shape: the Hobby 12-function cap, vercel.json and the routes it points at. (A1)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { repo, load, fakeReq } from "./helpers.mjs";

function jsFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsFiles(p));
    else if (/\.(c|m)?js$|\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

test("api/ stays within Hobby's 12 functions: WV Roofing adds exactly one (never a 13th)", () => {
  const files = jsFiles(path.join(repo, "api")).map((f) => path.relative(repo, f).split(path.sep).join("/"));
  const wv = files.filter((f) => f.startsWith("api/wvroofing/"));
  assert.deepEqual(wv, ["api/wvroofing/app.js"]);
  // 12 since 2026-10-04, when MT Creative Works' preview added api/mtcw.js: the limit is now reached.
  assert.ok(files.length <= 12, files.length + " functions: " + files.join(", "));
});

test("vercel.json: every functions pattern matches a file, and the WV rewrite and cron exist", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(repo, "vercel.json"), "utf8"));
  for (const pattern of Object.keys(cfg.functions)) {
    if (pattern.includes("*")) continue; // globs such as api/*.js
    assert.ok(fs.existsSync(path.join(repo, pattern)), "functions entry has no file: " + pattern);
  }
  assert.equal(cfg.functions["api/wvroofing/app.js"].maxDuration, 300);
  // The render worker plans its time around the same limit.
  assert.equal(load("serverlib/wvroofing/jobs.js").FUNCTION_SECONDS, cfg.functions["api/wvroofing/app.js"].maxDuration);
  // The destination also carries the route as ?path= so routing works whether or not Vercel keeps req.url.
  const wvRewrites = cfg.rewrites.filter((r) => r.source.startsWith("/api/wvroofing"));
  assert.deepEqual(wvRewrites, [{ source: "/api/wvroofing/:path*", destination: "/api/wvroofing/app?path=:path*" }]);
  // The SC site's own rewrites (e.g. /api/sc-enquiry-retention, Dec 2026) live alongside it; none may
  // send a request into the WV function.
  for (const r of cfg.rewrites) {
    if (r.source.startsWith("/api/wvroofing")) continue;
    assert.ok(!r.destination.startsWith("/api/wvroofing"), "rewrite into the WV function: " + r.source);
  }
  assert.ok(cfg.crons.some((c) => c.path === "/api/wvroofing/cron/daily" && c.schedule.split(" ").length === 5));
  assert.ok(!("regions" in cfg), "no project-wide region: that would move the SC functions too");
});

test("the browser scripts the server imports are marked as ES modules for Node", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repo, "public/WVROOFING/assets/js/package.json"), "utf8"));
  assert.equal(pkg.type, "module");
  const compose = fs.readFileSync(path.join(repo, "serverlib/wvroofing/compose.js"), "utf8");
  for (const m of compose.matchAll(/import\("(\.\.\/\.\.\/public\/WVROOFING\/assets\/js\/[^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.join(repo, "serverlib/wvroofing", m[1])), "literal import path (traced by Vercel) must exist: " + m[1]);
  }
});

test("the cron path resolves to the cron route", () => {
  const router = load("serverlib/wvroofing/router.js");
  const r = router.resolvePath(fakeReq("GET", "/api/wvroofing/cron/daily"));
  assert.equal(r.path, "cron/daily");
  assert.equal(router.match(r.path).route.auth, "cron");
});

test("snapshot mode can run on Vercel: PGlite is a runtime dependency and its WebAssembly files are bundled", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(repo, "vercel.json"), "utf8"));
  const include = cfg.functions["api/wvroofing/app.js"].includeFiles;
  assert.equal(include, "{db/wvroofing/**,db/wvroofing-pglite/**,node_modules/@electric-sql/pglite/dist/**}");
  for (const f of ["pglite.wasm", "pglite.data", "initdb.wasm"]) assert.ok(fs.existsSync(path.join(repo, "node_modules/@electric-sql/pglite/dist", f)), f);
  const pkg = JSON.parse(fs.readFileSync(path.join(repo, "package.json"), "utf8"));
  assert.ok(pkg.dependencies["@electric-sql/pglite"], "a dependency, not only a dev one");
  assert.match(fs.readFileSync(path.join(repo, "serverlib/wvroofing/db.js"), "utf8"), /import\("@electric-sql\/pglite"\)/, "a literal import Vercel can trace");
});

test("snapshot mode's bundled PGlite data directory is current (the installed PGlite, every migration)", () => {
  const r = spawnSync(process.execPath, [path.join(repo, "scripts/wvroofing/gen-pglite-base.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, (r.stdout || "") + (r.stderr || ""));
});

test("the migration folder that vercel.json bundles exists and is well formed", () => {
  const dir = path.join(repo, "db", "wvroofing");
  const files = fs.readdirSync(dir);
  assert.ok(files.length >= 1);
  for (const f of files) assert.match(f, /^\d{4}_[a-z0-9_]+\.sql$/);
  const nums = files.map((f) => Number(f.slice(0, 4)));
  assert.deepEqual(nums, nums.map((_, i) => i + 1), "migrations are numbered 0001, 0002, ... without gaps");
});
