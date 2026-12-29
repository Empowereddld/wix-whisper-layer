import { useId } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import BookCardAddToCart from "@/components/books/BookCardAddToCart";
import { BookSetAddToCart, BookSetCovers } from "@/components/books/BookSet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMerchProducts } from "@/hooks/useMerchProducts";
import { supabase } from "@/integrations/supabase/client";
import { type DigitalPrice, SHOP_CATEGORIES, SHOP_SORTS, shopItems, sortShopItems } from "@/lib/shopCatalogue";
import { useRegionStore } from "@/stores/regionStore";
import { cn } from "@/lib/utils";

const button = "inline-flex w-full items-center justify-center min-h-11 px-6 bg-deep-purple text-deep-purple-foreground text-[13px] font-semibold rounded-md hover:bg-deep-purple/90 transition-colors duration-200";

const useDigitalPrices = () => useQuery<DigitalPrice[], Error>({
  queryKey: ["shop-digital-prices"],
  queryFn: async () => {
    const { data, error } = await supabase.from("products").select("resource_id,price,currency").eq("is_active", true);
    if (error) throw new Error("Unable to load prices.");
    return data ?? [];
  },
  staleTime: 1000 * 60 * 5,
});

/** Every product in one grid. The chosen category and order live in the page address, so a view can be shared. */
const ShopProducts = () => {
  const printed = useMerchProducts();
  const digital = useDigitalPrices();
  const region = useRegionStore((s) => s.countryCode);
  const [params, setParams] = useSearchParams();
  const sortId = useId();

  const category = SHOP_CATEGORIES.find((c) => c.id === params.get("category"))?.id ?? "all";
  const sort = SHOP_SORTS.find((s) => s.id === params.get("sort"))?.id ?? "featured";
  const choose = (key: "category" | "sort", value: string, usual: string) =>
    setParams((previous) => { const next = new URLSearchParams(previous); if (value === usual) next.delete(key); else next.set(key, value); return next; }, { replace: true, preventScrollReset: true });

  const loading = printed.isLoading || digital.isLoading;
  const failed = printed.isError || digital.isError;
  const items = shopItems(printed.data ?? [], digital.data ?? [], region);
  const count = (id: string) => id === "all" ? items.length : items.filter((i) => i.category === id).length;
  const shown = sortShopItems(items.filter((i) => category === "all" || i.category === category), sort);

  return (
    <section id="products" aria-labelledby="products-title" className="pb-16 md:pb-24 lg:pb-28 scroll-mt-24">
      <div className="max-w-[1300px] mx-auto px-6 md:px-8">
        <p className="text-[11px] md:text-[12px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">ALL PRODUCTS</p>
        <h2 id="products-title" className="text-[28px] md:text-[36px] lg:text-[42px] font-black text-foreground leading-[1.1] mb-8">Shop Everything</h2>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-border mb-6">
          <div role="group" aria-label="Product categories" className="flex overflow-x-auto -mx-6 px-6 md:mx-0 md:px-0 order-2 lg:order-1">
            {SHOP_CATEGORIES.map((c) => (
              <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => choose("category", c.id, "all")}
                className={cn("flex-shrink-0 min-h-12 px-4 first:pl-1 text-[14px] font-semibold border-b-[3px] -mb-px transition-colors duration-200",
                  category === c.id ? "border-primary text-deep-purple" : "border-transparent text-muted-foreground hover:text-foreground")}>
                {c.label}{!loading && <span className="ml-1.5 font-normal">({count(c.id)})</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 order-1 lg:order-2 lg:pb-3">
            <label htmlFor={sortId} className="text-[13px] font-bold text-foreground whitespace-nowrap">Sort by</label>
            <Select value={sort} onValueChange={(v) => choose("sort", v, "featured")}>
              <SelectTrigger id={sortId} className="h-11 w-full sm:w-[210px] bg-background text-[14px]"><SelectValue /></SelectTrigger>
              <SelectContent>{SHOP_SORTS.map((s) => <SelectItem key={s.id} value={s.id} className="min-h-11 text-[14px]">{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        {loading && <div role="status" className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /><span className="sr-only">Loading products</span></div>}

        {failed && !loading && (
          <div className="mb-8 rounded-xl bg-muted p-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-[15px] font-semibold text-foreground">We couldn't load every product just now.</p>
            <button type="button" onClick={() => { if (printed.isError) printed.refetch(); if (digital.isError) digital.refetch(); }} className={cn(button, "w-auto")}>Try again</button>
          </div>
        )}

        {!loading && (
          <>
            <p aria-live="polite" className="text-[13px] text-muted-foreground mb-5">{shown.length} {shown.length === 1 ? "product" : "products"}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {shown.map((item) => (
                <li key={item.id} className="group flex flex-col bg-muted rounded-xl border border-border/40 overflow-hidden">
                  <Link to={item.to} tabIndex={-1} aria-hidden="true" className="relative block aspect-square bg-white overflow-hidden">
                    {item.set && <BookSetCovers covers={item.set.node.images.edges.map((e) => e.node)} decorative className="absolute inset-0 group-hover:scale-[1.03] transition-transform duration-300" />}
                    {item.image && <img src={item.image} alt="" loading="lazy" className={cn("absolute inset-0 w-full h-full group-hover:scale-[1.03] transition-transform duration-300", item.category === "merch" ? "object-cover" : "object-contain p-5")} />}
                    {!item.available && <span className="absolute top-3 left-3 rounded-md bg-background px-3 py-1 text-[12px] font-bold text-deep-purple shadow-sm">Available Soon</span>}
                  </Link>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-[12px] text-muted-foreground mb-1">{item.type}</p>
                    <h3 className="text-[17px] font-bold text-foreground leading-tight mb-2"><Link to={item.to} className="hover:text-primary transition-colors">{item.title}</Link></h3>
                    <p className="text-[16px] font-bold text-foreground">{item.price}</p>
                    {item.set?.saving && <p className="text-[13px] font-semibold text-primary mt-1">{item.set.saving}</p>}
                    <div className="mt-auto pt-5">
                      {item.book
                        ? <BookCardAddToCart handle={item.book.handle} name={item.title} className={button} />
                        : item.set ? <BookSetAddToCart node={item.set.node} className={button} />
                        : <Link to={item.to} aria-label={`View details for ${item.title}`} className={button}>View Details</Link>}
                      {item.set && (
                        <Link to={item.to} className="flex items-center justify-center min-h-11 text-[13px] font-semibold text-primary underline underline-offset-4 hover:text-primary/80">See what's included</Link>
                      )}
                      {item.book && (
                        <Link to={item.to} aria-label={`${item.book.languages > 1 ? "More languages and formats" : "Choose a format"} for ${item.title}`}
                          className="flex items-center justify-center min-h-11 text-[13px] font-semibold text-primary underline underline-offset-4 hover:text-primary/80">
                          {item.book.languages > 1 ? "More languages and formats" : "Choose a format"}
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
};

export default ShopProducts;
