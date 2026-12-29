// Database and Gelato access for merch orders, shared by merch-checkout and stripe-webhook.
// deno-lint-ignore-file no-explicit-any
import { PRINT_BUCKET } from "./merchTemplates.ts";
import type { FulfilDeps, GelatoAnswer, MerchOrder, PricedLine, PrintFile } from "./merchRules.ts";

const ORDER_API = "https://order.gelatoapis.com/v4/orders";
export const ORDER_COLUMNS = "id,status,currency,total_amount,subtotal_amount,shipping_amount,stripe_session_id,items,shipping_address,shipment_method_uid,gelato_order_id,updated_at";

/** Calls Gelato and reports only whether it accepted, clearly refused, or gave no clear answer. */
export async function gelato(path: string, method: "GET" | "POST", body?: unknown): Promise<GelatoAnswer> {
  const key = Deno.env.get("GELATO_API_KEY");
  if (!key) return { kind: "unclear" };
  try {
    const response = await fetch(`${ORDER_API}${path}`, { method, headers: { "X-API-KEY": key, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(25000) });
    if (response.ok) return { kind: "ok", data: await response.json() };
    console.warn("gelato answer", { path: path.replace(/[0-9a-f-]{36}/i, ":id"), status: response.status });
    await response.body?.cancel();
    return response.status >= 400 && response.status < 500 && response.status !== 401 && response.status !== 403 && response.status !== 408 && response.status !== 429 ? { kind: "refused" } : { kind: "unclear" };
  } catch { return { kind: "unclear" }; }
}

export async function printBucketIsPrivate(db: any): Promise<boolean> {
  const { data, error } = await db.storage.getBucket(PRINT_BUCKET);
  return !error && data?.public === false;
}

/** True only when every pinned file is really stored, unchanged in size, in the private bucket. Gelato designs need no stored file. */
export async function artworkAvailable(db: any, lines: PricedLine[]): Promise<boolean> {
  const stored = lines.filter(l => !l.artwork?.designId);
  if (stored.length && !(await printBucketIsPrivate(db))) return false;
  for (const file of stored.flatMap(l => l.artwork?.files ?? [])) {
    const { data, error } = await db.storage.from(PRINT_BUCKET).info(file.path);
    if (error || data?.size !== file.bytes) return false;
  }
  return stored.every(l => l.artwork?.files.length);
}

export function merchFulfilDeps(db: any): FulfilDeps {
  return {
    getOrder: async id => {
      const { data, error } = await db.from("merch_orders").select(ORDER_COLUMNS).eq("id", id).eq("source", "site").maybeSingle();
      if (error) throw new Error("orders unavailable");
      return data as MerchOrder | null;
    },
    transition: async (id, from, patch) => {
      const { data, error } = await db.from("merch_orders").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).eq("status", from).select("id");
      if (error) throw new Error("orders unavailable");
      return data.length === 1;
    },
    printFiles: async lines => {
      const stored = lines.filter(l => !l.artwork?.designId);
      if (stored.length && !(await printBucketIsPrivate(db))) throw new Error("files unavailable");
      const result: Record<string, PrintFile[]> = {};
      for (const line of stored) {
        const files: PrintFile[] = [];
        for (const file of line.artwork?.files ?? []) {
          // Print files stay private; Gelato gets a link that works for one week.
          const signed = await db.storage.from(PRINT_BUCKET).createSignedUrl(file.path, 60 * 60 * 24 * 7);
          if (signed.error || !signed.data?.signedUrl) throw new Error("files unavailable");
          files.push({ type: file.type, url: signed.data.signedUrl });
        }
        result[line.variantId] = files;
      }
      return result;
    },
    gelatoCreate: payload => gelato("", "POST", payload),
  };
}
