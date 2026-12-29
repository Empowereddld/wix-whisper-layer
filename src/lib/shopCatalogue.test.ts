import { describe, expect, it } from "vitest";
import type { MerchProduct } from "@/lib/merch";
import { shopItems, sortShopItems } from "./shopCatalogue";

const printed = (handle: string, kind: "book" | "merch", title: string, cad: string, usdPrice: number): MerchProduct => ({ node: {
  id: handle, kind, handle, title, description: "", usdPrice, priceRange: { minVariantPrice: { amount: cad, currencyCode: "CAD" } }, images: { edges: [] }, options: [],
  variants: { edges: [{ node: { id: `${handle}-v`, title, price: { amount: cad, currencyCode: "CAD" }, availableForSale: true, selectedOptions: [], printReady: true, images: [] } }] },
} });
const GUIDEBOOK = "1d54403b-1185-46dd-8307-b918a731e580", GOALS = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

describe("shop catalogue", () => {
  const items = shopItems(
    [printed("tote", "merch", "Tote", "25.99", 19), printed("story", "book", "Story", "18.99", 14)],
    [{ resource_id: GUIDEBOOK, price: 999, currency: "USD" }, { resource_id: GOALS, price: 1499, currency: "USD" }],
  );
  it("lists printed and digital products together and leaves out those without a live price", () => {
    expect(items.map((i) => i.category)).toEqual(["books", "guides", "printables", "merch"]);
  });
  it("sorts by real value when currencies differ", () => {
    // CA$18.99 (US$14.00) is less than US$14.99 although its number is higher.
    expect(sortShopItems(items, "price-low").map((i) => i.id)).toEqual([GUIDEBOOK, "story", GOALS, "tote"]);
    expect(sortShopItems(items, "price-high").map((i) => i.id)).toEqual(["tote", GOALS, "story", GUIDEBOOK]);
  });
  it("opens each printed product's own detail page", () => {
    expect(items.find((i) => i.id === "story")?.to).toBe("/shop/merch/story");
    expect(items.find((i) => i.id === "tote")?.to).toBe("/shop/merch/tote");
  });
  it("shows a plain price even when a product has variants at different prices", () => {
    const mixed: MerchProduct = { node: {
      id: "story-mixed", kind: "book", handle: "story-mixed", title: "Story", description: "", usdPrice: 14,
      priceRange: { minVariantPrice: { amount: "18.99", currencyCode: "CAD" } }, images: { edges: [] }, options: [],
      variants: { edges: [
        { node: { id: "a", title: "Paperback", price: { amount: "18.99", currencyCode: "CAD" }, availableForSale: true, selectedOptions: [], printReady: true, images: [] } },
        { node: { id: "b", title: "Hardcover", price: { amount: "24.99", currencyCode: "CAD" }, availableForSale: true, selectedOptions: [], printReady: true, images: [] } },
      ] },
    } };
    const [book] = shopItems([mixed], [], "CA");
    expect(book.price).not.toMatch(/^From /);
    expect(book.price).toContain("18.99");
  });
});
