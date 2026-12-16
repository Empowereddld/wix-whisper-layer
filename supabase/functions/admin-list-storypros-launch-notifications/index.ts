import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "private, no-store" },
});

export async function handler(req: Request, dependencies: { admin?: any } = {}) {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {

    const authorization = req.headers.get("authorization") ?? "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return json({ error: "Unauthorized" }, 401);

    const adminClient = dependencies.admin ?? createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await adminClient.auth.getUser(token);
    if (authError || !user) return json({ error: "Unauthorized" }, 401);

    const { data: roleRow, error: roleError } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) return json({ error: "Unable to verify administrator access" }, 500);
    if (!roleRow) return json({ error: "Administrator access required" }, 403);

    const body = await req.json().catch(() => ({}));
    const offset = Number.isInteger(body?.offset) && body.offset >= 0 ? body.offset : 0;
    const limit = Number.isInteger(body?.limit) ? Math.min(Math.max(body.limit, 1), 100) : 50;
    const { data, count, error } = await adminClient
      .from("storypros_launch_notifications")
      .select("id, name, email, source, consent_text_version, requested_at", { count: "exact" })
      .order("requested_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) return json({ error: "Unable to load launch notification requests" }, 500);
    return json({ success: true, items: data ?? [], total: count ?? 0, offset, limit });
  } catch {
    return json({ error: "Unable to load launch notification requests" }, 500);
  }
}

if (import.meta.main) Deno.serve((req) => handler(req));
