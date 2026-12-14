import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createPrintHandler, type PrintOrder } from "./handler.ts";
import { mixam, mixamConfiguration } from "../_shared/mixamClient.ts";

const COLUMNS = "id,source_order_id,source_system,product_label,mode,status,universal_key,sub_product_id,copies,artwork,delivery_address,provider_order_id,provider_order_number,provider_status,provider_status_reason,provider_issues,tracking,provider_checked_at,failure_category,submitted_at,created_at,updated_at";
const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const stamp = () => new Date().toISOString();

const handler = createPrintHandler({
  authorize: async request => {
    const header = request.headers.get("Authorization") || "";
    if (!header.startsWith("Bearer ") || !header.slice(7)) return { result: "unauthorized" };
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: header } }, auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return { result: "unauthorized" };
    const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return !role.error && role.data === true ? { result: "admin", userId: data.user.id } : { result: "forbidden" };
  },
  configured: mixamConfiguration,
  livePaymentMethod: () => {
    const value = Deno.env.get("MIXAM_LIVE_PAYMENT_METHOD");
    return value === "CARD_ON_FILE" || value === "ACCOUNT" ? value : null;
  },
  orders: async () => {
    const { data, error } = await service().from("print_orders").select(COLUMNS).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Print orders unavailable");
    return (data || []) as unknown as PrintOrder[];
  },
  getOrder: async id => {
    const { data, error } = await service().from("print_orders").select(COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error("Print orders unavailable");
    return data as unknown as PrintOrder | null;
  },
  insertDraft: async (draft, userId) => {
    const { data, error } = await service().from("print_orders").insert({
      ...draft, source_system: "admin", source_order_id: crypto.randomUUID(), status: "awaiting_review", created_by: userId,
    }).select(COLUMNS).single();
    if (error) throw new Error("Print order not saved");
    return data as unknown as PrintOrder;
  },
  claimForSend: async (id, userId, callbackKeyHash) => {
    const { data, error } = await service().from("print_orders")
      .update({ status: "submitting", reviewed_by: userId, submitted_at: stamp(), callback_key_hash: callbackKeyHash, updated_at: stamp() })
      .eq("id", id).in("status", ["awaiting_review", "failed"]).select(COLUMNS).maybeSingle();
    if (error) throw new Error("Print order not claimed");
    return data as unknown as PrintOrder | null;
  },
  update: async (id, expectedStatus, patch) => {
    const { data, error } = await service().from("print_orders").update({ ...patch, updated_at: stamp() }).eq("id", id).eq("status", expectedStatus).select("id");
    if (error) throw new Error("Print order not updated");
    return (data || []).length === 1;
  },
  mixam: {
    account: () => mixam("/api/public/user"),
    specification: key => mixam(`/api/public/item-specification/${encodeURIComponent(key)}`),
    createOrder: payload => mixam("/api/public/orders", { method: "POST", body: payload, timeoutMs: 45000 }),
    orderStatus: id => mixam(`/api/public/orders/${encodeURIComponent(id)}/status`),
    accountOrders: () => mixam("/api/public/user/orders"),
  },
  callbackUrl: (id, key) => `${Deno.env.get("SUPABASE_URL")}/functions/v1/mixam-print-callback?order=${id}&key=${key}`,
  randomKey: () => Array.from(crypto.getRandomValues(new Uint8Array(32))).map(byte => byte.toString(16).padStart(2, "0")).join(""),
  now: () => Date.now(),
}, corsHeaders);

if (import.meta.main) Deno.serve(handler);
