import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { createSyncHandler, SyncError } from "./handler.ts";
import { mergeShopRegions } from "./siteCatalogue.ts";

const API = "https://ecommerce.gelatoapis.com/v1";
const PAGE = 100;
// Public storefront read: the same regional prices and photos any shopper can see, so no key is needed.
const SHOP_API = "https://wix-whisper-layer-8yzs2.myshopify.com/api/2025-07/graphql.json";
const REGIONS = ["CA", "US", "GB", "IE", "AU", "NZ"];
const SHOP_QUERY = `query($country: CountryCode!, $after: String) @inContext(country: $country) { products(first: 100, after: $after) { pageInfo { hasNextPage endCursor } nodes { id handle description images(first: 6) { nodes { url } } variants(first: 100) { nodes { id availableForSale selectedOptions { name value } price { amount currencyCode } } } } } }`;

async function shopRegion(country: string) {
  const nodes: unknown[] = [];
  let after: string | null = null;
  for (let page = 0; page < 10; page++) {
    // deno-lint-ignore no-explicit-any
    let answer: any;
    try {
      const response = await fetch(SHOP_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: SHOP_QUERY, variables: { country, after } }), signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error("shop");
      answer = await response.json();
    } catch { throw new SyncError("shop_unavailable"); }
    const products = answer?.data?.products;
    if (answer?.errors || !Array.isArray(products?.nodes)) throw new SyncError("shop_unavailable");
    nodes.push(...products.nodes);
    if (!products.pageInfo?.hasNextPage) return nodes;
    after = products.pageInfo.endCursor;
  }
  return nodes;
}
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
  fetchShop: async () => mergeShopRegions(Object.fromEntries(await Promise.all(REGIONS.map(async region => [region, await shopRegion(region)])))),
  publishToSite: async ({ products, variants }) => {
    const db = service();
    const now = new Date().toISOString();
    const check = ({ error }: { error: unknown }) => { if (error) throw new SyncError("save_failed"); };
    const existing = await db.from("merch_products").select("id");
    check(existing);
    const known = new Set((existing.data ?? []).map(p => p.id));
    // Merch already on the site keeps its edited wording and photos; only its options and prices are refreshed.
    const written = products.filter(p => p.kind === "book" || !known.has(p.id));
    if (written.length) check(await db.from("merch_products").upsert(written.map(p => ({ ...p, updated_at: now })), { onConflict: "id" }));
    // print_ready is left out on purpose, so saved print artwork is never reset.
    check(await db.from("merch_variants").upsert(variants, { onConflict: "id" }));
    const list = (ids: string[]) => `(${ids.join(",")})`;
    check(await db.from("merch_variants").update({ is_active: false }).eq("is_active", true).not("id", "in", list(variants.map(v => v.id))));
    check(await db.from("merch_products").update({ is_active: true }).in("id", products.map(p => p.id)));
    check(await db.from("merch_products").update({ is_active: false }).eq("is_active", true).not("id", "in", list(products.map(p => p.id))));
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
