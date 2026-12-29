import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";

type Item = { title: string; variantTitle?: string | null; variant?: string | null; quantity: number; contents?: Array<{ title: string; quantity: number }> };
type Tracking = { code: string | null; url: string | null };
const STATUS: Record<string, { label: string; tone: string }> = {
  recorded: { label: "Shop order", tone: "bg-muted text-foreground" },
  paid: { label: "Paid, sending to Gelato", tone: "bg-amber-100 text-amber-900" },
  sent: { label: "Sent to Gelato", tone: "bg-emerald-100 text-emerald-900" },
  send_failed: { label: "Not sent, needs you", tone: "bg-red-100 text-red-900" },
  needs_review: { label: "Check with Gelato", tone: "bg-amber-100 text-amber-900" },
  awaiting_approval: { label: "Waiting at Gelato", tone: "bg-amber-100 text-amber-900" },
  cancelled: { label: "Cancelled", tone: "bg-muted text-muted-foreground" },
};
const PROBLEM: Record<string, string> = {
  artwork_missing: "Print artwork is not saved for an item in this order.",
  gelato_refused: "Gelato refused this order. Check the address and items, then send again.",
  no_clear_answer: "Gelato did not give a clear answer. Sending again is safe: it cannot create a second order.",
  not_placed: "Gelato saved this order but did not start printing it. Check it in your Gelato account.",
};
const variantOf = (i: Item) => { const v = i.variantTitle ?? i.variant; return v && !/default title/i.test(v) ? ` (${v})` : ""; };

const AdminMerchOrders = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["merch-orders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("merch_orders").select("*").neq("status", "awaiting_payment")
        .order("ordered_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });
  const act = useMutation({
    mutationFn: async (input: { action: "send" | "refresh"; order_id: string }) => {
      const { data, error } = await supabase.functions.invoke("merch-checkout", { body: input });
      if (error) {
        const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(details?.error || "That did not work. Please try again.");
      }
      return { input, data };
    },
    onSuccess: ({ input, data }) => toast.success(input.action === "refresh" ? "Status updated from Gelato." : data?.status === "sent" ? "Order sent to Gelato." : "Gelato did not accept the order yet. See the note on the order."),
    onError: (error: Error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["merch-orders"] }),
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Merch Orders</h1>
          <p className="text-sm text-muted-foreground">Paid merch orders appear here and are sent to Gelato for printing automatically.</p>
        </div>
        {isLoading ? <p className="text-muted-foreground">Loading…</p> : !data?.length ? (
          <p className="text-muted-foreground">No merch orders yet.</p>
        ) : (
          <ul className="space-y-4">
            {data.map((o) => {
              const status = STATUS[o.status] ?? STATUS.recorded;
              const address = o.shipping_address as Record<string, string | null> | null;
              const tracking = (o.tracking ?? []) as Tracking[];
              const canSend = ["send_failed", "needs_review", "paid"].includes(o.status);
              return (
                <li key={o.id} className="rounded-lg border border-border bg-background p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{o.customer_name || "Customer"}</p>
                      <p className="text-sm text-muted-foreground break-all">{o.customer_email} · {o.ordered_at ? new Date(o.ordered_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : ""}{o.order_name ? ` · ${o.order_name}` : ""}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.tone}`}>{status.label}</span>
                  </div>
                  <div className="text-sm">
                    {((o.items ?? []) as Item[]).map((i, k) => <div key={k}>{i.quantity} × {i.title}{variantOf(i)}{i.contents && <span className="block text-muted-foreground">Prints: {i.contents.map((c) => `${c.quantity * i.quantity} × ${c.title}`).join(", ")}</span>}</div>)}
                  </div>
                  <p className="text-sm text-foreground">
                    <span className="font-semibold">{o.total_price != null ? `${Number(o.total_price).toFixed(2)} ${o.currency ?? ""}` : ""}</span>
                    {o.shipping_amount != null && <span className="text-muted-foreground"> including {(o.shipping_amount / 100).toFixed(2)} shipping</span>}
                  </p>
                  {address && (
                    <p className="text-sm text-muted-foreground">
                      Deliver to: {[address.addressLine1, address.addressLine2, address.city, address.state, address.postCode, address.country].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {o.failure_category && PROBLEM[o.failure_category] && <p role="alert" className="text-sm font-medium text-red-800">{PROBLEM[o.failure_category]}</p>}
                  {o.gelato_order_id && (
                    <p className="text-sm text-muted-foreground">
                      Gelato status: <span className="text-foreground font-medium">{(o.gelato_status || "received").replace(/_/g, " ")}</span>
                      {o.gelato_checked_at ? ` (checked ${new Date(o.gelato_checked_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })})` : ""}
                    </p>
                  )}
                  {tracking.length > 0 && (
                    <p className="text-sm">Tracking: {tracking.map((t, k) => t.url
                      ? <a key={k} href={t.url} target="_blank" rel="noopener noreferrer" className="text-primary underline mr-3">{t.code || "Track parcel"}</a>
                      : <span key={k} className="mr-3">{t.code}</span>)}</p>
                  )}
                  {(canSend || o.gelato_order_id) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {canSend && <Button className="min-h-[44px]" disabled={act.isPending} onClick={() => act.mutate({ action: "send", order_id: o.id })}>Send to Gelato again</Button>}
                      {o.gelato_order_id && <Button variant="outline" className="min-h-[44px]" disabled={act.isPending} onClick={() => act.mutate({ action: "refresh", order_id: o.id })}>Update status</Button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminMerchOrders;
