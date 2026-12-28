// Weekly Google Search Console canonical recheck.
// Inspects key URLs and emails a summary of Google's verdict and declared canonical.
// Public URLs pass only with verdict PASS and an exact preferred HTTPS www canonical.
// The protected Hub URL is informational and excluded from public health totals.
// Triggered by pg_cron (weekly). Requires x-cron-secret header.
import { escapeHtml as escHtml } from "../_shared/html.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const RECIPIENTS = ["hello@empowereddld.com"];
const GSC_PROPERTY = "sc-domain:empowereddld.com";
const PREFERRED_BASE_URL = "https://www.empowereddld.com";

type PageTarget = {
  inspectionUrl: string;
  informational?: boolean;
};

type InspectionResult = PageTarget & {
  verdict?: string;
  coverage?: string;
  userCanonical?: string;
  googleCanonical?: string;
  lastCrawl?: string;
  error?: string;
};

type HealthStatus = "pass" | "mismatch" | "unconfirmed";
type EvaluatedResult = InspectionResult & {
  status: HealthStatus | "informational";
};

const URLS_TO_INSPECT: PageTarget[] = [
  { inspectionUrl: `${PREFERRED_BASE_URL}/` },
  { inspectionUrl: `${PREFERRED_BASE_URL}/resources/blog` },
  { inspectionUrl: `${PREFERRED_BASE_URL}/hub`, informational: true },
  { inspectionUrl: `${PREFERRED_BASE_URL}/storypros` },
  { inspectionUrl: `${PREFERRED_BASE_URL}/contact` },
];

const KNOWN_VERDICTS = new Set(["PASS", "PARTIAL", "FAIL", "NEUTRAL"]);

function assessPublicHealth(result: InspectionResult): HealthStatus {
  if (result.error) return "unconfirmed";
  if (!result.googleCanonical) return "unconfirmed";
  if (!KNOWN_VERDICTS.has(result.verdict ?? "UNKNOWN")) return "unconfirmed";
  if (result.googleCanonical !== result.inspectionUrl) return "mismatch";
  return result.verdict === "PASS" ? "pass" : "unconfirmed";
}

async function inspectUrl(target: PageTarget, lovableKey: string, gscKey: string): Promise<InspectionResult> {
  let res: Response;
  let body: string;

  try {
    res = await fetch(
      "https://connector-gateway.lovable.dev/google_search_console/v1/urlInspection/index:inspect",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": gscKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inspectionUrl: target.inspectionUrl, siteUrl: GSC_PROPERTY }),
      }
    );
    body = await res.text();
  } catch {
    return { ...target, error: "Network request failed" };
  }

  if (!res.ok) {
    return { ...target, error: `HTTP ${res.status}` };
  }

  try {
    const json = JSON.parse(body);
    const idx = json?.inspectionResult?.indexStatusResult ?? {};
    return {
      ...target,
      verdict: typeof idx.verdict === "string" && idx.verdict ? idx.verdict : "UNKNOWN",
      coverage: typeof idx.coverageState === "string" ? idx.coverageState : "",
      userCanonical: typeof idx.userCanonical === "string" ? idx.userCanonical : "",
      googleCanonical: typeof idx.googleCanonical === "string" ? idx.googleCanonical : "",
      lastCrawl: typeof idx.lastCrawlTime === "string" ? idx.lastCrawlTime : "",
    };
  } catch {
    return { ...target, error: "Failed to parse response" };
  }
}

async function sendEmail(subject: string, html: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  if (!key || !lovableKey) throw new Error("Email connection missing");
  const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Empowered DLD <hello@mail.empowereddld.com>",
      to: RECIPIENTS,
      subject,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const gscKey = Deno.env.get("GOOGLE_SEARCH_CONSOLE_API_KEY");
    if (!lovableKey || !gscKey) {
      return new Response(JSON.stringify({ error: "Missing GSC credentials" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results: EvaluatedResult[] = (await Promise.all(
      URLS_TO_INSPECT.map((target) => inspectUrl(target, lovableKey, gscKey))
    )).map((result) => ({
      ...result,
      status: result.informational ? "informational" : assessPublicHealth(result),
    }));

    const publicResults = results.filter((result) => !result.informational);
    const publicPassed = publicResults.filter((result) => result.status === "pass").length;
    const publicMismatched = publicResults.filter((result) => result.status === "mismatch").length;
    const publicUnconfirmed = publicResults.filter((result) => result.status === "unconfirmed").length;
    const publicHealthy = publicResults.length > 0 && publicPassed === publicResults.length;

    const rows = results
      .map((result) => {
        const badge = result.status === "informational"
          ? `<span style="color:#666;font-weight:600;">Informational (protected)</span>`
          : result.status === "pass"
            ? `<span style="color:#1a7f4e;font-weight:600;">PASS ✓</span>`
            : result.status === "mismatch"
              ? `<span style="color:#b3261e;font-weight:600;">Canonical mismatch ⚠</span>`
              : `<span style="color:#9a6700;font-weight:600;">Unconfirmed</span>`;
        const errorDetail = result.error
          ? `<div style="margin-top:4px;font-size:12px;color:#b3261e;">${escHtml(result.error)}</div>`
          : "";

        return `<tr>
          <td style="padding:8px;border-bottom:1px solid #eee;font-size:13px;">${escHtml(result.inspectionUrl)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;font-size:13px;">${escHtml(result.error ? "Unavailable" : result.verdict || "UNKNOWN")}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;font-size:12px;color:#555;">${escHtml(result.googleCanonical || "Not provided")}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${badge}${errorDetail}</td>
        </tr>`;
      })
      .join("");

    const subject = publicHealthy
      ? `GSC recheck: all ${publicResults.length} public URLs PASS ✓`
      : `GSC recheck: ${publicPassed}/${publicResults.length} public URLs PASS, ${publicMismatched} mismatched, ${publicUnconfirmed} unconfirmed`;

    const summary = publicHealthy
      ? `All ${publicResults.length} public URLs have verdict PASS and the exact preferred HTTPS www canonical.`
      : `Public canonical health: ${publicPassed} passed, ${publicMismatched} mismatched, ${publicUnconfirmed} unconfirmed out of ${publicResults.length}. Missing canonicals, errors and non-PASS verdicts are not healthy.`;

    const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#333;background:#F8F5FC;margin:0;">
      <div style="max-width:720px;margin:0 auto;padding:24px;">
        <div style="background:#fff;border-radius:12px;padding:28px;">
          <h1 style="color:#5B2D8E;font-size:20px;margin:0 0 8px;">GSC canonical recheck</h1>
          <p style="margin:0 0 16px;color:#666;font-size:14px;">${new Date().toUTCString()}</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <thead><tr style="background:#F3EDFA;">
              <th style="padding:8px;text-align:left;">URL</th>
              <th style="padding:8px;text-align:left;">Verdict</th>
              <th style="padding:8px;text-align:left;">Google canonical</th>
              <th style="padding:8px;text-align:right;">Status</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p style="margin-top:20px;font-size:13px;color:#666;">
            ${summary} The protected Hub result is informational and excluded from these totals.
          </p>
        </div>
      </div>
    </body></html>`;

    await sendEmail(subject, html);

    return new Response(
      JSON.stringify({
        ok: publicHealthy,
        checked: results.length,
        publicChecked: publicResults.length,
        passed: publicPassed,
        mismatched: publicMismatched,
        unconfirmed: publicUnconfirmed,
        informational: results.length - publicResults.length,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("gsc-canonical-recheck error:", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
