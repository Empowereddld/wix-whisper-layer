// Mixam order status notifications (metadata.statusCallbackUrl). Public endpoint: the caller proves itself with the
// per-order key in the link and, once a Mixam signing secret is saved, a valid X-Mixam-Signature.
// Without a signing secret the notification body is never trusted: it only prompts a status read from Mixam.
import { createClient } from "npm:@supabase/supabase-js@2";
import { mixam } from "../_shared/mixamClient.ts";
import { safeEqual, sha256Hex, summarizeStatus, verifyMixamSignature } from "../_shared/mixamPrint.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (status: number) => new Response(JSON.stringify({ ok: status === 200 }), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async request => {
  if (request.method !== "POST") return reply(405);
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("order") || "", key = url.searchParams.get("key") || "";
    if (!UUID.test(id) || !/^[0-9a-f]{64}$/.test(key)) return reply(401);
    const raw = await request.text();
    if (raw.length > 65536) return reply(413);

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: order, error } = await db.from("print_orders").select("id,status,provider_order_id,callback_key_hash").eq("id", id).maybeSingle();
    if (error) return reply(503);
    if (!order?.callback_key_hash || !safeEqual(order.callback_key_hash, await sha256Hex(key))) return reply(401);
    if (order.status !== "submitted" || !order.provider_order_id) return reply(200);

    const secret = Deno.env.get("MIXAM_WEBHOOK_SECRET");
    let source: unknown;
    if (secret) {
      if (!(await verifyMixamSignature(secret, request.headers.get("X-Mixam-Signature"), raw, Math.floor(Date.now() / 1000)))) return reply(401);
      try { source = JSON.parse(raw); } catch { return reply(400); }
      if ((source as any)?.orderId !== order.provider_order_id) return reply(400);
    } else {
      const result = await mixam(`/api/public/orders/${encodeURIComponent(order.provider_order_id)}/status`);
      if (result.kind !== "ok") return reply(503);
      source = result.data;
    }
    const summary = summarizeStatus(source);
    if (!summary) return reply(secret ? 400 : 503);
    const now = new Date().toISOString();
    const saved = await db.from("print_orders").update({ ...summary, provider_checked_at: now, updated_at: now }).eq("id", id).eq("status", "submitted");
    return reply(saved.error ? 503 : 200);
  } catch {
    return reply(503);
  }
});
