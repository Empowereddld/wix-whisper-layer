import type { MerchProduct } from "@/lib/merch";
import { formatMerchPrice, formatMinor, getFirstImage, merchImageUrl } from "@/lib/merch";
import { BOOK_SET_PATH, savingLabel } from "@/lib/bookSet";
import { getMerchDisplayTitle } from "@/components/merch/MerchProductTitle";
import { GUIDE_PATH, GUIDE_VISIBLE, WAITING_LIST_ID } from "@/lib/waitingList";
import { digitalPrice } from "../../supabase/functions/_shared/digitalPrices";
import guidebookCover from "@/assets/book-parent-guidebook.webp";
import audioGuideCover from "@/assets/waiting-list/guide.webp";
import goalBuilder from "@/assets/resource-previews/iep-goal-builder-thumbnail.webp";
import executiveFunction from "@/assets/resource-previews/executive-function-thumbnail.webp";
import graphicOrganizers from "@/assets/resource-previews/resource-graphic-organizers-preview.webp";

export const SHOP_CATEGORIES = [
  { id: "all", label: "All Products" },
  { id: "books", label: "Storybooks" },
  { id: "guides", label: "Parent Guides" },
  { id: "printables", label: "Printables & Tools" },
  { id: "merch", label: "Merch" },
] as const;
export type ShopCategory = (typeof SHOP_CATEGORIES)[number]["id"];

export const SHOP_SORTS = [
  { id: "featured", label: "Featured" },
  { id: "price-low", label: "Price: Low to High" },
  { id: "price-high", label: "Price: High to Low" },
  { id: "name", label: "Name: A to Z" },
] as const;
export type ShopSort = (typeof SHOP_SORTS)[number]["id"];

export type ShopItem = {
  id: string; category: Exclude<ShopCategory, "all">; type: string; title: string; image: string; to: string; price: string;
  /** US dollars, so products priced in different currencies still sort in the right order. */
  usd: number;
  available: boolean;
  /** Set for printed books, which can go straight in the cart. */
  book?: { handle: string; languages: number };
  /** The book set, sold as one item. */
  set?: { node: MerchProduct["node"]; saving: string | null };
};
export type DigitalPrice = { resource_id: string; price: number; currency: string };

// Visitors who are not signed in can read these prices but not the Resource Library records, so names and covers live here.
const DIGITAL: Array<{ id: string; category: ShopItem["category"]; type: string; title: string; image: string; to: string }> = [
  ...(GUIDE_VISIBLE ? [{ id: WAITING_LIST_ID, category: "guides" as const, type: "Audio guide", title: "While You’re on a Waiting List", image: audioGuideCover, to: GUIDE_PATH }] : []),
  { id: "1d54403b-1185-46dd-8307-b918a731e580", category: "guides", type: "Digital guide", title: "Dan and the Paper Airplane: Parent Guidebook", image: guidebookCover, to: "/shop/parent-guidebook" },
  { id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890", category: "printables", type: "Interactive tool and printable", title: "Interactive IEP Goal Builder + Printable Goal Bank", image: goalBuilder, to: "/hub/resource/a1b2c3d4-e5f6-7890-abcd-ef1234567890" },
  { id: "31f2e93e-7b0e-4750-9be5-e8ef9ebc35f3", category: "printables", type: "Printable", title: "Dan and Daria's Graphic Organizers", image: graphicOrganizers, to: "/hub/resource/31f2e93e-7b0e-4750-9be5-e8ef9ebc35f3" },
  { id: "d9836a63-003e-44bc-9da4-a27d6d478d1a", category: "printables", type: "Printable", title: "Executive Function Skills for Your Child", image: executiveFunction, to: "/hub/resource/d9836a63-003e-44bc-9da4-a27d6d478d1a" },
];
const PRINTED_GUIDEBOOK = "parent-guidebook-dan-and-the-paper-airplane";

/** Everything the shop sells, in featured order: storybooks, guides, printables, then merch. */
export function shopItems(printed: MerchProduct[], digital: DigitalPrice[], region = "US"): ShopItem[] {
  const items = printed.map(({ node }): ShopItem => {
    const variants = node.variants.edges.map((e) => e.node);
    const { amount, currencyCode } = node.priceRange.minVariantPrice;
    if (node.kind === "set") return {
      id: node.id, category: "books", type: "Five-book set", title: node.title, image: "", to: BOOK_SET_PATH, price: formatMerchPrice(amount, currencyCode),
      usd: node.usdPrice ?? parseFloat(amount), available: variants.some((v) => v.printReady), set: { node, saving: savingLabel(node) },
    };
    const isBook = node.kind === "book", isGuide = node.handle === PRINTED_GUIDEBOOK;
    return {
      id: node.id, category: isGuide ? "guides" : isBook ? "books" : "merch", type: isGuide ? "Printed guide" : isBook ? "Storybook" : "Merch",
      title: isBook ? node.title : getMerchDisplayTitle(node.handle, node.title), image: merchImageUrl(getFirstImage(node), 700),
      to: `/shop/merch/${node.handle}`,
      price: formatMerchPrice(amount, currencyCode), usd: node.usdPrice ?? parseFloat(amount), available: variants.some((v) => v.printReady),
      ...(isBook ? { book: { handle: node.handle, languages: new Set(variants.flatMap((v) => v.selectedOptions.filter((o) => o.name === "Language").map((o) => o.value))).size } } : {}),
    };
  });
  for (const item of DIGITAL) {
    // No live price means it is not on sale, so it is left out.
    const price = digital.find((p) => p.resource_id === item.id);
    if (!price) continue;
    const local = digitalPrice(price.price, price.currency, region);
    items.push({ ...item, price: formatMinor(local.amount, local.currency), usd: price.price / 100, available: true });
  }
  const order = SHOP_CATEGORIES.map((c) => c.id as string);
  return items.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
}

export function sortShopItems(items: ShopItem[], sort: ShopSort): ShopItem[] {
  if (sort === "price-low") return [...items].sort((a, b) => a.usd - b.usd);
  if (sort === "price-high") return [...items].sort((a, b) => b.usd - a.usd);
  if (sort === "name") return [...items].sort((a, b) => a.title.localeCompare(b.title, "en"));
  return items;
}
