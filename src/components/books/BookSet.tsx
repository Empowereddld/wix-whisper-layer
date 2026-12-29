import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMerchProducts } from "@/hooks/useMerchProducts";
import { BOOK_SET, BOOK_SET_PATH, savingLabel, setBooks } from "@/lib/bookSet";
import { formatMerchPrice, merchImageUrl, type MerchProduct } from "@/lib/merch";
import { cn } from "@/lib/utils";
import { useMerchCartStore } from "@/stores/merchCartStore";
import { useRegionStore } from "@/stores/regionStore";

type Cover = { url: string; altText: string | null };

/** The five real covers together, three above two. */
export const BookSetCovers = ({ covers, decorative = false, className }: { covers: Cover[]; decorative?: boolean; className?: string }) => (
  <div className={cn("flex flex-wrap content-center justify-center gap-2 md:gap-3 bg-white p-[5%]", className)}>
    {covers.map((c) => (
      <img key={c.url} src={merchImageUrl(c.url, 600)} alt={decorative ? "" : c.altText ?? ""} loading="lazy" width={600} height={600} className="w-[30%] aspect-square object-contain" />
    ))}
  </div>
);

/** Adds the whole set to the cart as one item. */
export const BookSetAddToCart = ({ node, className }: { node: MerchProduct["node"]; className?: string }) => {
  const addItem = useMerchCartStore((s) => s.addItem);
  const openCart = useMerchCartStore((s) => s.openCart);
  const variant = node.variants.edges[0].node;
  const add = async () => {
    if (!variant.printReady) return;
    await addItem({ product: { node }, variantId: variant.id, variantTitle: variant.title, price: variant.price, quantity: 1, selectedOptions: variant.selectedOptions });
    toast.success("Added to cart", { description: `${node.title} (${variant.title})` });
    openCart();
  };
  return (
    <button type="button" onClick={add} disabled={!variant.printReady} className={cn(className, "disabled:opacity-60 disabled:cursor-not-allowed")}
      aria-label={variant.printReady ? `Add ${node.title} to cart` : `${node.title}: available soon`}>
      {variant.printReady ? "Add to Cart" : "Available Soon"}
    </button>
  );
};

/** The set's card next to the individual books. Shown only where the set is sold. */
export const BookSetCard = ({ className }: { className?: string }) => {
  const node = useMerchProducts().data?.find((p) => p.node.id === BOOK_SET.id)?.node;
  if (!node) return null;
  const saving = savingLabel(node);
  const { amount, currencyCode } = node.priceRange.minVariantPrice;
  return (
    <article className={cn("flex flex-col md:flex-row bg-muted rounded-xl border border-border/40 overflow-hidden", className)}>
      <Link to={BOOK_SET_PATH} tabIndex={-1} aria-hidden="true" className="md:w-[44%] flex-shrink-0 bg-white flex">
        <BookSetCovers covers={node.images.edges.map((e) => e.node)} decorative className="w-full" />
      </Link>
      <div className="p-6 md:p-8 lg:p-10 flex flex-col justify-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">Five-book set</p>
        <h3 className="text-[20px] md:text-[24px] font-bold text-foreground leading-tight mb-3"><Link to={BOOK_SET_PATH} className="hover:text-primary transition-colors">{node.title}</Link></h3>
        <p className="text-[14px] md:text-[15px] text-muted-foreground leading-relaxed mb-4 max-w-[560px]">All four Living Life with DLD storybooks and the printed Parent Guidebook, each in English paperback.</p>
        <p className="text-[22px] font-bold text-foreground">{formatMerchPrice(amount, currencyCode)}</p>
        {saving && <p className="text-[14px] font-semibold text-primary mt-1">{saving}</p>}
        <p className="text-[13px] text-muted-foreground mt-1 mb-5">Shipping is calculated at checkout. Delivery in Canada.</p>
        <div className="flex flex-col sm:flex-row sm:items-center gap-x-5 gap-y-1">
          <BookSetAddToCart node={node} className="inline-flex items-center justify-center min-h-11 px-6 bg-deep-purple text-deep-purple-foreground text-[13px] font-semibold rounded-md hover:bg-deep-purple/90 transition-colors duration-200" />
          <Link to={BOOK_SET_PATH} className="inline-flex items-center justify-center min-h-11 text-[13px] font-semibold text-primary underline underline-offset-4 hover:text-primary/80">See what's included</Link>
        </div>
      </div>
    </article>
  );
};

/** The set's page for visitors whose region is not Canada, where it has no price. */
export const BookSetCanadaOnly = ({ products }: { products: MerchProduct[] }) => {
  const setCountry = useRegionStore((s) => s.setCountry);
  const hasCart = useMerchCartStore((s) => s.items.length > 0);
  const books = setBooks(products);
  return (
    <section className="py-10 md:py-16 bg-background">
      <div className="max-w-[1200px] mx-auto px-6 md:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        <BookSetCovers covers={books.flatMap((b) => b.cover ? [{ url: b.cover.url, altText: `Cover of ${b.title}` }] : [])} className="rounded-2xl border border-border/40" />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">Five-book set</p>
          <h1 className="text-[28px] md:text-[36px] lg:text-[40px] font-black text-foreground leading-[1.1] mb-4">{BOOK_SET.title}</h1>
          <p className="text-[18px] font-bold text-foreground mb-3">Available for delivery in Canada only</p>
          <p className="text-[15px] text-muted-foreground leading-relaxed mb-6">Each book is also sold on its own in your region.{hasCart && " Switching to Canada starts a new cart, because prices and delivery are set for each region."}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => setCountry("CA")} className="h-12 px-8 bg-deep-purple text-deep-purple-foreground hover:bg-deep-purple/90 font-semibold text-[14px]">Switch to Canada</Button>
            <Button asChild variant="outline" className="h-12 px-8 font-semibold text-[14px]"><Link to="/shop/all#books">See individual books</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
};
