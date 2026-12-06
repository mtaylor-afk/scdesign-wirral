/**
 * SC Design Wirral — admin enquiries API.
 *
 * Requires a valid admin session. Returns a page of saved form submissions
 * (newest first) from the SC-isolated Supabase `sc_enquiries` table, with an
 * exact total so the admin UI can paginate (10 per page by default).
 *
 * Also the nightly 90-day clean-up (?task=retention, reached as
 * /api/sc-enquiry-retention through a vercel.json rewrite). It lives here
 * because the project is at the Hobby plan's 12-function limit.
 */

const crypto = require("crypto");
const {
  applyCors,
  requireSession,
  sbSelectEnquiries,
  runEnquiryRetention,
} = require("../serverlib/common");

/**
 * Only Vercel's scheduler may start the clean-up: the Bearer CRON_SECRET that
 * Vercel sends when that variable is set, else its "vercel-cron" user agent
 * (the same rule as the other daily jobs). Even a forged call could only delete
 * what the policy already says must go, and runs are spaced out below.
 */
function cronAllowed(req) {
  const secret = process.env.CRON_SECRET || "";
  if (secret) {
    const got = Buffer.from(String(req.headers.authorization || ""));
    const want = Buffer.from("Bearer " + secret);
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  }
  return /^vercel-cron\//i.test(String(req.headers["user-agent"] || ""));
}

let lastRetentionRun = 0;

async function retentionTask(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: "method_not_allowed" }));
  }
  if (!cronAllowed(req)) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ ok: false, error: "unauthorized" }));
  }
  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: "Supabase not configured." }));
  }
  // Once a day is the schedule; anything closer together is not Vercel's.
  if (Date.now() - lastRetentionRun < 10 * 60 * 1000) {
    res.statusCode = 429;
    return res.end(JSON.stringify({ ok: false, error: "ran_recently" }));
  }
  lastRetentionRun = Date.now();
  const result = await runEnquiryRetention();
  console.log("sc-enquiry-retention", JSON.stringify(result));
  if (!result.ok) res.statusCode = 502;
  return res.end(JSON.stringify(result));
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const task = new URL(req.url, "http://x").searchParams.get("task");
  if (task === "retention") return retentionTask(req, res);

  if (applyCors(req, res)) return;

  if (!requireSession(req)) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ ok: false, error: "unauthorized" }));
  }

  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: "Supabase not configured." }));
  }

  const url = new URL(req.url, "http://x");
  let pageSize = parseInt(url.searchParams.get("pageSize"), 10);
  if (!Number.isFinite(pageSize) || pageSize < 1) pageSize = 10;
  if (pageSize > 50) pageSize = 50;
  let page = parseInt(url.searchParams.get("page"), 10);
  if (!Number.isFinite(page) || page < 1) page = 1;

  try {
    const { rows, total } = await sbSelectEnquiries(pageSize, (page - 1) * pageSize);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return res.end(
      JSON.stringify({
        ok: true,
        page,
        pageSize,
        total,
        totalPages,
        rows,
        generatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    console.error("sc-admin-enquiries error", err && err.message);
    res.statusCode = 502;
    return res.end(JSON.stringify({ ok: false, error: "enquiries_failed" }));
  }
};
