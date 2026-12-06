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
  lastEnquiryRetention,
} = require("../serverlib/common");

/**
 * Only Vercel's scheduler should start the clean-up: the Bearer CRON_SECRET that
 * Vercel sends when that variable is set, else its "vercel-cron" user agent (the
 * same rule as the other daily jobs). CRON_SECRET is not set on this project, and
 * setting it would also switch WV Roofing's daily job into its write mode, so the
 * user agent is what applies today. Anyone can send that header, which is why the
 * job reads no input, tells the caller nothing, and runs at most once an hour: a
 * forged call can only do, a little early, what the nightly run would do anyway.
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

const JOB = "enquiry-retention";
let lastRetentionRun = 0;

async function retentionTask(req, res) {
  const reply = (status, body) => {
    res.statusCode = status;
    return res.end(JSON.stringify(Object.assign({ job: JOB }, body)));
  };
  if (req.method !== "GET" && req.method !== "POST") return reply(405, { ok: false, error: "method_not_allowed" });
  if (!cronAllowed(req)) return reply(401, { ok: false, error: "unauthorized" });
  if (!process.env.SC_SUPABASE_URL || !process.env.SC_SUPABASE_SERVICE_ROLE_KEY) {
    return reply(500, { ok: false, error: "not_configured" });
  }
  // Once a day is the schedule. The stored record of the last run spaces out runs
  // across every instance (an hour after a good run, 5 minutes after a failed one).
  if (Date.now() - lastRetentionRun < 5 * 60 * 1000) return reply(429, { ok: false, error: "ran_recently" });
  const last = await lastEnquiryRetention();
  const lastAt = last && last.at ? Date.parse(last.at) : NaN;
  if (Number.isFinite(lastAt) && Date.now() - lastAt < (last.ok ? 60 : 5) * 60 * 1000) {
    return reply(429, { ok: false, error: "ran_recently" });
  }
  lastRetentionRun = Date.now();
  const result = await runEnquiryRetention();
  // Counts go to the log and the admin's Health page, never back to the caller.
  console.log("sc-enquiry-retention", JSON.stringify(result));
  return result.ok ? reply(200, { ok: true }) : reply(502, { ok: false, error: "run_failed" });
}

function isRetentionCall(req) {
  const u = new URL(req.url || "/", "http://x");
  // Reached through the vercel.json rewrite: whichever URL the function is
  // shown, the original path or the rewritten one with ?task=retention.
  return u.searchParams.get("task") === "retention" || /^\/api\/sc-enquiry-retention\/?$/.test(u.pathname);
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (isRetentionCall(req)) return retentionTask(req, res);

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
