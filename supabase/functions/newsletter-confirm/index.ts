// Footer newsletter opt-in for an address that is already on file (e.g. the
// workshop list). The footer cannot prove inbox ownership, so we email a
// signed, 7-day confirmation link; only clicking it records consent and adds
// the "newsletter" tag. Actions:
//   { action: "request", email }  -> neutral reply; sends the confirmation email
//   { action: "confirm", token }  -> verifies the link, records consent, tags, welcome
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { issueProgramConfirmation, verifyProgramConfirmation } from "../_shared/programConfirmation.ts";
import { verifiedNewsletterConsent } from "../_shared/verifiedConsent.ts";
import { allow, clientIp } from "../_shared/rateLimit.ts";
import { claimPublicEmailLimits } from "../_shared/publicEmailSafety.ts";

const SITE = "https://www.empowereddld.com";
const TTL_S = 7 * 24 * 60 * 60;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const CONSENT_SOURCE = "footer-newsletter-confirmed";
const CONSENT_TEXT = "Footer newsletter form submitted, then confirmed by clicking the emailed confirmation link.";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const b64u = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)));
};

async function mac(payload: string): Promise<string> {
  const secret = Deno.env.get("STORYPROS_DASHBOARD_SECRET");
  if (!secret) throw new Error("signing secret missing");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`newsletter-confirm:${payload}`));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function issue(email: string) {
  const payload = `n1.${b64u(email)}.${Math.floor(Date.now() / 1000) + TTL_S}`;
  return `${payload}.${await mac(payload)}`;
}

export async function verify(raw: unknown): Promise<{ email: string } | { error: string }> {
  if (typeof raw !== "string" || raw.length > 600) return { error: "invalid_token" };
  const p = raw.split(".");
  if (p.length !== 4 || p[0] !== "n1" || !/^\d{9,11}$/.test(p[2])) return { error: "invalid_token" };
  const expected = await mac(`${p[0]}.${p[1]}.${p[2]}`);
  if (expected.length !== p[3].length) return { error: "invalid_token" };
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ p[3].charCodeAt(i);
  if (diff !== 0) return { error: "invalid_token" };
  if (Number(p[2]) < Math.floor(Date.now() / 1000)) return { error: "expired_token" };
  try { return { email: unb64u(p[1]) }; } catch { return { error: "invalid_token" }; }
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey);
  const svc = { Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
  const neutral = () => json({ success: true });

  const esc = (e: string) => e.replace(/[\\%_]/g, (c) => `\\${c}`);
  const isSuppressed = async (email: string) => {
    const { data } = await admin.from("suppressed_emails").select("id").eq("email", email).limit(1);
    return !!data?.length;
  };

  async function tagAndWelcome(email: string, welcome = true) {
    const { data: row } = await admin.from("waitlist").select("name").ilike("email", esc(email)).limit(1).maybeSingle();
    const parts = String(row?.name ?? "").trim().split(/\s+/).filter(Boolean);
    const sub = await fetch(`${url}/functions/v1/emailoctopus-subscribe`, {
      method: "POST", headers: svc,
      body: JSON.stringify({ email, tags: ["newsletter"], first_name: parts[0] ?? "", last_name: parts.slice(1).join(" ") }),
    });
    await sub.text();
    if (!welcome) return;
    const wel = await fetch(`${url}/functions/v1/send-email`, {
      method: "POST", headers: svc,
      body: JSON.stringify({ template: "newsletter_welcome", to: email, data: { name: row?.name ?? "" } }),
    });
    await wel.text();
  }

  async function sendConfirmation(email: string, source = "footer") {
    const program = ["workshop", "educational-app"].includes(source);
    const token = program ? await issueProgramConfirmation(email, source) : await issue(email);
    const link = `${SITE}/newsletter/confirm?token=${encodeURIComponent(token)}`;
    const label = source === "workshop" ? "parent workshop updates" : source === "educational-app" ? "educational program updates" : "Empowered DLD newsletter";
    const html = `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Arial,sans-serif;color:#333;">
      <div style="max-width:560px;margin:0 auto;padding:32px 24px;">
        <p style="font-size:15px;line-height:1.6;">Hi,</p>
        <p style="font-size:15px;line-height:1.6;">Someone asked to subscribe this email address to ${label}. Please confirm it was you.</p>
        <p style="margin:24px 0;"><a href="${link}" style="display:inline-block;background:#5B2D8E;color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:600;">Confirm my subscription</a></p>
        <p style="font-size:13px;line-height:1.6;color:#666;">This link expires in 7 days. If you didn't request this, you can ignore this email and nothing will change.</p>
        <p style="font-size:13px;color:#666;">Empowered DLD</p>
      </div></body></html>`;
    const r = await fetch(`${url}/functions/v1/send-email`, {
      method: "POST", headers: svc,
      body: JSON.stringify({ to: email, subject: "Confirm your Empowered DLD newsletter subscription", html, template_name: "newsletter_confirm" }),
    });
    await r.text();
    if (!r.ok) console.error("newsletter-confirm: send failed", r.status);
  }

  // Footer submission. Order is fixed:
  //  1. do-not-email list always wins (nothing happens)
  //  2. an existing "yes" consent record -> restore tag + welcome
  //  3. otherwise -> confirmation email; consent is recorded only when the link is clicked
  if (body.action === "subscribe" || body.action === "request") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email) || email.length > 254) return json({ error: "A valid email address is required" }, 400);
    const ok = await claimPublicEmailLimits(admin, [
      { bucket: "nl-confirm:ip", id: clientIp(req), max: 5, windowMin: 60 },
      { bucket: "nl-confirm:email", id: email, max: 3, windowMin: 60 * 24 },
      { bucket: "nl-confirm:cooldown", id: email, max: 1, windowMin: 15 },
    ]);
    if (!ok) return json({ error: "Too many requests. Please try again later." }, 429);

    if (await isSuppressed(email)) return neutral();
    const source = typeof body.source === "string" ? body.source : "footer";
    if (!["footer", "workshop", "educational-app"].includes(source)) return neutral();
    const { data: rows } = await admin.from("waitlist").select("id, notes, created_at").ilike("email", esc(email)).limit(1);
    const row = rows?.[0];
    if (!row) return neutral();

    if (source !== "footer") {
      const expected = source === "workshop" ? "Parent Workshop waitlist" : "Educational App waitlist";
      if (row.notes !== expected) return neutral();
      const { data: confirmed } = await admin.from("newsletter_consents").select("id").eq("email", email).eq("source", `${source}-confirmed`).eq("consented", true).limit(1);
      if (confirmed?.length) return neutral();
    } else if (await verifiedNewsletterConsent(admin, email)) return neutral();
    await sendConfirmation(email, source);
    return neutral();
  }

  if (body.action === "confirm") {
    if (!await claimPublicEmailLimits(admin, [{ bucket: "nl-confirm:verify:ip", id: clientIp(req), max: 30, windowMin: 60 }])) {
      return json({ error: "Too many requests. Please try again later." }, 429);
    }
    if (typeof body.token === "string" && body.token.startsWith("p1.")) {
      const v = await verifyProgramConfirmation(body.token);
      if (!v) return json({ error: "invalid_token" }, 400);
      if (await isSuppressed(v.email)) return json({ success: true });
      const { error: consentError } = await admin.from("newsletter_consents").insert({
        email: v.email, consented: true, source: `${v.source}-confirmed`, wording_version: "program-confirm-v1",
        checkbox_text: "Requested program updates and confirmed inbox ownership through the emailed link.",
      });
      if (consentError) return json({ error: "Could not save" }, 500);
      const r = await fetch(`${url}/functions/v1/emailoctopus-subscribe`, {
        method: "POST", headers: svc,
        body: JSON.stringify({ email: v.email, tags: [v.source], confirmation_token: body.token }),
      });
      await r.text();
      return r.ok ? json({ success: true }) : json({ error: "Could not subscribe" }, 502);
    }
    const v = await verify(body.token);
    if ("error" in v) return json({ error: v.error }, 400);
    const email = v.email;

    if (await isSuppressed(email)) return json({ success: true });
    const { data: prior } = await admin.from("newsletter_consents").select("id")
      .eq("email", email).eq("source", CONSENT_SOURCE).eq("consented", true).limit(1);
    if (prior?.length) return json({ success: true, already: true });
    const { error: insErr } = await admin.from("newsletter_consents").insert({
      email, consented: true, source: CONSENT_SOURCE, wording_version: "newsletter-confirm-v1",
      checkbox_text: CONSENT_TEXT, helper_text: null,
    });
    if (insErr) { console.error("newsletter-confirm: consent insert failed", insErr); return json({ error: "Could not save" }, 500); }
    await tagAndWelcome(email);
    return json({ success: true });
  }

  return json({ error: "Invalid action" }, 400);
});
