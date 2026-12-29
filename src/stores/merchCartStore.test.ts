import { beforeEach, expect, it } from "vitest";
import { getFirstImage } from "@/lib/merch";
import { useMerchCartStore } from "./merchCartStore";

const OLD = "https://cdn.shopify.com/s/files/old.webp";
const edge = (url: string) => ({ node: { url, altText: null } });
const line = (variantId: string, urls: string[], quantity: number) => ({
  variantId, variantTitle: "English", quantity, price: { amount: "18.99", currencyCode: "CAD" }, selectedOptions: [],
  product: { node: { id: variantId, handle: variantId, title: "Book", images: { edges: urls.map(edge) }, variants: { edges: [{ node: { id: variantId, images: urls.map((url) => ({ url, altText: null })) } }] } } },
});
beforeEach(() => localStorage.clear());

it("drops photo addresses on other hosts from a saved cart, keeping every line, quantity and site photo", async () => {
  const bare = { ...line("bare", [], 3), product: { node: { id: "bare", handle: "bare", title: "Bare" } } };
  localStorage.setItem("edld-merch-cart", JSON.stringify({ version: 0, state: { items: [line("a", [OLD], 2), line("b", ["//evil.example/x.webp", "/merch/b-1200.webp"], 1), bare] } }));
  await useMerchCartStore.persist.rehydrate();
  const { items, removeItem } = useMerchCartStore.getState();
  expect(items.map((i) => [i.variantId, i.quantity])).toEqual([["a", 2], ["b", 1], ["bare", 3]]);
  expect(JSON.stringify(items)).not.toMatch(/shopify|evil/);
  expect(items.map((i) => getFirstImage(i.product.node))).toEqual(["", "/merch/b-1200.webp", ""]);
  await removeItem("a");
  expect(localStorage.getItem("edld-merch-cart")).not.toMatch(/shopify|evil/);
});
