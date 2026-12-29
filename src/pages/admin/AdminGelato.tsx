import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import MerchArtworkPanel from "@/components/admin/MerchArtworkPanel";
import { Button } from "@/components/ui/button";

type Result = { productUid: string; status: "confirmed" | "unsupported" | "template_changed" | "not_checked"; options: string[] };
type CheckAnswer = { checked: number; confirmed: number; results: Result[] };
const when = (value: string | null) => value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never";
const failure: Record<string, string> = {
  provider_auth: "Gelato did not accept the saved API key.",
  provider_unavailable: "Gelato did not answer for every product.",
  unsupported_products: "Gelato no longer prints at least one product.",
  template_changed: "Gelato's book template no longer matches the one saved here.",
  empty_catalogue: "There were no products to check.",
  save_failed: "The check could not be completed.",
};
const verdict: Record<Result["status"], { label: string; tone: string }> = {
  confirmed: { label: "Gelato prints this", tone: "bg-primary/10 text-primary" },
  unsupported: { label: "Not available at Gelato", tone: "bg-destructive/10 text-destructive" },
  template_changed: { label: "Book template differs", tone: "bg-destructive/10 text-destructive" },
  not_checked: { label: "Could not be checked", tone: "bg-destructive/10 text-destructive" },
};
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function AdminGelato() {
  const queryClient = useQueryClient();
  const site = useQuery({ queryKey: ["gelato", "site-products"], queryFn: async () => {
    const { data, error } = await supabase.from("merch_products").select("id,title,handle,kind,merch_variants(id,print_ready)").eq("is_active", true).eq("merch_variants.is_active", true).order("sort_order");
    if (error) throw new Error("Unable to load the shop catalogue.");
    return data;
  } });
  const archive = useQuery({ queryKey: ["gelato", "archive"], queryFn: async () => {
    // Pictures are left out on purpose: the archived addresses belong to the old shop.
    const { data, error } = await supabase.from("gelato_products").select("id,title,last_synced_at").order("title").order("id");
    if (error) throw new Error("Unable to load the archive.");
    return data;
  } });
  const runs = useQuery({ queryKey: ["gelato", "runs"], queryFn: async () => {
    const { data, error } = await supabase.from("gelato_sync_runs")
      .select("id,trigger_source,status,product_count,removed_count,error_category,started_at").order("started_at", { ascending: false }).limit(8);
    if (error) throw new Error("Unable to load the check history.");
    // Only the retired store sync recorded removed products.
    return data.map(run => ({ ...run, direct: run.removed_count === null }));
  } });
  const check = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("gelato-sync", { body: { action: "sync" } });
      if (error) {
        const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(details?.error || "Gelato could not be checked. Please try again.");
      }
      return data as CheckAnswer;
    },
    onSuccess: ({ checked, confirmed }) => confirmed === checked ? toast.success(`Gelato prints all ${checked} product types.`)
      : toast.warning(`${plural(checked - confirmed, "product type")} need${checked - confirmed === 1 ? "s" : ""} attention. See the results below.`),
    onError: (error: Error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["gelato", "runs"] }),
  });
  const latest = runs.data?.find(run => run.direct && run.status !== "running");
  const lastGood = runs.data?.find(run => run.direct && run.status === "succeeded");

  return <AdminLayout><div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-foreground">Gelato Products</h1>
        <p className="text-sm text-muted-foreground">Your shop's products, checked directly with Gelato once a week.</p></div>
      <Button className="min-h-[44px]" disabled={check.isPending} onClick={() => check.mutate()}>
        <RefreshCw className={`mr-2 h-4 w-4 ${check.isPending ? "animate-spin" : ""}`} />{check.isPending ? "Checking…" : "Check with Gelato"}
      </Button>
    </div>

    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-labelledby="check-title">
      <h2 id="check-title" className="text-lg font-semibold">Gelato check</h2>
      <p className="text-sm">Last check with every product confirmed: {runs.isLoading ? "Loading…" : when(lastGood?.started_at ?? null)}</p>
      {latest?.status === "failed" && <p role="alert" className="text-sm font-semibold text-destructive">The latest check on {when(latest.started_at)} found a problem: {failure[latest.error_category ?? ""] || "It did not finish."}{!check.data && " Press “Check with Gelato” to see each product."}</p>}
      <p className="text-sm text-muted-foreground">A check only reports. It never changes, hides or opens a product, and it does not use any connected shop. Automatic checks run every Sunday night, and shoppers never trigger them.</p>
      {check.data && <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Results by product type">
        {[...check.data.results].sort((a, b) => Number(a.status === "confirmed") - Number(b.status === "confirmed")).map(result => <li key={result.productUid} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
          <div className="min-w-0 flex-1"><p className="font-medium">{result.options[0]}{result.options.length > 1 && ` and ${plural(result.options.length - 1, "other option")}`}</p>
            <p className="break-all text-xs text-muted-foreground">{result.productUid}</p></div>
          <span className={`rounded-full px-2 py-1 text-xs ${verdict[result.status].tone}`}>{verdict[result.status].label}</span>
        </li>)}
      </ul>}
    </section>

    <MerchArtworkPanel />

    <section aria-labelledby="site-title" className="rounded-lg border border-border bg-background p-5 space-y-3">
      <h2 id="site-title" className="text-lg font-semibold">Products in your shop</h2>
      {site.isLoading ? <p>Loading products…</p> : site.error ? <p role="alert" className="text-destructive">{site.error.message}</p>
        : <ul className="divide-y divide-border rounded-lg border border-border">{site.data?.map(product => <li key={product.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
          <div><p className="font-medium">{product.title}</p>
            <p className="text-muted-foreground">{product.merch_variants.filter(v => v.print_ready).length} of {plural(product.merch_variants.length, "option")} open to buy</p></div>
          <Link to={product.kind === "book" ? `/shop/books?book=${product.handle}#order-books` : `/shop/merch/${product.handle}`} className="inline-flex min-h-[44px] items-center font-medium text-primary underline">View in shop</Link>
        </li>)}</ul>}
    </section>

    <section className="rounded-lg border border-border bg-background p-5 space-y-3" aria-labelledby="history-title">
      <h2 id="history-title" className="text-lg font-semibold">Recent checks</h2>
      {runs.isLoading ? <p>Loading history…</p> : runs.error ? <p role="alert" className="text-destructive">{runs.error.message}</p>
        : !runs.data?.length ? <p className="text-sm text-muted-foreground">No checks yet.</p>
        : <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-muted"><tr>
          {["Date", "Started by", "Type", "Result", "Products"].map(label => <th className="p-3" key={label}>{label}</th>)}
        </tr></thead><tbody>{runs.data.map(run => <tr className="border-t border-border" key={run.id}>
          <td className="p-3 whitespace-nowrap">{when(run.started_at)}</td>
          <td className="p-3">{run.trigger_source === "scheduled" ? "Weekly schedule" : "Staff"}</td>
          <td className="p-3">{run.direct ? "Direct check" : "Old store sync"}</td>
          <td className="p-3">{run.status === "succeeded" ? (run.direct ? "All confirmed" : "Finished") : run.status === "running" ? "Running" : failure[run.error_category ?? ""] || "Failed"}</td>
          <td className="p-3">{run.product_count === null ? "–" : run.direct ? `${run.product_count} confirmed` : `${run.product_count} listed`}</td>
        </tr>)}</tbody></table></div>}
    </section>

    <details className="rounded-lg border border-border bg-background p-5">
      <summary className="flex min-h-[44px] cursor-pointer items-center text-lg font-semibold">Old store list (archive)</summary>
      <p className="mt-2 text-sm text-muted-foreground">A record of what the old connected store listed when it was last read. It is no longer updated and does not show what you sell today.</p>
      {archive.error ? <p role="alert" className="mt-3 text-destructive">{archive.error.message}</p>
        : <ul className="mt-3 space-y-1 text-sm">{archive.data?.map(item => <li key={item.id}>{item.title} <span className="text-muted-foreground">(last read {when(item.last_synced_at)})</span></li>)}</ul>}
    </details>
  </div></AdminLayout>;
}
