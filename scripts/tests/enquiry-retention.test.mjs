// The 90-day enquiry clean-up (Dec 2026): serverlib/common.js + api/sc-admin-enquiries.js,
// against a fake Supabase (REST + storage). No network. Run: npm run retention:test
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
process.env.SC_SUPABASE_URL = "https://fake.supabase.local";
process.env.SC_SUPABASE_SERVICE_ROLE_KEY = "test-only";
delete process.env.CRON_SECRET;

const DAY = 86400000;
const realNow = Date.now;
let NOW = Date.parse("2026-12-07T02:41:00Z"); // a practice-run night
Date.now = () => NOW;
const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();

// ---- fake Supabase ----------------------------------------------------------
let table, storage, deletes, fake;
function seed() {
  table = [
    { id: 1, created_at: iso(200), email: "old.only@example.com", phone: null }, // deleted
    { id: 2, created_at: iso(120), email: "Repeat@Example.com", phone: null }, // kept: same email since
    { id: 3, created_at: iso(10), email: "repeat@example.com ", phone: null }, // recent
    { id: 4, created_at: iso(100), email: null, phone: "+44 7700 900123" }, // kept: same phone since
    { id: 5, created_at: iso(5), email: "new@example.com", phone: "07700900123" }, // recent
    { id: 6, created_at: iso(95), email: null, phone: null }, // deleted: no contact details
    { id: 7, created_at: iso(91), email: "x@example.com", phone: "0151 000 0000" }, // deleted
    { id: 8, created_at: iso(89), email: "inside@example.com", phone: null }, // recent (inside 90 days)
    { id: 9, created_at: iso(300), email: "y@example.com", phone: "123" }, // deleted (short phone ignored)
  ];
  storage = {};
  deletes = [];
  fake = { maxRows: 1000, noCount: false, failDeleteBatch: 0 };
}
function respond(body, status = 200, headers = {}) {
  return {
    ok: status < 300,
    status,
    headers: { get: (k) => headers[String(k).toLowerCase()] ?? null },
    json: async () => body,
    text: async () => JSON.stringify(body),
    arrayBuffer: async () => Buffer.from(JSON.stringify(body)),
  };
}
function filtered(url) {
  let rows = table.slice();
  for (const f of url.searchParams.getAll("created_at")) {
    const op = f.slice(0, f.indexOf("."));
    const t = Date.parse(f.slice(f.indexOf(".") + 1));
    rows = rows.filter((r) => (op === "gte" ? Date.parse(r.created_at) >= t : Date.parse(r.created_at) < t));
  }
  return rows.sort((a, b) => a.id - b.id);
}
let deleteBatch = 0;
globalThis.fetch = async (u, opts = {}) => {
  u = String(u);
  const method = (opts.method || "GET").toUpperCase();
  if (u.includes("/storage/v1/bucket")) return respond({ name: "project-media" });
  if (u.includes("/storage/v1/object/")) {
    const key = u.split("/project-media/")[1].split("?")[0];
    if (method === "POST") { storage[key] = JSON.parse(opts.body); return respond({ Key: key }); }
    return storage[key] ? respond(storage[key]) : respond({ statusCode: "404", error: "not_found", message: "Object not found" }, 400);
  }
  if (u.includes("/rest/v1/sc_enquiries")) {
    const url = new URL(u);
    const rows = filtered(url);
    if (method === "DELETE") {
      deleteBatch += 1;
      if (fake.failDeleteBatch && deleteBatch === fake.failDeleteBatch) return respond({ message: "boom" }, 500);
      const ids = (url.searchParams.get("id") || "").replace(/^in\.\(|\)$/g, "").split(",").map(Number);
      const gone = rows.filter((r) => ids.includes(r.id));
      deletes.push({ ids, filters: url.searchParams.getAll("created_at") });
      table = table.filter((r) => !gone.includes(r));
      return respond(gone.map((r) => ({ id: r.id })));
    }
    const off = Number(url.searchParams.get("offset") || 0);
    const lim = Math.min(Number(url.searchParams.get("limit") || 1000), fake.maxRows);
    const page = rows.slice(off, off + lim).map((r) => ({ id: r.id, email: r.email, phone: r.phone }));
    const headers = {};
    if (!fake.noCount && /count=exact/.test((opts.headers && opts.headers.Prefer) || "")) {
      headers["content-range"] = page.length ? `${off}-${off + page.length - 1}/${rows.length}` : `*/${rows.length}`;
    }
    return respond(page, 200, headers);
  }
  return respond([]);
};

const common = require(path.join(repo, "serverlib/common.js"));
const HANDLER = path.join(repo, "api/sc-admin-enquiries.js");
function freshHandler() { delete require.cache[require.resolve(HANDLER)]; return require(HANDLER); }
function call(handler, url, headers = {}, method = "GET") {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v; }, getHeader(k) { return this.headers[k]; },
      end(b) { resolve({ status: this.statusCode, body: b ? JSON.parse(b) : null }); },
    };
    handler({ method, url, headers }, res);
  });
}
const CRON = { "user-agent": "vercel-cron/1.0" };
const quietLog = console.log;

beforeEach(() => { seed(); deleteBatch = 0; NOW = Date.parse("2026-12-07T02:41:00Z"); delete process.env.CRON_SECRET; });

test("a person is matched by email (case, spaces) or by phone (+44 / 0 / spaces)", () => {
  assert.deepEqual(common.enquiryContactKeys({ phone: "+44 7700 900123" }), common.enquiryContactKeys({ phone: "07700900123" }));
  assert.deepEqual(common.enquiryContactKeys({ email: " A@B.com " }), ["e:a@b.com"]);
  assert.deepEqual(common.enquiryContactKeys({ phone: "123" }), []);
});

test("without dryRun:false the purge only counts (safe by default)", async () => {
  const r = await common.sbPurgeOldEnquiries();
  assert.equal(r.deleted, 0);
  assert.equal(r.eligible, 4);
  assert.equal(r.keptForLaterContact, 2);
  assert.equal(deletes.length, 0);
  assert.equal(table.length, 9);
});

test("before 10 Dec 2026 a run is a practice run: counts, deletes nothing, recorded with its start date", async () => {
  const r = await common.runEnquiryRetention();
  assert.equal(r.ok, true);
  assert.equal(r.practice, true);
  assert.equal(r.eligible, 4);
  assert.equal(r.deleted, 0);
  assert.equal(deletes.length, 0);
  assert.equal(storage["_cms/retention.json"].liveFrom, common.ENQUIRY_RETENTION_LIVE_FROM);
});

test("from 10 Dec a run deletes exactly the right rows, each DELETE limited to rows before the cutoff", async () => {
  NOW = Date.parse("2026-12-11T02:41:00Z"); seed();
  const r = await common.runEnquiryRetention();
  assert.equal(r.ok, true);
  assert.equal(r.practice, false);
  assert.equal(r.deleted, 4);
  assert.deepEqual(table.map((x) => x.id), [2, 3, 4, 5, 8]);
  assert.ok(deletes.length > 0 && deletes.every((d) => d.filters.length === 1 && d.filters[0].startsWith("lt.")));
  const rec = storage["_cms/retention.json"];
  assert.equal(rec.deleted, 4);
  assert.ok(!JSON.stringify(rec).includes("@"), "the record holds counts only");
});

test("an API row limit below the page size still reads every row", async () => {
  NOW = Date.parse("2026-12-11T02:41:00Z"); seed();
  fake.maxRows = 2;
  const r = await common.runEnquiryRetention();
  assert.equal(r.ok, true);
  assert.equal(r.deleted, 4);
  assert.deepEqual(table.map((x) => x.id), [2, 3, 4, 5, 8]);
});

test("if the recent enquiries can't all be read, nothing is deleted and the run fails", async () => {
  NOW = Date.parse("2026-12-11T02:41:00Z"); seed();
  fake.noCount = true;
  const r = await common.runEnquiryRetention();
  assert.equal(r.ok, false);
  assert.match(r.error, /nothing was deleted/);
  assert.equal(deletes.length, 0);
  assert.equal(table.length, 9);
  assert.equal(storage["_cms/retention.json"].ok, false);
});

test("a delete that fails part way records how many went first", async () => {
  NOW = Date.parse("2026-12-11T02:41:00Z"); seed();
  for (let i = 0; i < 150; i++) table.push({ id: 100 + i, created_at: iso(150), email: `old${i}@example.com`, phone: null });
  fake.failDeleteBatch = 2;
  const r = await common.runEnquiryRetention();
  assert.equal(r.ok, false);
  assert.equal(r.deleted, 100);
});

test("the job: scheduler only, no numbers to the caller, at most once an hour across instances", async () => {
  console.log = () => {};
  try {
    let h = freshHandler();
    let x = await call(h, "/api/sc-enquiry-retention");
    assert.equal(x.status, 401);
    assert.deepEqual(x.body, { job: "enquiry-retention", ok: false, error: "unauthorized" });
    x = await call(h, "/api/sc-enquiry-retention", CRON);
    assert.equal(x.status, 200);
    assert.deepEqual(x.body, { job: "enquiry-retention", ok: true }, "no counts in the response");
    assert.equal(storage["_cms/retention.json"].practice, true);
    x = await call(h, "/api/sc-enquiry-retention", CRON);
    assert.equal(x.status, 429, "same instance");
    h = freshHandler(); // a new instance: the stored record still spaces runs out
    NOW += 30 * 60 * 1000;
    x = await call(h, "/api/sc-enquiry-retention", CRON);
    assert.equal(x.status, 429, "new instance within the hour");
    NOW += 31 * 60 * 1000;
    x = await call(h, "/api/sc-enquiry-retention", CRON);
    assert.equal(x.status, 200, "an hour later");
  } finally { console.log = quietLog; }
});

test("the job is found by its own address and by the rewritten ?task=retention", async () => {
  console.log = () => {};
  try {
    for (const url of ["/api/sc-enquiry-retention", "/api/sc-enquiry-retention/", "/api/sc-admin-enquiries?task=retention"]) {
      const x = await call(freshHandler(), url);
      assert.equal(x.body.job, "enquiry-retention", url);
    }
    const admin = await call(freshHandler(), "/api/sc-admin-enquiries");
    assert.equal(admin.status, 401);
    assert.equal(admin.body.job, undefined, "the admin list is not the job");
  } finally { console.log = quietLog; }
});

test("with CRON_SECRET set, only the right bearer token starts it", async () => {
  console.log = () => {};
  try {
    process.env.CRON_SECRET = "s3cret-value-for-test-0123456789abcdef";
    const h = freshHandler();
    assert.equal((await call(h, "/api/sc-enquiry-retention", CRON)).status, 401);
    assert.equal((await call(h, "/api/sc-enquiry-retention", { authorization: "Bearer wrong" })).status, 401);
    assert.equal((await call(h, "/api/sc-enquiry-retention", { authorization: "Bearer " + process.env.CRON_SECRET })).status, 200);
  } finally { console.log = quietLog; delete process.env.CRON_SECRET; }
});

test("a failed run can be retried after 5 minutes", async () => {
  console.log = () => {}; const err = console.error; console.error = () => {};
  try {
    NOW = Date.parse("2026-12-11T02:41:00Z"); seed();
    fake.noCount = true;
    let h = freshHandler();
    assert.equal((await call(h, "/api/sc-enquiry-retention", CRON)).status, 502);
    fake.noCount = false;
    h = freshHandler();
    NOW += 2 * 60 * 1000;
    assert.equal((await call(h, "/api/sc-enquiry-retention", CRON)).status, 429);
    NOW += 4 * 60 * 1000;
    assert.equal((await call(h, "/api/sc-enquiry-retention", CRON)).status, 200);
  } finally { console.log = quietLog; console.error = err; }
});

test.after(() => { Date.now = realNow; });
