import { formatMinor, type MerchProduct } from "@/lib/merch";
import { BOOK_SET } from "../../supabase/functions/_shared/merchBundles";

export { BOOK_SET };
export const BOOK_SET_PATH = `/shop/merch/${BOOK_SET.handle}`;

const DESCRIPTION = `All four Living Life with DLD storybooks and the printed Parent Guidebook, together in one order. Each book is an English paperback.

Read about friendship, birthday parties, a theatre exchange, and being brave when words are hard, then use the Parent Guidebook's conversation prompts and activities alongside Dan and the Paper Airplane.`;

/** The books in the set, in reading order, from the current catalogue. */
export const setBooks = (products: MerchProduct[]) => BOOK_SET.contents.flatMap((id) => {
  for (const { node } of products) {
    const variant = node.variants.edges.find((e) => e.node.id === id)?.node;
    if (variant) return [{ handle: node.handle, title: node.title, variant, usdPrice: node.usdPrice ?? 0, cover: variant.images[0] ?? node.images.edges[0]?.node ?? null }];
  }
  return [];
});

/** The set as a shop product for this region, or null where it is not sold or a book is missing. */
export function bookSetProduct(products: MerchProduct[], region: string): MerchProduct | null {
  const price = BOOK_SET.prices[region];
  const books = setBooks(products);
  if (!price || books.length !== BOOK_SET.contents.length) return null;
  const separately = books.reduce((sum, b) => sum + Math.round(parseFloat(b.variant.price.amount) * 100), 0);
  const amount = { amount: (price.amount / 100).toFixed(2), currencyCode: price.currency };
  const images = books.flatMap((b) => b.cover ? [{ url: b.cover.url, altText: `Cover of ${b.title}` }] : []);
  return { node: {
    id: BOOK_SET.id, kind: "set", handle: BOOK_SET.handle, title: BOOK_SET.title, description: DESCRIPTION,
    priceRange: { minVariantPrice: amount }, separately,
    usdPrice: books.reduce((sum, b) => sum + b.usdPrice, 0) * price.amount / separately,
    images: { edges: images.map((node) => ({ node })) }, options: [],
    variants: { edges: [{ node: {
      id: BOOK_SET.id, title: BOOK_SET.variantTitle, price: amount, availableForSale: true, images: images.slice(0, 1),
      selectedOptions: [{ name: "Set", value: `${books.length} books` }, { name: "Language", value: "English" }, { name: "Format", value: "Paperback" }],
      printReady: books.every((b) => b.variant.printReady),
    } }] },
  } };
}

/** "Save CA$10 vs CA$94.95 separately", worked out from today's prices. Null when the set is not cheaper. */
export function savingLabel(node: MerchProduct["node"]): string | null {
  const { amount, currencyCode } = node.priceRange.minVariantPrice;
  const saving = (node.separately ?? 0) - Math.round(parseFloat(amount) * 100);
  return saving > 0 ? `Save ${formatMinor(saving, currencyCode).replace(/\.00$/, "")} vs ${formatMinor(node.separately!, currencyCode)} separately` : null;
}
