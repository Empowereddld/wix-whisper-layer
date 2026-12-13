import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createPrintHandler } from "./handler.ts";

function caller(request: Request) {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: request.headers.get("Authorization") || "" } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const handler = createPrintHandler({
  authorize: async request => {
    const header = request.headers.get("Authorization") || "";
    if (!header.startsWith("Bearer ") || !header.slice(7)) return "unauthorized";
    const client = caller(request);
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return "unauthorized";
    const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return !role.error && role.data === true ? "admin" : "forbidden";
  },
  configured: () => ({ tokenConfigured: Boolean(Deno.env.get("MIXAM_API_TOKEN")), regionConfigured: Boolean(Deno.env.get("MIXAM_REGION")) }),
  orders: async request => {
    const { data, error } = await caller(request).from("print_orders")
      .select("id,source_order_id,source_system,product_label,mode,status,provider_order_id,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Print orders unavailable");
    return data || [];
  },
}, corsHeaders);

if (import.meta.main) Deno.serve(handler);