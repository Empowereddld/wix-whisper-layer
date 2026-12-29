import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MerchCartDrawer from "./MerchCartDrawer";
import { useMerchCartStore } from "@/stores/merchCartStore";

const ready = vi.hoisted(() => ({ current: true }));
const price = { amount: 1899, currency: "CAD" };
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ order: async () => ({ error: null, data: [{
  id: "p", kind: "book", handle: "b", title: "Book", description: "", options: [], images: [],
  merch_variants: [{ id: "v", title: "English", selected_options: [], prices: { US: price, CA: price, GB: price, IE: price, AU: price, NZ: price }, print_ready: ready.current, sort_order: 0, images: [{ url: "https://cdn.shopify.com/old.webp", site_url: "/merch/current-1200.webp", alt: null }] }],
}] }) }) }) } }));

const open = vi.fn();
beforeEach(() => {
  open.mockClear();
  vi.stubGlobal("open", open);
  // Saved before the item opened for payment, so the stored copy still says "not ready".
  const node = { id: "p", kind: "book", handle: "b", title: "Book", description: "", options: [], images: { edges: [{ node: { url: "https://cdn.shopify.com/old.webp", altText: null } }] }, priceRange: {}, variants: { edges: [{ node: { id: "v", printReady: false } }] } };
  useMerchCartStore.setState({ isOpen: true, items: [{ product: { node } as never, variantId: "v", variantTitle: "English", price: { amount: "18.99", currencyCode: "CAD" }, quantity: 1, selectedOptions: [] }] });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const show = () => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><Routes>
    <Route path="/" element={<MerchCartDrawer />} /><Route path="/shop/merch/checkout" element={<p>site checkout</p>} />
  </Routes></MemoryRouter></QueryClientProvider>,
);

it("goes to this site's checkout, even for a cart saved before the item was ready", async () => {
  ready.current = true;
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Checkout" }));
  expect(await screen.findByText("site checkout")).toBeInTheDocument();
  expect(open).not.toHaveBeenCalled();
});

it("holds checkout while the cart has an item that cannot be ordered yet", async () => {
  ready.current = false;
  show();
  expect(await screen.findByText("Not available to order yet")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Checkout" })).toBeDisabled();
});

it("shows a placeholder, then this site's current photo, for a saved cart that names an old shop photo", async () => {
  ready.current = true;
  show();
  expect(screen.getByRole("img", { name: "Book" })).toHaveAttribute("src", "/placeholder.svg");
  await waitFor(() => expect(screen.getByRole("img", { name: "Book" })).toHaveAttribute("src", "/merch/current-600.webp"));
});
