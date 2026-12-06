/**
 * SC Design Wirral — shared helpers for the first-party analytics + admin API.
 *
 * Dependency-free on purpose: uses only Node built-ins (node:crypto) and the
 * global `fetch` (Node 18+ on Vercel). Nothing here is shared with the
 * TailoredQuote backend — this lives only in the SC `scdesign-wirral` repo and
 * deploys to the SC-only `scdesign-wirral` Vercel project.
 */

const crypto = require("node:crypto");

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------

const ALLOWED_ORIGINS = [
  "https://scdesignwirral.co.uk",
  "https://www.scdesignwirral.co.uk",
];

/**
 * Apply CORS headers. Echoes the request Origin only when it's on the allow
 * list (required for credentialed requests — wildcard isn't allowed with
 * credentials). Returns true if the caller should stop (OPTIONS preflight).
 */
function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  // Never let a response be cached (browser, CDN or proxy) — the admin must
  // always see live data, and ingest responses carry nothing worth caching.
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  return !!origin && ALLOWED_ORIGINS.includes(origin);
}

// ---------------------------------------------------------------------------
// Request body
// ---------------------------------------------------------------------------

/** Read + JSON-parse the request body, tolerating pre-parsed bodies and beacons. */
async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Base64url + HMAC session cookies (signed, stateless)
// ---------------------------------------------------------------------------

function b64urlEncode(buf) {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

function hmac(secret, data) {
  return crypto.createHmac("sha256", secret).update(data).digest();
}

const SESSION_COOKIE = "sc_admin";

/** Create a signed session token valid for ttlSeconds. */
function createSession(secret, ttlSeconds) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = b64urlEncode(JSON.stringify({ exp }));
  const sig = b64urlEncode(hmac(secret, payload));
  return `${payload}.${sig}`;
}

/** Verify a signed session token. Returns true only if intact and unexpired. */
function verifySession(secret, token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = b64urlEncode(hmac(secret, payload));
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const { exp } = JSON.parse(b64urlDecode(payload).toString("utf8"));
    return typeof exp === "number" && exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

/** Build a cross-site session cookie (admin page on the apex, API on vercel.app). */
function sessionCookie(token, ttlSeconds) {
  const attrs = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=None",
    `Max-Age=${ttlSeconds}`,
  ];
  return attrs.join("; ");
}

function clearCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0`;
}

function requireSession(req) {
  const secret = process.env.SC_ADMIN_SESSION_SECRET || "";
  if (!secret) return false;
  const token = parseCookies(req)[SESSION_COOKIE];
  return verifySession(secret, token);
}

// ---------------------------------------------------------------------------
// Client IP, geo, visitor hash (cookieless, IP never stored)
// ---------------------------------------------------------------------------

function clientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (xff) return String(xff).split(",")[0].trim();
  return (
    req.headers["x-real-ip"] ||
    req.headers["x-vercel-forwarded-for"] ||
    (req.socket && req.socket.remoteAddress) ||
    ""
  );
}

function safeDecode(v) {
  if (!v) return "";
  try {
    return decodeURIComponent(String(v));
  } catch {
    return String(v);
  }
}

/** Coarse geo from Vercel's edge headers (IP-derived; the IP itself is not stored). */
function getGeo(req) {
  return {
    country: (req.headers["x-vercel-ip-country"] || "").toString().toUpperCase(),
    region: safeDecode(req.headers["x-vercel-ip-country-region"]),
    city: safeDecode(req.headers["x-vercel-ip-city"]),
    tz: safeDecode(req.headers["x-vercel-ip-timezone"]),
  };
}

/**
 * Daily-rotating, salted visitor hash (the Plausible-style method). Lets us
 * count unique visitors + sessions WITHOUT cookies and WITHOUT ever storing an
 * IP. The salt rotates each UTC day, so the value can't be correlated across
 * days or reversed back to an IP.
 */
function visitorHash(ip, ua, host) {
  const secret = process.env.SC_ADMIN_SESSION_SECRET || "";
  // No secret => return the 'anon' sentinel (the admin UI already special-cases it)
  // rather than hashing under a publicly-known fallback salt, which would make the
  // daily hash brute-forceable back to an IP. Don't throw (callers have no
  // try/catch) and don't use a random per-process salt (would fragment unique /
  // journey counts across serverless instances).
  if (!secret) return "anon";
  const day = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  const salt = crypto.createHmac("sha256", secret).update(`salt:${day}`).digest("hex");
  return crypto
    .createHash("sha256")
    .update(`${salt}|${ip}|${ua}|${host || "scdesign"}`)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Trusted client IP for SECURITY decisions (rate limiting / audit) only — never
 * feeds the cookieless visitor hash. Unlike clientIp() it never trusts the
 * LEFTMOST X-Forwarded-For entry (fully client-controlled). On Vercel the real
 * client IP is the platform-injected x-real-ip / x-vercel-forwarded-for, or the
 * RIGHTMOST (proxy-appended) hop of x-forwarded-for.
 */
function trustedClientIp(req) {
  const h = req.headers || {};
  const real = h["x-real-ip"];
  if (real) return String(real).split(",").pop().trim();
  const vff = h["x-vercel-forwarded-for"];
  if (vff) return String(vff).split(",").pop().trim();
  const xff = h["x-forwarded-for"];
  if (xff) return String(xff).split(",").pop().trim();
  return (req.socket && req.socket.remoteAddress) || "";
}

/**
 * Recursively cap the size of a free-form props object so a hostile or runaway
 * client can't write huge jsonb rows. Strings truncated, arrays/objects bounded.
 * Shared by the analytics / error / enquiry ingest endpoints.
 */
function sanitizeProps(v, depth) {
  depth = depth || 0;
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v.slice(0, 2000);
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (depth >= 5) return null;
  if (Array.isArray(v)) return v.slice(0, 40).map((x) => sanitizeProps(x, depth + 1));
  if (typeof v === "object") {
    const out = {};
    let n = 0;
    for (const k of Object.keys(v)) {
      if (n++ >= 50) break;
      out[String(k).slice(0, 80)] = sanitizeProps(v[k], depth + 1);
    }
    return out;
  }
  return null;
}

// ---------------------------------------------------------------------------
// User-agent parsing (compact, dependency-free)
// ---------------------------------------------------------------------------

const BOT_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|crawler|monitoring|monitor|headless|lighthouse|pingdom|gtmetrix|curl|wget|python-requests|axios|node-fetch|go-http|phantomjs|ahrefs|semrush|mj12|dataprovider|petalbot|applebot|googlebot|bingbot|yandex|duckduckbot/i;

function parseUA(ua) {
  ua = ua || "";
  const isBot = BOT_RE.test(ua);

  // Device class
  let device = "desktop";
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) device = "tablet";
  else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone|webOS|BlackBerry/i.test(ua))
    device = "mobile";

  // Browser
  let browser = "Other";
  let bv = "";
  const m = (re) => {
    const x = ua.match(re);
    return x ? x[1] : "";
  };
  if (/Edg\//.test(ua)) {
    browser = "Edge";
    bv = m(/Edg\/(\d+)/);
  } else if (/OPR\/|Opera/.test(ua)) {
    browser = "Opera";
    bv = m(/(?:OPR|Opera)\/(\d+)/);
  } else if (/SamsungBrowser/.test(ua)) {
    browser = "Samsung Internet";
    bv = m(/SamsungBrowser\/(\d+)/);
  } else if (/Firefox\/|FxiOS/.test(ua)) {
    browser = "Firefox";
    bv = m(/(?:Firefox|FxiOS)\/(\d+)/);
  } else if (/CriOS/.test(ua)) {
    browser = "Chrome";
    bv = m(/CriOS\/(\d+)/);
  } else if (/Chrome\//.test(ua)) {
    browser = "Chrome";
    bv = m(/Chrome\/(\d+)/);
  } else if (/Safari\//.test(ua) && /Version\//.test(ua)) {
    browser = "Safari";
    bv = m(/Version\/(\d+)/);
  } else if (/MSIE |Trident/.test(ua)) {
    browser = "Internet Explorer";
    bv = m(/(?:MSIE |rv:)(\d+)/);
  }

  // OS
  let os = "Other";
  let osv = "";
  if (/Windows NT/.test(ua)) {
    os = "Windows";
    const map = { "10.0": "10/11", "6.3": "8.1", "6.2": "8", "6.1": "7" };
    osv = map[m(/Windows NT (\d+\.\d+)/)] || "";
  } else if (/iPhone|iPad|iPod/.test(ua)) {
    os = "iOS";
    osv = m(/OS (\d+)/).replace(/_/g, ".");
  } else if (/Mac OS X/.test(ua)) {
    os = "macOS";
    osv = m(/Mac OS X (\d+[._]\d+)/).replace(/_/g, ".");
  } else if (/Android/.test(ua)) {
    os = "Android";
    osv = m(/Android (\d+)/);
  } else if (/CrOS/.test(ua)) {
    os = "ChromeOS";
  } else if (/Linux/.test(ua)) {
    os = "Linux";
  }

  return { browser, bv, os, osv, device, isBot };
}

// ---------------------------------------------------------------------------
// Referrer channel classification
// ---------------------------------------------------------------------------

// AI assistants (AI-15, Dec 2026). Checked before search, so Gemini is not
// counted as Google search. Matched on the whole host or a subdomain of it.
// The name is what the admin's "AI assistants" page shows. Add a host here and
// both the channel and that page pick it up.
const AI_ASSISTANTS = [
  ["chatgpt.com", "ChatGPT"],
  ["chat.openai.com", "ChatGPT"],
  ["perplexity.ai", "Perplexity"],
  ["claude.ai", "Claude"],
  ["copilot.microsoft.com", "Microsoft Copilot"],
  ["gemini.google.com", "Google Gemini"],
  ["bard.google.com", "Google Gemini"],
  ["meta.ai", "Meta AI"],
  ["chat.mistral.ai", "Mistral Le Chat"],
  ["you.com", "You.com"],
  ["phind.com", "Phind"],
  ["chat.deepseek.com", "DeepSeek"],
  ["grok.com", "Grok"],
];
const AI_RE = new RegExp(
  "(^|\\.)(" + AI_ASSISTANTS.map(([host]) => host.replace(/\./g, "\\.")).join("|") + ")$",
  "i"
);
// The bucket for a visit that counts as AI but names no assistant we list.
const AI_OTHER = "Other AI assistant";
const SEARCH_RE = /google\.|bing\.|yahoo\.|duckduckgo\.|ecosia\.|baidu\.|yandex\.|ask\.com|qwant\./i;
// t.co and x.com are anchored to the whole host: unanchored, "t\.co" matched
// chatgpt.com and copilot.microsoft.com, and "x\.com" matched any host ending
// in x.com, so those visits were counted as social.
const SOCIAL_RE =
  /facebook\.|fb\.com|instagram\.|(^|\.)t\.co$|twitter\.|(^|\.)x\.com$|linkedin\.|youtube\.|youtu\.be|pinterest\.|reddit\.|tiktok\.|wa\.me|whatsapp|messenger\.|nextdoor\./i;

function classifyChannel(referrerHost, utm) {
  const medium = (utm && utm.medium ? String(utm.medium) : "").toLowerCase();
  const source = (utm && utm.source ? String(utm.source) : "").toLowerCase();
  // ChatGPT adds utm_source=chatgpt.com to the links it shows (no medium).
  if (AI_RE.test(source)) return "ai";
  if (medium) {
    if (/cpc|ppc|paid|ad|ads|adwords/.test(medium)) return "paid";
    if (/email|newsletter/.test(medium)) return "email";
    if (/social/.test(medium)) return "social";
    if (/referral/.test(medium)) return "referral";
    if (/organic|search/.test(medium)) return "search";
  }
  if (!referrerHost) return "direct";
  if (AI_RE.test(referrerHost)) return "ai";
  if (SEARCH_RE.test(referrerHost)) return "search";
  if (SOCIAL_RE.test(referrerHost)) return "social";
  return "referral";
}

/**
 * Which AI assistant sent a visit, as the name the admin shows ("ChatGPT"), or
 * "" when it was not an AI assistant. utm_source first, as in classifyChannel:
 * ChatGPT tags its links utm_source=chatgpt.com, and its apps often send no
 * referrer at all.
 */
function aiAssistantName(referrerHost, utm) {
  const candidates = [utm && utm.source ? String(utm.source) : "", referrerHost || ""];
  for (const c of candidates) {
    const v = c.trim().toLowerCase();
    if (!v || !AI_RE.test(v)) continue;
    for (const [host, name] of AI_ASSISTANTS) {
      if (v === host || v.endsWith("." + host)) return name;
    }
  }
  return "";
}

/**
 * Bring a stored row's channel up to today's AI rule.
 *
 * A visit's channel is worked out once, when it is recorded, so a row keeps the
 * rules of its day. Before 5 Dec 2026 there was no AI channel: perplexity.ai and
 * claude.ai were "referral", gemini.google.com was "search", and chatgpt.com and
 * copilot.microsoft.com were even "social" (an unanchored t.co match). Every
 * report reads rows through here, so an AI visit counts as AI whenever it came.
 *
 * It only ever moves a row INTO "ai", by the same classifyChannel() the
 * collector uses today. Nothing else is re-derived. Returns the channel to use.
 */
function channelWithAi(stored, referrerHost, utm) {
  if (stored === "ai") return stored;
  return classifyChannel(referrerHost || "", utm || null) === "ai" ? "ai" : stored;
}

function hostOf(url) {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Supabase REST (PostgREST) helpers — service-role key, server-side only
// ---------------------------------------------------------------------------

function sbBase() {
  return (process.env.SC_SUPABASE_URL || "").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

function sbHeaders(extra) {
  const key = process.env.SC_SUPABASE_SERVICE_ROLE_KEY || "";
  return Object.assign(
    {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    extra || {}
  );
}

/** Insert one row into sc_events. Returns {ok, status, error}. */
async function sbInsert(row) {
  const url = `${sbBase()}/rest/v1/sc_events`;
  const res = await fetch(url, {
    method: "POST",
    headers: sbHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error };
  }
  return { ok: true, status: res.status };
}

/**
 * Select rows from sc_events for a time window, paginating to `cap`.
 * `sinceIso` inclusive. Returns an array of rows (selected columns only).
 */
async function sbSelectEvents(sinceIso, cap) {
  cap = cap || 100000;
  const select =
    "select=ts,type,name,path,referrer_host,country,browser,os,device,props";
  const pageSize = 1000;
  let offset = 0;
  const all = [];
  while (true) {
    const url =
      `${sbBase()}/rest/v1/sc_events?${select}` +
      `&ts=gte.${encodeURIComponent(sinceIso)}` +
      `&order=ts.asc&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) {
      const error = await res.text().catch(() => "");
      throw new Error(`Supabase select failed (${res.status}): ${error}`);
    }
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < pageSize || all.length >= cap) break;
    offset += pageSize;
  }
  // Older AI visits were stored under another channel: see channelWithAi().
  for (const r of all) {
    const p = r.props;
    if (!p || typeof p !== "object") continue;
    const ch = channelWithAi(p.channel, r.referrer_host, p.utm);
    if (ch !== p.channel) p.channel = ch;
  }
  return all;
}

/** Same AI upgrade for saved enquiries, which store their own channel. */
function enquiryChannelsWithAi(rows) {
  for (const r of rows || []) {
    if (!r || typeof r !== "object") continue;
    const utm = r.meta && typeof r.meta === "object" ? r.meta.utm : null;
    const ch = channelWithAi(r.channel, r.referrer_host, utm);
    if (ch !== r.channel) r.channel = ch;
  }
  return rows;
}

/** Insert one row into sc_enquiries (the form-submission backup). Returns {ok, status, error}. */
async function sbInsertEnquiry(row) {
  const url = `${sbBase()}/rest/v1/sc_enquiries`;
  const res = await fetch(url, {
    method: "POST",
    headers: sbHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error };
  }
  return { ok: true, status: res.status };
}

/**
 * Select a page of enquiries, newest first. Uses PostgREST's exact count so the
 * admin can paginate. Returns { rows, total }.
 */
async function sbSelectEnquiries(limit, offset) {
  limit = limit || 10;
  offset = offset || 0;
  const url =
    `${sbBase()}/rest/v1/sc_enquiries?select=*` +
    `&order=created_at.desc&limit=${limit}&offset=${offset}`;
  const res = await fetch(url, {
    headers: sbHeaders({ Prefer: "count=exact", Range: `${offset}-${offset + limit - 1}` }),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    throw new Error(`Supabase enquiries select failed (${res.status}): ${error}`);
  }
  const rows = enquiryChannelsWithAi(await res.json());
  // Content-Range looks like "0-9/123"; the part after "/" is the total.
  let total = rows.length;
  const cr = res.headers.get("content-range");
  if (cr && cr.includes("/")) {
    const n = parseInt(cr.split("/")[1], 10);
    if (Number.isFinite(n)) total = n;
  }
  return { rows, total };
}

/**
 * Every enquiry saved since `sinceIso`, oldest first.
 *
 * Separate from sbSelectEnquiries (which pages newest-first for the on-screen list)
 * because the reports that use this one have to line enquiries up against analytics
 * events over a whole period, and a page at a time cannot do that.
 *
 * `select=*`: the source drill-down shows every field of a matched enquiry, which is
 * every column. Capped so a busy year cannot turn one report into an unbounded scan.
 */
async function sbSelectEnquiriesSince(sinceIso, cap) {
  cap = cap || 5000;
  const pageSize = 1000;
  let offset = 0;
  const all = [];
  while (true) {
    const url =
      `${sbBase()}/rest/v1/sc_enquiries?select=*` +
      `&created_at=gte.${encodeURIComponent(sinceIso)}` +
      `&order=created_at.asc&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) {
      const error = await res.text().catch(() => "");
      throw new Error(`Supabase enquiries range select failed (${res.status}): ${error}`);
    }
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < pageSize || all.length >= cap) break;
    offset += pageSize;
  }
  return enquiryChannelsWithAi(all);
}

// ---------------------------------------------------------------------------
// Enquiry retention: 90 days after the last contact (owner decision, Dec 2026)
// ---------------------------------------------------------------------------
//
// The privacy policy says enquiry details are kept for 90 days after our last
// contact with the person, then deleted. This deletes the website's own copies
// (sc_enquiries). The copies TailoredQuote's mailer logs (sent_emails) are
// deleted by a sibling job in QCbuild1 (api/sc-email-log-retention.js).
//
// "Last contact", as far as the website can see, is the person's most recent
// enquiry: the admin cannot edit an enquiry, so there is no later date to go on.
// An enquiry older than the cutoff is KEPT while the same person (the same email
// address or phone number) has sent another one since the cutoff, so someone who
// keeps coming back keeps their history together.

const ENQUIRY_RETENTION_DAYS = 90;
const RETENTION_LOG_KEY = "_cms/retention.json";
// Nothing is deleted before this date. Until then each nightly run is a practice
// run: it counts what a real run would delete and the Health page shows it, so
// the owner can see what the first real run will remove, and object, first.
const ENQUIRY_RETENTION_LIVE_FROM = "2026-12-10T00:00:00Z";

/** "e:<email>" / "p:<national digits>" keys that identify the person behind a row. */
function enquiryContactKeys(row) {
  const keys = [];
  const e = String((row && row.email) || "").trim().toLowerCase();
  if (e && e.indexOf("@") > 0) keys.push("e:" + e);
  let d = String((row && row.phone) || "").replace(/\D+/g, "");
  if (d.startsWith("0044")) d = d.slice(4);
  else if (d.startsWith("44") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length >= 9) keys.push("p:" + d);
  return keys;
}

/**
 * Rows matching `filter`, oldest id first, up to `cap`. Paged by the rows each page
 * actually returned, so a lower API row limit can't end the scan early, and with
 * an exact count so the caller knows whether it saw everything.
 * @returns {Promise<{ rows: object[], total: number|null, complete: boolean }>}
 */
/*
 * Enquiries the admin chose to keep (for example, a client's), so the 90-day
 * clean-up leaves them alone. A small file in the private bucket rather than a
 * database column: it needs no schema change. One admin at a time is assumed
 * (read-merge-write), the same as the Projects editor.
 */
const ENQUIRY_KEEP_KEY = "_cms/enquiry-keep.json";
const ENQUIRY_KEEP_MAX = 5000;

/** The kept enquiry ids. Missing file = none kept. Any other read error THROWS. */
async function readEnquiryKeeps() {
  const j = await sbJsonRead(ENQUIRY_KEEP_KEY);
  const ids = j && Array.isArray(j.ids) ? j.ids : [];
  return new Set(ids.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0));
}

/** Keep (or stop keeping) one enquiry. Returns the new set of kept ids. */
async function setEnquiryKeep(id, keep) {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error("bad_id");
  const ids = await readEnquiryKeeps();
  if (keep) ids.add(n);
  else ids.delete(n);
  if (ids.size > ENQUIRY_KEEP_MAX) throw new Error("too_many");
  const list = Array.from(ids).sort((a, b) => a - b);
  const w = await sbJsonWrite(ENQUIRY_KEEP_KEY, { ids: list, updatedAt: new Date().toISOString() });
  if (!w || !w.ok) throw new Error("keep_write_failed");
  return new Set(list);
}

async function enquiryRowsWhere(filter, select, cap) {
  const pageSize = 1000;
  const rows = [];
  let total = null;
  while (rows.length < cap) {
    const url =
      `${sbBase()}/rest/v1/sc_enquiries?select=${select}${filter}` +
      `&order=id.asc&limit=${Math.min(pageSize, cap - rows.length)}&offset=${rows.length}`;
    const res = await fetch(url, { headers: sbHeaders({ Prefer: "count=exact" }) });
    if (!res.ok) {
      const error = await res.text().catch(() => "");
      throw new Error(`Supabase enquiries select failed (${res.status}): ${error}`);
    }
    const m = /\/(\d+)\s*$/.exec((res.headers && res.headers.get && res.headers.get("content-range")) || "");
    if (m) total = Number(m[1]);
    const page = await res.json();
    if (!Array.isArray(page) || page.length === 0) break;
    rows.push(...page);
    if (total !== null && rows.length >= total) break;
  }
  return { rows, total, complete: total !== null && rows.length >= total };
}

/**
 * Delete the saved enquiries whose person has sent no enquiry for `days` days,
 * apart from any the admin chose to keep. Returns counts only: nothing personal
 * leaves this function.
 *
 * Safe by default: it deletes only when called with `dryRun: false`; anything
 * else just counts. If the recent enquiries can't all be read, it deletes nothing
 * (an incomplete list could let it delete someone who is still in touch). Every
 * DELETE also carries `created_at < cutoff`, so a row from inside the retention
 * window can never be deleted, whatever the id list says. Capped per run;
 * anything over the cap goes the next night.
 *
 * @param {{ now?: number, days?: number, dryRun?: boolean, cap?: number }} [opts]
 */
async function sbPurgeOldEnquiries(opts) {
  opts = opts || {};
  const live = opts.dryRun === false;
  const days = opts.days || ENQUIRY_RETENTION_DAYS;
  const now = opts.now || Date.now();
  const cap = opts.cap || 5000;
  const cutoff = new Date(now - days * 86400000).toISOString();
  const c = encodeURIComponent(cutoff);

  const recent = await enquiryRowsWhere(`&created_at=gte.${c}`, "email,phone", 50000);
  if (!recent.complete) {
    throw new Error(
      `recent enquiries could not all be read (${recent.rows.length} of ${recent.total === null ? "an unknown number" : recent.total}), so nothing was deleted`
    );
  }
  const recentKeys = new Set();
  for (const r of recent.rows) for (const k of enquiryContactKeys(r)) recentKeys.add(k);

  // Read before anything is deleted: a keep list that can't be read stops the run.
  const keeps = await readEnquiryKeeps();
  const old = await enquiryRowsWhere(`&created_at=lt.${c}`, "id,email,phone", cap);
  const doomed = [];
  let kept = 0;
  let keptByYou = 0;
  for (const r of old.rows) {
    if (keeps.has(Number(r.id))) keptByYou += 1;
    else if (enquiryContactKeys(r).some((k) => recentKeys.has(k))) kept += 1;
    else if (Number.isSafeInteger(Number(r.id))) doomed.push(Number(r.id));
  }

  let deleted = 0;
  if (live) {
    for (let i = 0; i < doomed.length; i += 100) {
      const ids = doomed.slice(i, i + 100);
      const url =
        `${sbBase()}/rest/v1/sc_enquiries?id=in.(${ids.join(",")})` +
        `&created_at=lt.${c}&select=id`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: sbHeaders({ Prefer: "return=representation" }),
      });
      if (!res.ok) {
        const error = await res.text().catch(() => "");
        const err = new Error(`Supabase enquiries delete failed (${res.status}): ${error}`);
        err.deletedSoFar = deleted;
        throw err;
      }
      const gone = await res.json().catch(() => []);
      deleted += Array.isArray(gone) ? gone.length : 0;
    }
  }
  return {
    days,
    cutoff,
    scanned: old.rows.length,
    eligible: doomed.length,
    deleted,
    keptForLaterContact: kept,
    keptByYou,
    more: !old.complete,
  };
}

/**
 * The daily job: run the purge and record how it went (counts only) where the
 * admin's Health page can see it. A deletion job that silently stops would make
 * the privacy policy untrue, so its last run is always on show.
 */
async function runEnquiryRetention(opts) {
  opts = Object.assign({}, opts);
  const now = opts.now || Date.now();
  if (opts.dryRun === undefined) opts.dryRun = now < Date.parse(ENQUIRY_RETENTION_LIVE_FROM);
  const at = new Date(now).toISOString();
  const mode = { practice: !!opts.dryRun, liveFrom: ENQUIRY_RETENTION_LIVE_FROM };
  let record;
  try {
    record = Object.assign({ at, ok: true }, mode, await sbPurgeOldEnquiries(opts));
  } catch (e) {
    const error = String((e && e.message) || e).slice(0, 300);
    record = Object.assign({ at, ok: false, days: ENQUIRY_RETENTION_DAYS, error }, mode);
    if (e && Number.isFinite(e.deletedSoFar)) record.deleted = e.deletedSoFar;
  }
  const w = await sbJsonWrite(RETENTION_LOG_KEY, record).catch((e) => ({ ok: false, error: e && e.message }));
  if (!w || !w.ok) console.error("sc-enquiry-retention: the run could not be recorded", w && (w.status || w.error));
  return record;
}

/** The last run, for the Health page; null if it has never run. */
async function lastEnquiryRetention() {
  try {
    return await sbJsonRead(RETENTION_LOG_KEY);
  } catch (e) {
    return null;
  }
}

/**
 * The timestamp of the most recent row in a table — "when did this last happen?".
 *
 * Backs the Health page's "quiet since" panel. Health answers *is it configured*;
 * this answers *did it stop*, which is the other half of the same question and the
 * one nothing on the panel could answer before.
 *
 * Never throws (same contract as sbProbeTable — on that page a failure is an answer).
 * Both identifiers are validated before the URL is built, because this is a helper
 * that builds a URL out of names.
 */
async function sbLastTimestamp(table, tsCol, filter) {
  const ident = /^[a-z_][a-z0-9_]*$/;
  if (!ident.test(String(table || "")) || !ident.test(String(tsCol || "")))
    return { ok: false, ts: null, error: "bad identifier" };
  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY)
    return { ok: false, ts: null, error: "not_configured" };
  try {
    const res = await fetch(
      `${sbBase()}/rest/v1/${table}?select=${tsCol}${filter || ""}` +
        `&order=${tsCol}.desc&limit=1`,
      { headers: sbHeaders() }
    );
    if (!res.ok) return { ok: false, ts: null, error: `http_${res.status}` };
    const rows = await res.json();
    return { ok: true, ts: (rows && rows[0] && rows[0][tsCol]) || null, error: null };
  } catch (e) {
    return { ok: false, ts: null, error: "unreachable" };
  }
}

/**
 * Insert one row into sc_errors (the client error log + admin login audit).
 * Retries transient failures (cold Supabase compute / schema-cache reload) with
 * a short backoff so a low-traffic error or login row isn't silently dropped on
 * the first hit. Returns {ok, status, error}.
 */
async function sbInsertError(row) {
  const url = `${sbBase()}/rest/v1/sc_errors`;
  const current = Object.assign({}, row);
  if (!current.props || typeof current.props !== "object") current.props = {};
  let lastStatus = 0;
  let lastError = "";
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: sbHeaders({ Prefer: "return=minimal" }),
        body: JSON.stringify(current),
      });
      if (res.ok) return { ok: true, status: res.status };
      lastStatus = res.status;
      lastError = await res.text().catch(() => "");
      // Self-heal: if the table is missing a column (e.g. it was created from an
      // older schema), keep that value inside props and retry without it — so
      // logging works regardless of the exact table shape, with no data lost.
      const miss = /Could not find the '([^']+)' column/.exec(lastError);
      if (miss && miss[1] && Object.prototype.hasOwnProperty.call(current, miss[1])) {
        const col = miss[1];
        if (col !== "props" && current[col] !== undefined && current[col] !== null) {
          current.props[col] = current[col];
        }
        delete current[col];
        continue; // retry immediately with the offending column removed
      }
      // Other 4xx are permanent — don't waste retries.
      if (res.status < 500 && res.status !== 404) break;
    } catch (e) {
      lastError = e && e.message ? e.message : String(e);
    }
    await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
  }
  return { ok: false, status: lastStatus, error: lastError };
}

// Restrict by row "kind". Admin login attempts share the sc_errors table but use
// dedicated `type`s; this keeps them out of the error views and powers the
// separate "Login attempts" view.
/**
 * Filter by who the error actually belongs to.
 *
 * Browser-extension code throws inside the page and those exceptions reach the
 * log looking like ours. They are flagged client-side (see src/lib/error-report
 * .ts) with `props.thirdParty`, never dropped — so this is the same stance as
 * the bot flag: keep everything, let the admin choose what to look at.
 *
 * "site" is the default because an extension fault is not a fault in the
 * website, and leaving them mixed in means real errors get skimmed past.
 * Filtering here rather than in the browser keeps the totals, the paging and
 * the download all agreeing with each other.
 *
 * Note `->>` yields text, so a JSON boolean true compares as the string
 * "true", and a row without the key is null rather than false.
 *
 * A second kind of outside error is flagged here on the server, at ingest:
 * see isBlockedOutsideScript() below.
 */
function errPartyFilter(party) {
  if (party === "third") return "&props->>thirdParty=eq.true";
  if (party === "site") return "&props->>thirdParty=is.null";
  return ""; // "all"
}

/**
 * Outside scripts that browsers and automated tools routinely refuse to load.
 *
 * Cloudflare adds its Web Analytics counter (static.cloudflareinsights.com) to
 * every page. Ad-blockers, privacy settings and site-checking tools block it,
 * and each block arrived as a "Failed to load script" error: 29 of the 73 in
 * the Dec 2026 export, 28 of them from one automated checker. Nothing a
 * visitor sees depends on that script, so a failure is not a fault in the
 * website.
 *
 * Like extension faults, these are FLAGGED (props.thirdParty), never dropped,
 * so the default "Our website" view hides them and the other views keep them.
 * The flag is set here at ingest rather than in the browser, so it covers both
 * the public site and the admin pages.
 *
 * Deliberately narrow: an exact host, resource errors only. Our own files, the
 * fonts and the APIs must keep counting as the website's own errors. Add a host
 * only when a failure to load it cannot affect what a visitor sees.
 * public/admin/admin.js (looksThirdParty) repeats this rule for the rows logged
 * before it existed: keep the two in step.
 */
const BLOCKED_OUTSIDE_SCRIPT_HOSTS = ["static.cloudflareinsights.com"];

function isBlockedOutsideScript(type, source) {
  if (type !== "resource_error" || !source) return false;
  try {
    const u = new URL(source);
    return u.protocol === "https:" && BLOCKED_OUTSIDE_SCRIPT_HOSTS.includes(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function errKindFilter(kind) {
  if (kind === "logins") return "&type=in.(login_success,login_failed)";
  if (kind === "logins_failed") return "&type=eq.login_failed";
  if (kind === "logins_success") return "&type=eq.login_success";
  if (kind === "errors") return "&type=not.in.(login_success,login_failed)";
  // Enquiries that reached the database but that nobody was emailed about. The
  // contact form logs exactly one of these whenever it falls back to mailto, so
  // this is how the admin can say "N leads arrived and nobody was told" from an
  // exact server-side count.
  //
  // It has to be counted here rather than by filtering a page of rows in the
  // browser: the admin only ever fetches the most recent 200 errors, so once
  // these age past that the client-side count silently returns to zero while the
  // underlying problem is untouched — which is the failure mode that let six
  // real leads sit unanswered for three months.
  if (kind === "unnotified")
    return "&type=eq.form_error&props->>backupStored=eq.true&props->>backupEmailed=eq.false";
  return ""; // all
}

/**
 * Select a page of errors, newest first. `botMode` is "exclude" (default — only
 * human errors), "only" (just bots), or "include" (everything). `kind` filters
 * by row type ("errors" excludes login rows; "logins"/"logins_failed"/
 * "logins_success" select them). Uses PostgREST's exact count so the admin can
 * paginate. Returns { rows, total }.
 *
 * `sinceId` (optional) returns only rows newer than that id, which is what the
 * admin's "download the error log" export uses to skip everything already
 * downloaded. It is a caller-supplied number landing in a PostgREST filter, so
 * it is coerced and range-checked here rather than trusted: anything that is
 * not a non-negative safe integer is dropped, never interpolated.
 */
async function sbSelectErrors(limit, offset, botMode, kind, sinceId, party) {
  limit = limit || 10;
  offset = offset || 0;
  let botFilter = "";
  if (botMode === "only") botFilter = "&is_bot=eq.true";
  else if (botMode !== "include") botFilter = "&is_bot=eq.false"; // default = exclude bots
  let sinceFilter = "";
  // Null, undefined and "" all mean "no watermark" and must add no filter at
  // all. They need naming explicitly, because Number(null) and Number("") are
  // both 0 — which passes an is-a-safe-integer test and would silently append
  // `&id=gt.0` on every ordinary page load.
  if (sinceId !== null && sinceId !== undefined && sinceId !== "") {
    const sid = Number(sinceId);
    if (Number.isSafeInteger(sid) && sid >= 0) sinceFilter = `&id=gt.${sid}`;
  }
  const url =
    `${sbBase()}/rest/v1/sc_errors?select=*` +
    `${botFilter}${sinceFilter}${errPartyFilter(party)}${errKindFilter(kind)}` +
    `&order=ts.desc&limit=${limit}&offset=${offset}`;
  const res = await fetch(url, {
    headers: sbHeaders({ Prefer: "count=exact", Range: `${offset}-${offset + limit - 1}` }),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    throw new Error(`Supabase errors select failed (${res.status}): ${error}`);
  }
  const rows = await res.json();
  let total = rows.length;
  const cr = res.headers.get("content-range");
  if (cr && cr.includes("/")) {
    const n = parseInt(cr.split("/")[1], 10);
    if (Number.isFinite(n)) total = n;
  }
  return { rows, total };
}

/**
 * Exact count of error rows since `sinceIso` (HEAD request, no body fetched).
 * Honours the same botMode as sbSelectErrors. Returns a number (0 on failure).
 */
async function sbCountErrors(sinceIso, botMode, kind, party) {
  let botFilter = "";
  if (botMode === "only") botFilter = "&is_bot=eq.true";
  else if (botMode !== "include") botFilter = "&is_bot=eq.false";
  const since = sinceIso ? `&ts=gte.${encodeURIComponent(sinceIso)}` : "";
  const url =
    `${sbBase()}/rest/v1/sc_errors?select=id${since}${botFilter}` +
    `${errPartyFilter(party)}${errKindFilter(kind)}`;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      headers: sbHeaders({ Prefer: "count=exact", Range: "0-0" }),
    });
    const cr = res.headers.get("content-range");
    if (cr && cr.includes("/")) {
      const n = parseInt(cr.split("/")[1], 10);
      if (Number.isFinite(n)) return n;
    }
  } catch {
    /* best-effort KPI only */
  }
  return 0;
}

/**
 * Just the timestamp + type of every error since `sinceIso`, oldest first.
 *
 * Two columns, not `select=*`: this feeds a per-day chart, and the stack traces,
 * breadcrumbs and prop bags in a full row are several kilobytes each that the chart
 * would download and discard. Honours the same bot/party/kind filters as the list so
 * the trend and the table can never disagree about what they are counting.
 */
async function sbSelectErrorTrend(sinceIso, botMode, kind, party, cap) {
  cap = cap || 5000;
  let botFilter = "";
  if (botMode === "only") botFilter = "&is_bot=eq.true";
  else if (botMode !== "include") botFilter = "&is_bot=eq.false";
  const pageSize = 1000;
  let offset = 0;
  const all = [];
  while (true) {
    const url =
      `${sbBase()}/rest/v1/sc_errors?select=ts,type,severity` +
      `&ts=gte.${encodeURIComponent(sinceIso)}${botFilter}` +
      `${errPartyFilter(party)}${errKindFilter(kind)}` +
      `&order=ts.asc&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) {
      const error = await res.text().catch(() => "");
      throw new Error(`Supabase error trend select failed (${res.status}): ${error}`);
    }
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < pageSize || all.length >= cap) break;
    offset += pageSize;
  }
  return all;
}

/**
 * Does a table exist and answer? A HEAD asking only for an exact count — the
 * cheapest question PostgREST will take, with no rows returned.
 *
 * Never throws. This backs the admin's Health page, where a failure IS the answer
 * and must be reported rather than swallowed: `sc_projects` not existing is
 * precisely why the Projects editor silently does nothing today.
 *
 * The table name is checked against a strict identifier pattern before it reaches
 * the URL. Callers only ever pass literals, but this is a path that builds a URL
 * from a name, and the rule in this file is that such a name is validated first.
 *
 * @returns {Promise<{ok:boolean,status:number,count:(number|null),error:(string|null)}>}
 */
async function sbProbeTable(table) {
  if (!/^[a-z_][a-z0-9_]*$/.test(String(table || "")))
    return { ok: false, status: 0, count: null, error: "bad table name" };
  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY)
    return { ok: false, status: 0, count: null, error: "not_configured" };
  try {
    const res = await fetch(`${sbBase()}/rest/v1/${table}?select=*`, {
      method: "HEAD",
      headers: sbHeaders({ Prefer: "count=exact", Range: "0-0" }),
    });
    let count = null;
    const cr = res.headers.get("content-range");
    if (cr && cr.includes("/")) {
      const n = parseInt(cr.split("/")[1], 10);
      if (Number.isFinite(n)) count = n;
    }
    // A HEAD carries no body, so PostgREST's message is not available — the status
    // is the diagnosis. 404 means the table is not there.
    return {
      ok: res.ok,
      status: res.status,
      count,
      error: res.ok ? null : res.status === 404 ? "missing" : `http_${res.status}`,
    };
  } catch (e) {
    return { ok: false, status: 0, count: null, error: "unreachable" };
  }
}

/**
 * Does the project-media bucket exist and answer?
 *
 * ONE non-recursive list asking for at most one object — deliberately NOT
 * sbStorageList(), which walks into every sub-folder and would turn a health check
 * into a full crawl of every photo in the bucket.
 *
 * @returns {Promise<{ok:boolean,bucket:(string|null),error:(string|null)}>}
 */
async function sbProbeStorage() {
  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY)
    return { ok: false, bucket: null, error: "not_configured" };
  const bucket = sbBucket();
  try {
    const res = await fetch(`${sbStorageBase()}/object/list/${bucket}`, {
      method: "POST",
      headers: sbHeaders(),
      body: JSON.stringify({ prefix: "", limit: 1, offset: 0 }),
    });
    return {
      ok: res.ok,
      bucket,
      error: res.ok ? null : res.status === 404 ? "missing" : `http_${res.status}`,
    };
  } catch (e) {
    return { ok: false, bucket, error: "unreachable" };
  }
}

// ---------------------------------------------------------------------------
// Projects CMS — Postgres (sc_projects + sc_project_events)
// ---------------------------------------------------------------------------
// The EDITING store for Sean's case studies. Publishing copies the content and
// images into the git repo, so nothing here is ever read by the public site.

/**
 * The one true slug shape, kept identical to serverlib/cms.js's `slug` regex.
 * Duplicated (not imported) on purpose: cms.js pulls in zod, and this file is
 * deliberately dependency-free. It exists so that every helper which puts a
 * slug into a URL can prove the slug is safe FIRST — see sbDeleteProject.
 */
const PROJECT_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isProjectSlug(v) {
  return typeof v === "string" && PROJECT_SLUG_RE.test(v);
}

/**
 * Select a page of projects in Sean's running order. Returns { rows, total }.
 *
 * `select=*` rather than a column list: the list view needs the summary columns
 * AND `content` (the caller derives the image count from content.images), which
 * is all but two columns — so naming them buys nothing and would need editing
 * every time the table grows one. Throws on failure, like sbSelectEnquiries.
 */
async function tableSelectProjects(limit, offset) {
  limit = limit || 50;
  offset = offset || 0;
  const url =
    `${sbBase()}/rest/v1/sc_projects?select=*` +
    `&order=sort_order.asc.nullslast,updated_at.desc` +
    `&limit=${limit}&offset=${offset}`;
  const res = await fetch(url, {
    headers: sbHeaders({ Prefer: "count=exact", Range: `${offset}-${offset + limit - 1}` }),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    throw new Error(`Supabase projects select failed (${res.status}): ${error}`);
  }
  const rows = await res.json();
  // Content-Range looks like "0-9/123"; the part after "/" is the total.
  let total = rows.length;
  const cr = res.headers.get("content-range");
  if (cr && cr.includes("/")) {
    const n = parseInt(cr.split("/")[1], 10);
    if (Number.isFinite(n)) total = n;
  }
  return { rows, total };
}

/** One project row by slug, or null if there is no such row. Throws on failure. */
async function tableGetProject(slug) {
  const url =
    `${sbBase()}/rest/v1/sc_projects?select=*` +
    `&slug=eq.${encodeURIComponent(slug)}&limit=1`;
  const res = await fetch(url, { headers: sbHeaders() });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    throw new Error(`Supabase project select failed (${res.status}): ${error}`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows[0];
}

/**
 * Insert-or-update one project row (keyed on slug). Returns {ok, status, error}.
 *
 * POST + `resolution=merge-duplicates`, not PUT: PostgREST's PUT replaces the
 * whole row and demands the full primary key in the query string, so a save
 * that omitted a column would blank it. The two Prefer tokens must travel as
 * ONE comma-separated value — a second `Prefer` key would just overwrite the
 * first in the headers object.
 */
async function tableUpsertProject(row) {
  const url = `${sbBase()}/rest/v1/sc_projects?on_conflict=slug`;
  const res = await fetch(url, {
    method: "POST",
    headers: sbHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error };
  }
  return { ok: true, status: res.status };
}

/**
 * Delete one project row. Returns {ok, status, error, deleted} where `deleted`
 * is the number of rows actually removed — so a caller can tell "gone" from
 * "there was nothing there".
 *
 * HAZARD, and the reason for the guard below: PostgREST treats a DELETE with no
 * filter in the query string as "delete every row in this table". There is no
 * confirmation and no undo. So the slug is validated against the strict slug
 * pattern BEFORE the URL is built: an empty string, undefined, or a value
 * carrying `&`/`?` can never reach the wire as a missing or broken filter.
 */
async function tableDeleteProject(slug) {
  if (!isProjectSlug(slug)) return { ok: false, status: 0, error: "bad slug", deleted: 0 };
  const url = `${sbBase()}/rest/v1/sc_projects?slug=eq.${encodeURIComponent(slug)}`;
  const res = await fetch(url, {
    method: "DELETE",
    // return=representation so the response body is the rows that went, which
    // is the only way to distinguish "deleted 1" from "matched 0" (both 200).
    headers: sbHeaders({ Prefer: "return=representation" }),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error, deleted: 0 };
  }
  const rows = await res.json().catch(() => []);
  return { ok: true, status: res.status, deleted: Array.isArray(rows) ? rows.length : 0 };
}

/**
 * Write Sean's running order: each slug's sort_order becomes its array index.
 * Returns {ok, updated} (plus {status, error} when a row failed).
 *
 * Same unfiltered-write hazard as sbDeleteProject — an unfiltered PATCH would
 * renumber the ENTIRE table — so every slug is validated before any request is
 * sent, and the whole call is refused if one is bad rather than half-applied.
 * These are separate requests, not a transaction: if one fails mid-list the
 * earlier rows keep their new numbers. That is safe because the operation is
 * idempotent — the caller can simply send the same order again.
 */
async function tableSetProjectOrder(slugs) {
  if (!Array.isArray(slugs) || !slugs.length) return { ok: false, updated: 0, error: "no slugs" };
  for (const s of slugs) {
    if (!isProjectSlug(s)) return { ok: false, updated: 0, error: "bad slug" };
  }
  let updated = 0;
  for (let i = 0; i < slugs.length; i++) {
    const url = `${sbBase()}/rest/v1/sc_projects?slug=eq.${encodeURIComponent(slugs[i])}`;
    const res = await fetch(url, {
      method: "PATCH",
      headers: sbHeaders({ Prefer: "return=minimal" }),
      body: JSON.stringify({ sort_order: i }),
    });
    if (!res.ok) {
      const error = await res.text().catch(() => "");
      return { ok: false, status: res.status, error, updated };
    }
    updated++;
  }
  return { ok: true, updated };
}

/**
 * Append one row to the sc_project_events audit trail. Returns {ok, status,
 * error}. Modelled on sbInsertEnquiry: publishing and deleting both change the
 * live website, so every attempt is recorded whether it succeeded or not.
 *
 * The payload is assembled from the known columns only, so a stray field from a
 * caller can't 400 the insert and lose the trail. `actor` must come from
 * process.env.SC_ADMIN_USER server-side — the session token carries only {exp},
 * and a username from the request body would be attacker-chosen.
 */
async function tableInsertProjectEvent(row) {
  const src = row || {};
  const detail = src.detail === undefined || src.detail === null ? null : String(src.detail);
  const payload = {
    slug: src.slug || null,
    action: src.action || null,
    outcome: src.outcome || null,
    // A refusal detail can be a whole list of validation problems; cap it so one
    // bad save can't write a huge audit row.
    detail: detail === null ? null : detail.slice(0, 4000),
    commit_sha: src.commit_sha || null,
    actor: src.actor || null,
    ip_hash: src.ip_hash || null,
  };
  const url = `${sbBase()}/rest/v1/sc_project_events`;
  const res = await fetch(url, {
    method: "POST",
    headers: sbHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error };
  }
  return { ok: true, status: res.status };
}

// ---------------------------------------------------------------------------
// Projects CMS — Supabase Storage (private `project-media` bucket)
// ---------------------------------------------------------------------------
// Staging area for uploaded photos while Sean works. Publishing downloads them
// from here and commits them to the repo, so the bucket is a workbench, not a
// CDN — the admin previews through short-lived signed URLs.

function sbBucket() {
  return process.env.SC_PROJECT_MEDIA_BUCKET || "project-media";
}

// sbBase() already strips a trailing /rest/v1, so this is the Storage root.
function sbStorageBase() {
  return `${sbBase()}/storage/v1`;
}

// Keys are "<slug>/<file>". encodeURI, never encodeURIComponent: the latter
// would escape the "/" and create one oddly-named object instead of a file
// inside the slug's folder.
function sbStorageKeyPath(key) {
  return encodeURI(String(key || "").replace(/^\/+/, ""));
}

/**
 * Upload one object. Returns {ok, status, error, key}.
 *
 * Two things to note. (1) sbHeaders() defaults Content-Type to
 * application/json; for a binary upload that lie is stored as the object's own
 * content type and served back later, so it MUST be overridden here. (2) The
 * body is the raw Buffer — JSON.stringify()ing it would store a JSON rendering
 * of the byte array, not an image.
 */
async function sbStorageUpload(key, bytes, contentType) {
  await ensureBucket();
  const url = `${sbStorageBase()}/object/${sbBucket()}/${sbStorageKeyPath(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: sbHeaders({
      "Content-Type": contentType || "application/octet-stream",
      // Re-uploading the same key is a correction, not an error: fixing a photo
      // or republishing reuses "<slug>/<file>", so upsert keeps it idempotent.
      "x-upsert": "true",
      "cache-control": "max-age=3600",
    }),
    body: bytes,
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error, key };
  }
  return { ok: true, status: res.status, key };
}

/**
 * Download one staged object as a Buffer. Throws on failure — publishing must
 * abort rather than commit a project with a missing image.
 */
async function sbStorageDownload(key) {
  const url = `${sbStorageBase()}/object/authenticated/${sbBucket()}/${sbStorageKeyPath(key)}`;
  const res = await fetch(url, { headers: sbHeaders() });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    throw new Error(`Supabase storage download failed (${res.status}): ${error}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Every object key under `prefix` (e.g. a slug's folder). Returns an array of
 * FULL keys, ready to pass to sbStorageDeleteMany or sbStorageDownload. Throws
 * on failure.
 *
 * Two traps the loops below exist to avoid:
 *  1. Listing is NON-recursive, and each returned `name` is relative to the
 *     prefix — not a full key. Entries with `id: null` are sub-folders, not
 *     objects. Returning `name` as-is would point every later download or
 *     delete at the bucket root, where it silently matches nothing.
 *  2. Listing is PAGINATED. Without looping on `offset` until a short page
 *     arrives, anything past the first page is invisible here — which for a
 *     delete means orphaned files left behind in the bucket for ever.
 */
async function sbStorageList(prefix) {
  await ensureBucket();
  const url = `${sbStorageBase()}/object/list/${sbBucket()}`;
  const pageSize = 100;
  const out = [];
  const queue = [String(prefix || "").replace(/^\/+/, "").replace(/\/+$/, "")];
  const seen = Object.create(null); // a folder is only ever walked once
  while (queue.length) {
    const dir = queue.shift();
    if (seen[dir]) continue;
    seen[dir] = true;
    let offset = 0;
    while (true) {
      const res = await fetch(url, {
        method: "POST",
        headers: sbHeaders(),
        body: JSON.stringify({
          prefix: dir,
          limit: pageSize,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
      });
      if (!res.ok) {
        const error = await res.text().catch(() => "");
        throw new Error(`Supabase storage list failed (${res.status}): ${error}`);
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) break;
      for (const row of rows) {
        const name = row && row.name ? String(row.name) : "";
        if (!name) continue;
        const full = dir ? `${dir}/${name}` : name;
        if (!row.id) queue.push(full); // id === null => sub-folder, walk into it
        else out.push(full);
      }
      if (rows.length < pageSize) break; // a short page is the last page
      offset += pageSize;
    }
  }
  return out;
}

/**
 * Delete objects by exact key. Returns {ok, deleted, error}.
 *
 * TRAP: despite the request field being called `prefixes`, Storage matches each
 * entry as an EXACT object key — it is not a wildcard. "my-slug/" deletes
 * nothing at all and still answers 200, so a caller clearing a folder must
 * sbStorageList() first and pass the full keys. The length comparison below is
 * what turns a silent partial delete into a reported one.
 */
async function sbStorageDeleteMany(keys) {
  const list = Array.isArray(keys) ? keys.filter((k) => typeof k === "string" && k) : [];
  if (!list.length) return { ok: true, deleted: 0 };
  const res = await fetch(`${sbStorageBase()}/object/${sbBucket()}`, {
    method: "DELETE",
    headers: sbHeaders(),
    body: JSON.stringify({ prefixes: list }),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, deleted: 0, error };
  }
  const rows = await res.json().catch(() => []);
  const deleted = Array.isArray(rows) ? rows.length : 0;
  if (deleted !== list.length) {
    return { ok: false, deleted, error: `deleted ${deleted} of ${list.length} objects` };
  }
  return { ok: true, deleted };
}

/**
 * A short-lived signed URL for previewing a staged image, or null. The bucket is
 * private, so this is the only way the admin page can show an unpublished photo.
 *
 * Never throws: a preview that can't be signed must degrade to a missing
 * thumbnail, not break the whole editor screen. The API's `signedURL` comes back
 * as a path relative to the Storage root, so it is made absolute here.
 */
async function sbStorageSignedUrl(key, expiresIn) {
  const ttl = Number.isFinite(expiresIn) && expiresIn > 0 ? Math.floor(expiresIn) : 3600;
  try {
    const url = `${sbStorageBase()}/object/sign/${sbBucket()}/${sbStorageKeyPath(key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: sbHeaders(),
      body: JSON.stringify({ expiresIn: ttl }),
    });
    if (!res.ok) return null;
    const body = await res.json();
    const rel = body && body.signedURL ? String(body.signedURL) : "";
    if (!rel) return null;
    return `${sbStorageBase()}${rel.charAt(0) === "/" ? "" : "/"}${rel}`;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Projects CMS — the file store (used when the sc_projects tables don't exist)
// ---------------------------------------------------------------------------
// So the CMS works with nothing to set up: the same rows, kept as small JSON files
// in the private project-media bucket, which is made on first use with the
// service-role key Vercel already has. Same idea as WV Roofing's snapshot mode
// (serverlib/wvroofing/supabase.js). Keys live under "_cms/", which can never
// collide with a project's photo folder: a slug has no underscore.
//
//   _cms/projects/<slug>.json      one row, the same columns as sc_projects
//   _cms/events/<day>/<ts>-<r>.json  the audit trail, write-only
//   _cms/queue/<slug>.json         a publish waiting for the cms-publish workflow
//   _cms/results/<slug>.json       how the last queued publish went
//
// One editor (Sean) at a time is assumed: an upsert is read-merge-write, so two
// saves of the SAME project in the same instant could lose one. Different
// projects never interfere.

const CMS_PREFIX = "_cms";
const PROJECT_STORE_PROBE_MS = 5 * 60 * 1000;
let projectStore = null; // { mode: "table" | "files", at }

/**
 * "table" when sc_projects exists (db/sc_projects.sql was run), else "files".
 * Decided once per instance and rechecked every few minutes. A probe that fails
 * for any other reason is not cached and answers "table", so a Supabase outage
 * still fails loudly exactly as it always did instead of showing an empty list.
 * SC_PROJECTS_STORE=table|files forces it.
 */
async function projectStoreMode() {
  const forced = String(process.env.SC_PROJECTS_STORE || "").trim();
  if (forced === "table" || forced === "files") return forced;
  if (projectStore && Date.now() - projectStore.at < PROJECT_STORE_PROBE_MS) return projectStore.mode;
  const probe = await sbProbeTable("sc_projects");
  if (probe.ok || probe.status === 404) {
    projectStore = { mode: probe.ok ? "table" : "files", at: Date.now() };
    return projectStore.mode;
  }
  return "table";
}

let bucketReady = null;

/**
 * Make the private bucket the first time it's needed (once per instance). Safe
 * when db/sc_projects.sql already made it: GET answers 200 and nothing happens.
 */
function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      const bucket = sbBucket();
      const got = await fetch(`${sbStorageBase()}/bucket/${encodeURIComponent(bucket)}`, { headers: sbHeaders() });
      if (got.ok) return;
      const made = await fetch(`${sbStorageBase()}/bucket`, {
        method: "POST",
        headers: sbHeaders(),
        // Private: every read needs the service key or a signed link. 5 MB is far
        // above the 1.2 MB photo limit and the few-KB rows.
        body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 5 * 1024 * 1024 }),
      });
      if (made.ok) return;
      const text = await made.text().catch(() => "");
      if (made.status === 409 || /duplicate|already exists/i.test(text)) return;
      throw new Error(`Supabase storage bucket could not be made (${made.status})`);
    })().catch((err) => {
      bucketReady = null;
      throw err;
    });
  }
  return bucketReady;
}

/**
 * Read one JSON object, or null when it does not exist. Throws on anything else.
 *
 * The cacheNonce matters: Supabase's CDN caches downloads, private ones included,
 * and served WV Roofing a replaced file's OLD copy (2026-10-16). A unique query
 * string is Supabase's documented way to read from storage itself.
 */
async function sbJsonRead(key) {
  await ensureBucket();
  const nonce = crypto.randomBytes(9).toString("hex");
  const url = `${sbStorageBase()}/object/authenticated/${sbBucket()}/${sbStorageKeyPath(key)}?cacheNonce=${nonce}`;
  const res = await fetch(url, { headers: sbHeaders() });
  if (res.ok) return JSON.parse(Buffer.from(await res.arrayBuffer()).toString("utf8"));
  const text = await res.text().catch(() => "");
  // Storage answers most errors 400 with the real code inside. Only a definite
  // "object not found" means missing — never a missing BUCKET, which must not
  // read as "no data".
  let j = null;
  try {
    j = JSON.parse(text);
  } catch {
    j = null;
  }
  const code = String((j && (j.error || j.code)) || "");
  const status = String((j && j.statusCode) || res.status);
  const msg = String((j && j.message) || "");
  if (!/bucket/i.test(code + msg) && (status === "404" || /not.?found|NoSuchKey/i.test(code + " " + msg))) return null;
  throw new Error(`Supabase storage read failed (${res.status})`);
}

/** Write one JSON object (replacing it). Returns {ok, status, error}. */
async function sbJsonWrite(key, value, opts) {
  await ensureBucket();
  const res = await fetch(`${sbStorageBase()}/object/${sbBucket()}/${sbStorageKeyPath(key)}`, {
    method: "POST",
    headers: sbHeaders({
      "Content-Type": "application/json",
      "x-upsert": opts && opts.create ? "false" : "true",
      "cache-control": "no-cache",
    }),
    body: JSON.stringify(value),
  });
  if (!res.ok) {
    const error = await res.text().catch(() => "");
    return { ok: false, status: res.status, error };
  }
  return { ok: true, status: res.status };
}

/** Every JSON object directly under a folder, read in parallel: [{ key, value }]. */
async function sbJsonReadAll(prefix) {
  const keys = (await sbStorageList(prefix)).filter((k) => k.endsWith(".json"));
  const out = [];
  for (let i = 0; i < keys.length; i += 8) {
    const batch = await Promise.all(keys.slice(i, i + 8).map(async (key) => ({ key, value: await sbJsonRead(key) })));
    for (const b of batch) if (b.value && typeof b.value === "object") out.push(b);
  }
  return out;
}

function projectFileKey(slug) {
  return `${CMS_PREFIX}/projects/${slug}.json`;
}

async function filesSelectProjects(limit, offset) {
  limit = limit || 50;
  offset = offset || 0;
  const rows = (await sbJsonReadAll(`${CMS_PREFIX}/projects`)).map((r) => r.value).filter((r) => isProjectSlug(r.slug));
  // The table's order: sort_order ascending, nulls last, then most recently edited.
  rows.sort((a, b) => {
    const sa = Number.isFinite(a.sort_order) ? a.sort_order : Infinity;
    const sb = Number.isFinite(b.sort_order) ? b.sort_order : Infinity;
    if (sa !== sb) return sa - sb;
    return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
  });
  return { rows: rows.slice(offset, offset + limit), total: rows.length };
}

async function filesGetProject(slug) {
  if (!isProjectSlug(slug)) return null;
  return sbJsonRead(projectFileKey(slug));
}

/** Merge into the stored row, like the table's merge-duplicates upsert. */
async function filesUpsertProject(row) {
  const slug = row && row.slug;
  if (!isProjectSlug(slug)) return { ok: false, status: 400, error: "bad slug" };
  let existing;
  try {
    existing = await sbJsonRead(projectFileKey(slug));
  } catch (e) {
    return { ok: false, status: 502, error: e.message };
  }
  const now = new Date().toISOString();
  const base = existing || {
    slug,
    status: "draft",
    content: null,
    sort_order: null,
    published_at: null,
    last_publish_sha: null,
    updated_by: null,
    created_at: now,
  };
  const next = Object.assign({}, base, row, { slug, created_at: base.created_at || now, updated_at: now });
  // The table refuses a row with no content (content jsonb not null); so does this.
  if (!next.content || typeof next.content !== "object") return { ok: false, status: 400, error: "content required" };
  return sbJsonWrite(projectFileKey(slug), next);
}

async function filesDeleteProject(slug) {
  if (!isProjectSlug(slug)) return { ok: false, status: 0, error: "bad slug", deleted: 0 };
  let existing;
  try {
    existing = await sbJsonRead(projectFileKey(slug));
  } catch (e) {
    return { ok: false, status: 502, error: e.message, deleted: 0 };
  }
  if (!existing) return { ok: true, status: 200, deleted: 0 };
  const del = await sbStorageDeleteMany([projectFileKey(slug)]);
  return del.ok ? { ok: true, status: 200, deleted: 1 } : { ok: false, status: 502, error: del.error, deleted: 0 };
}

async function filesSetProjectOrder(slugs) {
  if (!Array.isArray(slugs) || !slugs.length) return { ok: false, updated: 0, error: "no slugs" };
  for (const s of slugs) {
    if (!isProjectSlug(s)) return { ok: false, updated: 0, error: "bad slug" };
  }
  let updated = 0;
  for (let i = 0; i < slugs.length; i++) {
    let row;
    try {
      row = await sbJsonRead(projectFileKey(slugs[i]));
    } catch (e) {
      return { ok: false, status: 502, error: e.message, updated };
    }
    if (row) {
      // sort_order only: updated_at stays, as the table's PATCH leaves it (the
      // trigger would touch it there; "last edited" should mean the words).
      const w = await sbJsonWrite(projectFileKey(slugs[i]), Object.assign({}, row, { sort_order: i }));
      if (!w.ok) return { ok: false, status: w.status, error: w.error, updated };
    }
    updated++;
  }
  return { ok: true, updated };
}

async function filesInsertProjectEvent(row) {
  const src = row || {};
  const detail = src.detail === undefined || src.detail === null ? null : String(src.detail);
  const ts = new Date().toISOString();
  const payload = {
    ts,
    slug: src.slug || null,
    action: src.action || null,
    outcome: src.outcome || null,
    detail: detail === null ? null : detail.slice(0, 4000),
    commit_sha: src.commit_sha || null,
    actor: src.actor || null,
    ip_hash: src.ip_hash || null,
  };
  const key = `${CMS_PREFIX}/events/${ts.slice(0, 10)}/${ts.replace(/[:.]/g, "-")}-${crypto.randomBytes(4).toString("hex")}.json`;
  return sbJsonWrite(key, payload, { create: true });
}

/* The six project helpers the API calls: the table when it exists, else files. */
async function sbSelectProjects(limit, offset) {
  return (await projectStoreMode()) === "files" ? filesSelectProjects(limit, offset) : tableSelectProjects(limit, offset);
}
async function sbGetProject(slug) {
  return (await projectStoreMode()) === "files" ? filesGetProject(slug) : tableGetProject(slug);
}
async function sbUpsertProject(row) {
  return (await projectStoreMode()) === "files" ? filesUpsertProject(row) : tableUpsertProject(row);
}
async function sbDeleteProject(slug) {
  return (await projectStoreMode()) === "files" ? filesDeleteProject(slug) : tableDeleteProject(slug);
}
async function sbSetProjectOrder(slugs) {
  return (await projectStoreMode()) === "files" ? filesSetProjectOrder(slugs) : tableSetProjectOrder(slugs);
}
async function sbInsertProjectEvent(row) {
  return (await projectStoreMode()) === "files" ? filesInsertProjectEvent(row) : tableInsertProjectEvent(row);
}

/* ---- The publish queue (both modes: it is always files) ---- */

function queueKey(slug) {
  return `${CMS_PREFIX}/queue/${slug}.json`;
}
function resultKey(slug) {
  return `${CMS_PREFIX}/results/${slug}.json`;
}

/**
 * Ask for an action on a project. One entry per slug: a newer request replaces an
 * older one that hasn't run yet (Publish then Delete means Delete).
 */
async function cmsQueuePut(entry) {
  if (!isProjectSlug(entry && entry.slug)) return { ok: false, status: 400, error: "bad slug" };
  return sbJsonWrite(queueKey(entry.slug), entry);
}
async function cmsQueueGet(slug) {
  return isProjectSlug(slug) ? sbJsonRead(queueKey(slug)) : null;
}
async function cmsQueueAll() {
  return (await sbJsonReadAll(`${CMS_PREFIX}/queue`)).map((r) => r.value).filter((v) => isProjectSlug(v.slug));
}
async function cmsQueueRemove(slug) {
  if (!isProjectSlug(slug)) return { ok: false, deleted: 0, error: "bad slug" };
  return sbStorageDeleteMany([queueKey(slug)]);
}
async function cmsResultPut(slug, value) {
  if (!isProjectSlug(slug)) return { ok: false, status: 400, error: "bad slug" };
  return sbJsonWrite(resultKey(slug), value);
}
async function cmsResultsAll() {
  return (await sbJsonReadAll(`${CMS_PREFIX}/results`)).map((r) => r.value).filter((v) => isProjectSlug(v.slug));
}

module.exports = {
  ALLOWED_ORIGINS,
  applyCors,
  isAllowedOrigin,
  readJsonBody,
  createSession,
  verifySession,
  parseCookies,
  sessionCookie,
  clearCookie,
  requireSession,
  SESSION_COOKIE,
  clientIp,
  trustedClientIp,
  getGeo,
  visitorHash,
  sanitizeProps,
  parseUA,
  classifyChannel,
  aiAssistantName,
  AI_OTHER,
  hostOf,
  sbInsert,
  sbSelectEvents,
  sbInsertEnquiry,
  sbSelectEnquiries,
  sbSelectEnquiriesSince,
  sbPurgeOldEnquiries,
  runEnquiryRetention,
  lastEnquiryRetention,
  enquiryContactKeys,
  ENQUIRY_RETENTION_DAYS,
  ENQUIRY_RETENTION_LIVE_FROM,
  readEnquiryKeeps,
  setEnquiryKeep,
  sbInsertError,
  isBlockedOutsideScript,
  sbSelectErrors,
  sbCountErrors,
  sbSelectErrorTrend,
  sbProbeTable,
  sbProbeStorage,
  sbLastTimestamp,
  // Projects CMS — Postgres
  sbSelectProjects,
  sbGetProject,
  sbUpsertProject,
  sbDeleteProject,
  sbSetProjectOrder,
  sbInsertProjectEvent,
  // Projects CMS — Storage
  sbStorageUpload,
  sbStorageDownload,
  sbStorageList,
  sbStorageDeleteMany,
  sbStorageSignedUrl,
  // Projects CMS — store mode, JSON files, publish queue
  projectStoreMode,
  ensureBucket,
  sbJsonRead,
  sbJsonWrite,
  cmsQueuePut,
  cmsQueueGet,
  cmsQueueAll,
  cmsQueueRemove,
  cmsResultPut,
  cmsResultsAll,
};
