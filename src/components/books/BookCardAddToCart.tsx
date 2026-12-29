import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useMerchProducts } from "@/hooks/useMerchProducts";
import type { MerchProduct } from "@/lib/merch";
import { useMerchCartStore } from "@/stores/merchCartStore";

type Variant = MerchProduct["node"]["variants"]["edges"][number]["node"];

/** The English paperback edition of a book, when the catalogue has one for this region. */
const englishPaperback = (variants: Variant[]) =>
  variants.find(
    (v) =>
      v.selectedOptions.some((o) => o.name === "Language" && o.value === "English") &&
      v.selectedOptions.some((o) => o.name === "Format" && o.value === "Paperback"),
  );

/**
 * The "Add to Cart" button on a book card in the shop. It adds that book's
 * English paperback edition; the buyer can change the language or format in
 * the cart, or use the full picker further down the page.
 */
export const BookCardAddToCart = ({ handle, name, className }: { handle: string; name: string; className: string }) => {
  const { data, isLoading } = useMerchProducts();
  const addItem = useMerchCartStore((s) => s.addItem);
  const openCart = useMerchCartStore((s) => s.openCart);

  const book = data?.find((p) => p.node.kind === "book" && p.node.handle === handle)?.node;
  const variant = book ? englishPaperback(book.variants.edges.map((e) => e.node)) : undefined;

  const add = async () => {
    if (!book || !variant?.printReady) return;
    await addItem({
      // The cart shows the chosen edition's own cover.
      product: { node: { ...book, images: { edges: variant.images.slice(0, 1).map((node) => ({ node })) }, variants: { edges: [{ node: variant }] } } },
      variantId: variant.id,
      variantTitle: variant.title,
      price: variant.price,
      quantity: 1,
      selectedOptions: variant.selectedOptions,
    });
    toast.success("Added to cart", { description: `${book.title} (${variant.title})` });
    openCart();
  };

  return (
    <button type="button" onClick={add} disabled={!variant?.printReady} className={`${className} disabled:opacity-60 disabled:cursor-not-allowed`} aria-label={variant && !variant.printReady ? `${name}: available soon` : `Add ${name} to cart`}>
      {isLoading && !variant ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : variant && !variant.printReady ? "Available Soon" : "Add to Cart"}
    </button>
  );
};

export default BookCardAddToCart;
