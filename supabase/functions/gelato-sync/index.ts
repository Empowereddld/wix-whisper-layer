import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { createSyncHandler, SyncError } from "./handler.ts";

const API = "https://ecommerce.gelatoapis.com/v1";
const PAGE = 100;
const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

async function gelato(path: string) {
  const key = Deno.env.get("GELATO_API_KEY");
  if (!key) throw new SyncError("provider_auth");
  let response: Response;
  try { response = await fetch(`${API}${path}`, { headers: { "X-API-KEY": key }, signal: AbortSignal.timeout(20000) }); }
  catch { throw new SyncError("provider_unavailable"); }
  if (response.status === 401 || response.status === 403) throw new SyncError("provider_auth");
  if (!response.ok) throw new SyncError("provider_unavailable");
  try { return await response.json(); } catch { throw new SyncError("provider_unavailable"); }
}

const handler = createSyncHandler({
  authorize: async request => {
    if (authenticateCronRequest(request) === null) return "scheduled";
    const header = request.headers.get("Authorization") || "";
    if (!header.startsWith("Bearer ") || !header.slice(7)) return "unauthorized";
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: header } }, auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return "unauthorized";
    const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return !role.error && role.data === true ? "admin" : "forbidden";
  },
  startRun: async trigger => {
    const db = service();
    const recent = await db.from("gelato_sync_runs").select("id").gte("started_at", new Date(Date.now() - 60_000).toISOString()).limit(1);
    if (recent.error) throw new Error("Sync history unavailable");
    if (recent.data.length) return null;
    const { data, error } = await db.from("gelato_sync_runs").insert({ trigger_source: trigger }).select("id").single();
    if (error) throw new Error("Sync history unavailable");
    return data.id;
  },
  fetchProducts: async () => {
    const stores = await gelato("/stores");
    const products: unknown[] = [];
    for (const store of Array.isArray(stores?.stores) ? stores.stores : []) {
      if (store?.status !== "active" || typeof store.id !== "string" || !/^[0-9a-f-]{36}$/i.test(store.id)) continue;
      for (let offset = 0; offset < PAGE * 20; offset += PAGE) {
        const page = await gelato(`/stores/${store.id}/products?limit=${PAGE}&offset=${offset}`);
        const items = Array.isArray(page?.products) ? page.products : [];
        products.push(...items);
        if (items.length < PAGE) break;
      }
    }
    return products;
  },
  saveProducts: async rows => {
    const db = service();
    const now = new Date().toISOString();
    const saved = await db.from("gelato_products").upsert(rows.map(row => ({ ...row, last_synced_at: now, removed_at: null })), { onConflict: "id" });
    if (saved.error) throw new SyncError("save_failed");
    const removed = await db.from("gelato_products").update({ removed_at: now }).is("removed_at", null)
      .not("id", "in", `(${rows.map(row => row.id).join(",")})`).select("id");
    if (removed.error) throw new SyncError("save_failed");
    return { removed: removed.data.length };
  },
  finishRun: async (runId, result) => {
    await service().from("gelato_sync_runs").update({ status: result.status, product_count: result.productCount ?? null,
      removed_count: result.removedCount ?? null, error_category: result.errorCategory ?? null, finished_at: new Date().toISOString() }).eq("id", runId);
  },
}, corsHeaders);

if (import.meta.main) Deno.serve(handler);
