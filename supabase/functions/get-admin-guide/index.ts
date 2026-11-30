import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifiedMember, administrator } from "../_shared/serverContent.ts";
import guide from "./guide.json" with { type: "json" };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "private, no-store" },
});
export async function handler(req: Request, admin: any) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length) return json({ error: "Invalid request" }, 400);
    const user = await verifiedMember(req, admin);
    if (!user) return json({ error: "Sign in required" }, 401);
    if (!await administrator(admin, user.id)) return json({ error: "Administrator required" }, 403);
    return json(guide);
  } catch { return json({ error: "Guide unavailable" }, 500); }
}
if (import.meta.main) Deno.serve(req => {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  return url && key ? handler(req, createClient(url, key)) : Promise.resolve(json({ error: "Unavailable" }, 503));
});