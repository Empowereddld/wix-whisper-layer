import { useQuery } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";

type Setup = { tokenConfigured: boolean; regionConfigured: boolean; connectionVerified: boolean; submissionEnabled: boolean };
type Order = { id: string; source_order_id: string; product_label: string; mode: string; status: string; provider_order_id: string | null; created_at: string };
async function invoke<T>(action: "status" | "orders"): Promise<T> {
  const { data, error } = await supabase.functions.invoke("mixam-print", { body: { action } });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error || "Unable to load print setup.");
    }
    throw new Error("Unable to load print setup. Please try again.");
  }
  return data as T;
}

export default function AdminPrintOrders() {
  const setup = useQuery({ queryKey: ["mixam-print", "status"], queryFn: () => invoke<Setup>("status"), retry: false });
  const orders = useQuery({ queryKey: ["mixam-print", "orders"], queryFn: () => invoke<{ orders: Order[] }>("orders"), retry: false });
  return <AdminLayout><div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-foreground">Print Orders</h1>
        <p className="text-sm text-muted-foreground">Mixam printing for Dan &amp; Daria books.</p></div>
      <Button variant="outline" disabled={setup.isFetching || orders.isFetching} onClick={() => { void setup.refetch(); void orders.refetch(); }}>Refresh print setup</Button>
    </div>
    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-label="Mixam setup">
      <h2 className="text-lg font-semibold">Automatic printing is not active</h2>
      <p className="text-sm text-muted-foreground">Existing Amazon book links, digital purchases and Shopify orders are unchanged. No print orders are submitted from this page.</p>
      {setup.isLoading ? <p>Loading print setup…</p> : setup.error ? <p role="alert" className="text-destructive">{setup.error.message}</p> : <>
        <p className="text-sm">API token: {setup.data?.tokenConfigured ? "Securely saved" : "Not saved"}</p>
        <p className="text-sm">Region setting: {setup.data?.regionConfigured ? "Saved" : "Not saved"}</p>
        <p className="text-sm">Mixam connection: Not yet verified</p>
      </>}
      <div className="rounded-lg bg-primary/5 p-4 text-sm space-y-2">
        <h3 className="font-semibold">Required before activation</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>Verified Mixam API specification and a successful connection check.</li>
          <li>Selected book editions, print-ready cover and interior PDFs, and print specifications.</li>
          <li>Approved selling prices, delivery countries, shipping charges and a physical-book checkout.</li>
          <li>A verified test order and approval before paid printing.</li>
        </ul>
      </div>
    </section>
    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-label="Print order tracking">
      <h2 className="text-lg font-semibold">Order tracking</h2>
      {orders.isLoading ? <p>Loading print orders…</p> : orders.error ? <p role="alert" className="text-destructive">{orders.error.message}</p> : !orders.data?.orders.length ? <p className="text-sm text-muted-foreground">No print orders yet. Tracking is ready for the future fulfillment connection.</p> :
        <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-muted"><tr>
          {["Date", "Source order", "Book", "Mode", "Status", "Mixam order"].map(label => <th className="p-3" key={label}>{label}</th>)}
        </tr></thead><tbody>{orders.data.orders.map(order => <tr className="border-t border-border" key={order.id}>
          <td className="p-3">{new Date(order.created_at).toLocaleDateString()}</td><td className="p-3">{order.source_order_id}</td><td className="p-3">{order.product_label}</td><td className="p-3">{order.mode}</td><td className="p-3">{order.status.replace(/_/g, " ")}</td><td className="p-3">{order.provider_order_id || "Not submitted"}</td>
        </tr>)}</tbody></table></div>}
    </section>
  </div></AdminLayout>;
}