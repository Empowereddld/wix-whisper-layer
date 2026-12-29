import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { allow, clientIp } from "../_shared/rateLimit.ts";
import { artworkAvailable, gelato, merchFulfilDeps } from "../_shared/merchBackend.ts";
import type { Variant } from "../_shared/merchRules.ts";
import { createCheckoutHandler } from "./handler.ts";

const ALLOWED_ORIGINS = new Set(["https://www.empowereddld.com", "https://empowereddld.com", "https://wix-whisper-layer.lovable.app", "https://id-preview--51a660d5-acfd-48f5-86f4-38b3ac526ca2.lovable.app"]);
const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const stripe = () => new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { apiVersion: "2025-08-27.basil" });

export const handler = createCheckoutHandler({
  ...merchFulfilDeps(service()),
  authorize: async request => {
    const header = request.headers.get("Authorization") || "";
    if (!header.startsWith("Bearer ") || !header.slice(7)) return { result: "unauthorized" };
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: header } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return { result: "unauthorized" };
    const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return { result: !role.error && role.data === true ? "admin" : "forbidden" };
  },
  allow: (request, bucket, max) => allow(service(), [{ bucket, id: clientIp(request), max, windowMin: 60 }]),
  variants: async ids => {
    const { data, error } = await service().from("merch_variants").select("id,product_id,title,product_uid,prices,print_ready,merch_products!inner(title,is_active),merch_variant_files(product_uid,page_count,files,design_id)")
      .in("id", ids).eq("is_active", true).eq("merch_products.is_active", true);
    if (error) throw new Error("catalogue unavailable");
    return data.map((row: any) => ({ ...row, product_title: row.merch_products.title, artwork: row.merch_variant_files ?? null })) as Variant[];
  },
  artworkAvailable: lines => artworkAvailable(service(), lines),
  gelatoFind: reference => gelato(":search", "POST", { orderReferenceId: reference, limit: 5 }),
  gelatoQuote: body => gelato(":quote", "POST", body),
  gelatoGet: orderId => gelato(`/${encodeURIComponent(orderId)}`, "GET"),
  insertOrder: async row => {
    const { data, error } = await service().from("merch_orders").insert(row).select("id").single();
    if (error) throw new Error("orders unavailable");
    return data.id;
  },
  createSession: async ({ orderId, lines, shipping, currency, email, request }) => {
    const requestOrigin = (request.headers.get("origin") || "").replace(/\/+$/, "");
    const origin = ALLOWED_ORIGINS.has(requestOrigin) ? requestOrigin : "https://www.empowereddld.com";
    const cur = currency.toLowerCase();
    const session = await stripe().checkout.sessions.create({
      mode: "payment", customer_email: email,
      line_items: [
        ...lines.map(l => ({ quantity: l.quantity, price_data: { currency: cur, unit_amount: l.unitAmount, product_data: { name: /default title/i.test(l.variantTitle) ? l.title : `${l.title} (${l.variantTitle})`, ...(l.contents ? { description: `Includes: ${l.contents.map(c => c.title).join(", ")}` } : {}) } } })),
        { quantity: 1, price_data: { currency: cur, unit_amount: shipping, product_data: { name: "Shipping" } } },
      ],
      payment_intent_data: { receipt_email: email, metadata: { kind: "merch", order_id: orderId } },
      metadata: { kind: "merch", order_id: orderId },
      success_url: `${origin}/shop/merch/order-confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop/merch/checkout`,
    });
    if (!session.url) throw new Error("checkout unavailable");
    return { id: session.id, url: session.url };
  },
  attachSession: async (orderId, sessionId) => {
    const { error } = await service().from("merch_orders").update({ stripe_session_id: sessionId }).eq("id", orderId).eq("status", "awaiting_payment");
    if (error) throw new Error("orders unavailable");
  },
  session: async sessionId => {
    try { return await stripe().checkout.sessions.retrieve(sessionId); } catch { return null; }
  },
  update: async (orderId, patch) => {
    const { error } = await service().from("merch_orders").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", orderId);
    if (error) throw new Error("orders unavailable");
  },
}, corsHeaders);

if (import.meta.main) Deno.serve(handler);
