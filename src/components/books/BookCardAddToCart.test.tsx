import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BookCardAddToCart from "./BookCardAddToCart";
import { useMerchCartStore } from "@/stores/merchCartStore";

const catalogue = vi.hoisted(() => ({ current: [] as unknown[] }));
vi.mock("@/hooks/useMerchProducts", () => ({ useMerchProducts: () => ({ data: catalogue.current, isLoading: false }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const option = (name: string, value: string) => ({ name, value });
const book = (handle: string, title: string, variantId: string, selectedOptions: Array<{ name: string; value: string }>) => ({
  node: {
    id: handle, kind: "book", handle, title, description: "",
    priceRange: { minVariantPrice: { amount: "18.99", currencyCode: "CAD" } },
    images: { edges: [] },
    variants: { edges: [{ node: { id: variantId, title: selectedOptions.map((o) => o.value).join(" / "), price: { amount: "18.99", currencyCode: "CAD" }, availableForSale: true, selectedOptions, printReady: true, images: [] } }] },
    options: [],
  },
});

beforeEach(() => {
  useMerchCartStore.getState().clearCart();
  catalogue.current = [
    book("dan-and-daria-make-friends", "Dan & Daria Make Friends", "v-friends-en-pb", [option("Language", "English"), option("Format", "Paperback")]),
    book("dan-and-daria-and-the-theatre-exchange", "Dan & Daria and the Theatre Exchange", "v-theatre-en-pb", [option("Language", "English"), option("Format", "Paperback")]),
  ];
});
afterEach(cleanup);

describe("shop book card add to cart", () => {
  it("adds that book's English paperback edition to the cart", () => {
    render(<BookCardAddToCart handle="dan-and-daria-make-friends" name="Dan & Daria Make Friends" className="" />);
    fireEvent.click(screen.getByRole("button", { name: "Add Dan & Daria Make Friends to cart" }));
    const items = useMerchCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].variantId).toBe("v-friends-en-pb");
    expect(items[0].quantity).toBe(1);
  });

  it("adds the card's own book, never a different one", () => {
    render(<BookCardAddToCart handle="dan-and-daria-and-the-theatre-exchange" name="Dan & Daria and the Theatre Exchange" className="" />);
    fireEvent.click(screen.getByRole("button", { name: "Add Dan & Daria and the Theatre Exchange to cart" }));
    expect(useMerchCartStore.getState().items.map((i) => i.variantId)).toEqual(["v-theatre-en-pb"]);
  });

  it("adds nothing when the catalogue has no English paperback for that book", () => {
    catalogue.current = [book("dan-and-the-paper-airplane", "Dan and the Paper Airplane", "v-dan-cy-hc", [option("Language", "Welsh"), option("Format", "Hardcover")])];
    render(<BookCardAddToCart handle="dan-and-the-paper-airplane" name="Dan and the Paper Airplane" className="" />);
    const button = screen.getByRole("button", { name: "Add Dan and the Paper Airplane to cart" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(useMerchCartStore.getState().items).toHaveLength(0);
  });

  it("adds nothing when that edition cannot be paid for on this site yet", () => {
    const paused = book("dan-and-the-paper-airplane", "Dan and the Paper Airplane", "v-dan-en-pb", [option("Language", "English"), option("Format", "Paperback")]);
    paused.node.variants.edges[0].node.printReady = false;
    catalogue.current = [paused];
    render(<BookCardAddToCart handle="dan-and-the-paper-airplane" name="Dan and the Paper Airplane" className="" />);
    fireEvent.click(screen.getByRole("button", { name: "Dan and the Paper Airplane: available soon" }));
    expect(useMerchCartStore.getState().items).toHaveLength(0);
  });
});
