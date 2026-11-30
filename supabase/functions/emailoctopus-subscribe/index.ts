import { createHash } from "node:crypto";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { allow, clientIp } from "../_shared/rateLimit.ts";
import { subscriptionTarget } from "./handler.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const trusted = (req: Request) => {
 const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); const cron = Deno.env.get("CRON_SECRET");
 return Boolean((service && req.headers.get("authorization") === `Bearer ${service}`) || (cron && req.headers.get("x-cron-secret") === cron));
};
export async function handler(req: Request, admin: any, send: typeof fetch = fetch) {
 if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
 if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
 try {
  const payload = await req.json();
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || payload.action !== undefined) return json({ error: "Invalid request" }, 400);
  const isTrusted = trusted(req);
  if (!isTrusted && !await allow(admin, [{ bucket: "eo-subscribe:ip", id: clientIp(req), max: 20, windowMin: 60 }])) return json({ success: true });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  const target = await subscriptionTarget(admin, payload, isTrusted, token);
  if (target.kind === "invalid") return json({ error: "Invalid request" }, 400);
  if (target.kind === "unauthorized") return json({ error: "Sign in required" }, 401);
  if (target.kind === "skip") return json({ success: true });
  const url = Deno.env.get("SUPABASE_URL"); const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (target.kind === "confirm") {
   // Forward the original public network headers, not a service identity, so confirmation limits cannot be bypassed.
   const r = await send(`${url}/functions/v1/newsletter-confirm`, { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": clientIp(req) }, body: JSON.stringify({ action: "request", email: target.email, source: target.source }) });
   await r.text(); return json({ success: true });
  }
  const key = Deno.env.get("EMAILOCTOPUS_API_KEY"); const list = Deno.env.get("EMAILOCTOPUS_LIST_ID");
  if (!key || !list || !service) return json({ error: "Unavailable" }, 503);
  const base = `https://api.emailoctopus.com/lists/${encodeURIComponent(list)}/contacts`;
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
  const fields: Record<string,string> = {};
  if (target.firstName) fields.FirstName = target.firstName;
  if (target.lastName) fields.LastName = target.lastName;
  const r = await send(base, { method: "POST", headers, body: JSON.stringify({ email_address: target.email, fields, tags: target.tags, status: "subscribed" }) });
  const text = await r.text();
  if (r.ok) return json({ success: true });
  if (r.status === 409 || text.includes("MEMBER_EXISTS_WITH_EMAIL_ADDRESS") || text.includes("already")) {
   const id = createHash("md5").update(target.email).digest("hex");
   const update = await send(`${base}/${id}`, { method: "PUT", headers, body: JSON.stringify({ fields, tags: Object.fromEntries(target.tags.map(t => [t,true])) }) });
   await update.text();
   if (update.ok) return json({ success: true });
   console.error("Contact update failed", { status: update.status }); return json({ error: "Subscription unavailable" }, 502);
  }
  console.error("Contact create failed", { status: r.status }); return json({ error: "Subscription unavailable" }, 502);
 } catch { return json({ error: "Subscription unavailable" }, 500); }
}
if (import.meta.main) Deno.serve(req => handler(req, createClient(Deno.env.get("SUPABASE_URL") || "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "")));
