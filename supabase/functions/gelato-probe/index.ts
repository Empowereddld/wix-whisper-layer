// TEMPORARY admin-only check of Gelato order endpoints. Deleted after verification.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
const HOSTS: Record<string, string> = { order: "https://order.gelatoapis.com", ecommerce: "https://ecommerce.gelatoapis.com", shipment: "https://shipment.gelatoapis.com", product: "https://product.gelatoapis.com" };
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const header = req.headers.get("Authorization") || "";
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: header } } });
  const { data } = await client.auth.getUser(header.slice(7));
  const role = data?.user ? await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" }) : null;
  if (!role || role.error || role.data !== true) return new Response("no", { status: 403, headers: corsHeaders });
  const { host, path, method, body } = await req.json();
  const r = await fetch(`${HOSTS[host]}${path}`, { method: method || "GET", headers: { "X-API-KEY": Deno.env.get("GELATO_API_KEY")!, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return new Response(JSON.stringify({ status: r.status, body: (await r.text()).slice(0, 200000) }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
