import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResourceDetail from "./ResourceDetail";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
const current = { id: "aa22b1a2-f9cb-4f8f-a837-cdd6266189b2", title: "Current poster", languages: ["English"], resource_type: "poster", roles: [], file_url: "/poster.png" };
const recommended = { ...current, id: "d9836a63-003e-44bc-9da4-a27d6d478d1a", title: "Recommended paid guide" };
const product = { id: "matching-product", resource_id: recommended.id, price: 999, currency: "USD" };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-member" } }) }));
vi.mock("@/hooks/usePurchases", () => ({ useProducts: () => ({ priceMap: { [recommended.id]: product } }), usePurchases: () => ({ purchasedResourceIds: new Set(), refetch: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  functions: { invoke: mocks.invoke },
  from: () => ({ select: () => ({ eq: (_field: string, value: unknown) => value === true ? Promise.resolve({ data: [current, recommended] }) : { single: async () => ({ data: current }) } }) }),
} }));
vi.mock("@/components/hub/HubLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/hub/SampleGallery", () => ({ default: () => null }));
vi.mock("@/components/hub/SocialShareButtons", () => ({ default: () => null }));
beforeEach(() => { vi.clearAllMocks(); mocks.invoke.mockResolvedValue({ data: { error: "Safe mocked checkout stopped" }, error: null }); });
afterEach(cleanup);

describe("recommended paid-resource selection", () => {
  it("opens the matching product and sends only the selected resource to checkout without replacing the page", async () => {
    render(<MemoryRouter initialEntries={[`/hub/resource/${current.id}`]}><Routes><Route path="/hub/resource/:id" element={<ResourceDetail />} /></Routes></MemoryRouter>);
    await screen.findByRole("heading", { name: current.title });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: recommended.title })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Purchase for \$9\.99/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, hidden: true }).textContent).toBe(current.title);
    fireEvent.click(within(dialog).getByRole("button", { name: /Purchase for \$9\.99/ }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("create-checkout", { body: { resource_id: recommended.id, region: "US" } }));
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(product.price).toBe(999);
  });
});