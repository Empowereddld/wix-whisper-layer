import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { createSyncHandler, SyncError } from "./handler.ts";
import type { ProductAnswer } from "./productCheck.ts";

const API = "https://product.gelatoapis.com/v3/products";
/** A slow provider must not outlive the function, or the run would stay "running" forever. */
const REQUEST_MS = 10_000;
const BUDGET_MS = 90_000;
const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

/** Reads one product. Only a clear "does not exist" counts as missing; every other failure is "no answer". */
async function askGelato(productUid: string, deadline: number): Promise<ProductAnswer> {
  const key = Deno.env.get("GELATO_API_KEY");
  if (!key) throw new SyncError("provider_auth");
  for (let attempt = 0; attempt < 2 && Date.now() < deadline; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1000));
    try {
      const response = await fetch(`${API}/${encodeURIComponent(productUid)}`, { headers: { "X-API-KEY": key }, signal: AbortSignal.timeout(REQUEST_MS) });
      if (response.ok) return { kind: "found", product: await response.json() };
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403) throw new SyncError("provider_auth");
      if (response.status === 404) return { kind: "missing" };
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) { if (error instanceof SyncError) throw error; }
  }
  return { kind: "no_answer" };
}

const dependencies = (deadline: number): Parameters<typeof createSyncHandler>[0] => ({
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
  siteOptions: async () => {
    const { data, error } = await service().from("merch_variants")
      .select("title,product_uid,merch_products!inner(title),merch_variant_files(page_count)").eq("is_active", true).order("sort_order").order("id");
    if (error) throw new SyncError("save_failed");
    // deno-lint-ignore no-explicit-any
    return (data as any[]).map(row => ({
      name: /default title/i.test(row.title) ? row.merch_products.title : `${row.merch_products.title}: ${row.title}`,
      product_uid: row.product_uid, page_count: row.merch_variant_files?.page_count ?? null,
    }));
  },
  askGelato: productUid => askGelato(productUid, deadline),
  // removed_count stays empty for direct checks; only the retired store sync ever filled it.
  finishRun: async (runId, result) => {
    const { error } = await service().from("gelato_sync_runs").update({ status: result.status, product_count: result.productCount ?? null,
      error_category: result.errorCategory ?? null, finished_at: new Date().toISOString() }).eq("id", runId);
    if (error) throw new SyncError("save_failed");
  },
});

if (import.meta.main) Deno.serve(request => createSyncHandler(dependencies(Date.now() + BUDGET_MS), corsHeaders)(request));
