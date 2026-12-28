import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";

type Variant = { id: string; title: string; connected: boolean; hidden: boolean };
type Option = { name: string; values: string[] };
const when = (value: string | null) => value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never";
const failure: Record<string, string> = {
  provider_auth: "Gelato did not accept the saved API key.",
  provider_unavailable: "Gelato could not be reached.",
  empty_catalogue: "Gelato returned no products, so the saved catalogue was kept.",
  shop_unavailable: "Prices and photos could not be read from the shop, so nothing was changed.",
  save_failed: "The products could not be saved.",
};

export default function AdminGelato() {
  const queryClient = useQueryClient();
  const products = useQuery({ queryKey: ["gelato", "products"], queryFn: async () => {
    const { data, error } = await supabase.from("gelato_products")
      .select("id,title,handle,status,image_url,thumbnail_url,shop_product_id,variant_options,variants,last_synced_at,removed_at")
      .order("removed_at", { ascending: true, nullsFirst: true }).order("title");
    if (error) throw new Error("Unable to load Gelato products.");
    return data;
  } });
  const runs = useQuery({ queryKey: ["gelato", "runs"], queryFn: async () => {
    const { data, error } = await supabase.from("gelato_sync_runs")
      .select("id,trigger_source,status,product_count,removed_count,error_category,started_at").order("started_at", { ascending: false }).limit(8);
    if (error) throw new Error("Unable to load sync history.");
    return data;
  } });
  const onSite = useQuery({ queryKey: ["gelato", "on-site"], queryFn: async () => {
    const { data, error } = await supabase.from("merch_variants").select("id,merch_products!inner(handle,kind)").eq("is_active", true);
    if (error) throw new Error("Unable to load the site catalogue.");
    return new Map(data.map(v => [v.id, v.merch_products]));
  } });
  const sync = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("gelato-sync", { body: { action: "sync" } });
      if (error) {
        const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(details?.error || "The Gelato catalogue could not be synced. Please try again.");
      }
      return data as { synced: number; removed: number; unplaced: string[] };
    },
    onSuccess: result => toast.success(`Synced ${result.synced} Gelato product${result.synced === 1 ? "" : "s"}.`,
      result.unplaced?.length ? { description: `${result.unplaced.length} not on the site yet. See the products marked below.` } : undefined),
    onError: (error: Error) => toast.error(error.message),
    onSettled: () => { queryClient.invalidateQueries({ queryKey: ["gelato"] }); queryClient.invalidateQueries({ queryKey: ["merch-products"] }); },
  });
  const lastGood = runs.data?.find(run => run.status === "succeeded");

  return <AdminLayout><div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-foreground">Gelato Products</h1>
        <p className="text-sm text-muted-foreground">Your Gelato catalogue, refreshed automatically once a week.</p></div>
      <Button className="min-h-[44px]" disabled={sync.isPending} onClick={() => sync.mutate()}>
        <RefreshCw className={`mr-2 h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} />{sync.isPending ? "Syncing…" : "Sync from Gelato"}
      </Button>
    </div>

    <section className="rounded-lg border border-border bg-background p-5 space-y-2" aria-label="Sync status">
      <h2 className="text-lg font-semibold">Sync status</h2>
      <p className="text-sm">Last successful sync: {runs.isLoading ? "Loading…" : when(lastGood?.started_at ?? null)}</p>
      <p className="text-sm text-muted-foreground">Automatic sync runs every Sunday night. Use the button after adding or changing a product in Gelato. Shoppers never trigger Gelato requests.</p>
      <p className="text-sm text-muted-foreground">Finished products go on sale here automatically with your shop prices. A product stays off the site until it is published from Gelato to your shop. Name book editions like “Dan and Daria Make Friends — French (Paperback)” so they land under the right book and language.</p>
      <p className="text-sm text-muted-foreground">Orders are placed through the existing merch shop checkout, which sends paid orders to Gelato for printing.</p>
    </section>

    <section aria-label="Products" className="space-y-3">
      <h2 className="text-lg font-semibold">Products</h2>
      {products.isLoading ? <p>Loading Gelato products…</p> : products.error ? <p role="alert" className="text-destructive">{products.error.message}</p>
        : !products.data?.length ? <p className="text-sm text-muted-foreground">No products saved yet. Press “Sync from Gelato” to load your catalogue.</p>
        : <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{products.data.map(product => {
          const variants = ((product.variants ?? []) as Variant[]).filter(variant => !variant.hidden);
          const options = (product.variant_options ?? []) as Option[];
          const placed = variants.map(variant => onSite.data?.get(variant.id)).find(Boolean);
          return <li key={product.id} className="rounded-lg border border-border bg-background overflow-hidden flex flex-col">
            {product.image_url ? <img src={product.thumbnail_url || product.image_url} alt={product.title} loading="lazy" className="aspect-square w-full object-contain bg-muted" />
              : <div className="aspect-square w-full bg-muted flex items-center justify-center text-sm text-muted-foreground">No image yet</div>}
            <div className="p-4 space-y-2 flex-1 flex flex-col">
              <h3 className="font-semibold text-foreground">{product.title}</h3>
              <div className="flex flex-wrap gap-2 text-xs">
                {product.removed_at ? <span className="rounded-full bg-destructive/10 text-destructive px-2 py-1">Removed from Gelato</span>
                  : <span className="rounded-full bg-primary/10 text-primary px-2 py-1 capitalize">{product.status || "Unknown"}</span>}
                <span className="rounded-full bg-muted px-2 py-1">{placed ? "On the site" : "Not on the site"}</span>
              </div>
              <p className="text-sm text-muted-foreground">{variants.length} option{variants.length === 1 ? "" : "s"} to buy{options.length ? `: ${options.map(option => `${option.name} (${option.values.join(", ")})`).join("; ")}` : ""}</p>
              <p className="text-xs text-muted-foreground mt-auto">Synced {when(product.last_synced_at)}</p>
              {placed && <Link to={placed.kind === "book" ? `/shop/books?book=${placed.handle}#order-books` : `/shop/merch/${placed.handle}`} className="text-sm font-medium text-primary underline min-h-[44px] inline-flex items-center">View in shop</Link>}
            </div>
          </li>;
        })}</ul>}
    </section>

    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-label="Sync history">
      <h2 className="text-lg font-semibold">Recent syncs</h2>
      {runs.isLoading ? <p>Loading sync history…</p> : runs.error ? <p role="alert" className="text-destructive">{runs.error.message}</p>
        : !runs.data?.length ? <p className="text-sm text-muted-foreground">No syncs yet.</p>
        : <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-muted"><tr>
          {["Date", "Started by", "Result", "Products"].map(label => <th className="p-3" key={label}>{label}</th>)}
        </tr></thead><tbody>{runs.data.map(run => <tr className="border-t border-border" key={run.id}>
          <td className="p-3 whitespace-nowrap">{when(run.started_at)}</td>
          <td className="p-3">{run.trigger_source === "scheduled" ? "Weekly schedule" : "Sync button"}</td>
          <td className="p-3">{run.status === "succeeded" ? "Succeeded" : run.status === "running" ? "Running" : failure[run.error_category ?? ""] || "Failed"}</td>
          <td className="p-3">{run.product_count ?? "–"}{run.removed_count ? ` (${run.removed_count} removed)` : ""}</td>
        </tr>)}</tbody></table></div>}
    </section>
  </div></AdminLayout>;
}
