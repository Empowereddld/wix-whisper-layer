import { cleanup, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUIDE_PATH, LISTEN_PATH, WAITING_LIST_ID } from "@/lib/waitingList";
import type { Resource } from "@/hooks/useResources";
import WaitingListPromo from "@/components/WaitingListPromo";
import ResourceDetail from "@/pages/hub/ResourceDetail";
import AudioGuide from "@/pages/waiting-list/AudioGuide";
import ResourceCard from "./ResourceCard";

const state = vi.hoisted(() => ({
  visible: false, owned: false,
  product: undefined as { price: number; currency: string; stripe_price_id: string | null } | undefined,
}));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/lib/waitingList", async (load) => ({
  ...await load<typeof import("@/lib/waitingList")>(),
  get GUIDE_VISIBLE() { return state.visible; },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "member" } }) }));
vi.mock("@/hooks/usePurchases", () => ({
  useProducts: () => ({ priceMap: { [WAITING_LIST_ID]: state.product }, loading: false }),
  usePurchases: () => ({ loading: false, purchasedResourceIds: new Set(state.owned ? [WAITING_LIST_ID] : []) }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("./HubLayout", () => ({ default: () => null }));

const guide = { id: WAITING_LIST_ID, title: "While You’re on a Waiting List", resource_type: "guide" } as Resource;
const card = (price?: number, currency = "USD") => (
  <ResourceCard resource={guide} price={price} currency={currency} isPurchased={state.owned} onView={vi.fn()} onDownload={vi.fn()} />
);

beforeEach(() => { state.visible = false; state.owned = false; state.product = undefined; });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("waiting list audio guide entry points", () => {
  it("hides both the promotion and card before release", () => {
    render(<MemoryRouter><WaitingListPromo />{card()}</MemoryRouter>);
    expect(screen.queryByText(guide.title)).not.toBeInTheDocument();
  });

  it("links to the sales page without advertising a free download while prices load", () => {
    state.visible = true;
    vi.stubEnv("VITE_WAITING_LIST_SAMPLE_URL", "/sample.mp3");
    render(<MemoryRouter><WaitingListPromo />{card()}</MemoryRouter>);
    expect(screen.getAllByRole("link", { name: /Hear a sample/ })).toHaveLength(2);
    screen.getAllByRole("link").forEach((link) => expect(link).toHaveAttribute("href", GUIDE_PATH));
    expect(screen.queryByText(/Free|Download|Unlock/)).not.toBeInTheDocument();
  });

  it("shows the same catalogue price in the library and on both purchase buttons", () => {
    state.visible = true;
    state.product = { price: 1599, currency: "usd", stripe_price_id: "price_fixture" };
    render(<MemoryRouter><HelmetProvider>{card(1599, "usd")}<AudioGuide /></HelmetProvider></MemoryRouter>);
    expect(screen.getByText("$15.99 USD")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Get the guide · $15.99 USD" });
    expect(buttons).toHaveLength(2);
    buttons.forEach((button) => expect(button).toBeEnabled());
  });

  it.each([[1999, "USD"], [1599, "CAD"]] as const)("hides stale pricing for %i %s and blocks checkout", (price, currency) => {
    state.visible = true;
    state.product = { price, currency, stripe_price_id: "price_fixture" };
    render(<MemoryRouter><HelmetProvider>{card(price, currency)}<AudioGuide /></HelmetProvider></MemoryRouter>);
    expect(document.body).not.toHaveTextContent(/\$|Get the guide/);
    const buttons = screen.getAllByRole("button", { name: "Coming soon" });
    expect(buttons).toHaveLength(2);
    buttons.forEach((button) => expect(button).toBeDisabled());
  });

  it("links owners to the player even when sales are off", () => {
    state.owned = true;
    render(<MemoryRouter>{card()}</MemoryRouter>);
    expect(screen.getByRole("link", { name: "Continue listening" })).toHaveAttribute("href", LISTEN_PATH);
    expect(screen.queryByText(/Free|Download|Unlock/)).not.toBeInTheDocument();
  });

  it.each([
    [false, false, "library"],
    [true, false, "sample"],
    [false, true, "player"],
    [true, true, "player"],
  ] as const)("routes saved detail links correctly when visible=%s and owned=%s", (visible, owned, page) => {
    state.visible = visible; state.owned = owned;
    render(
      <MemoryRouter initialEntries={["/hub/resource/" + WAITING_LIST_ID]}>
        <Routes>
          <Route path="/hub/resource/:id" element={<ResourceDetail />} />
          <Route path="/hub" element={<p>library</p>} />
          <Route path={GUIDE_PATH} element={<p>sample</p>} />
          <Route path={LISTEN_PATH} element={<p>player</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(page)).toBeInTheDocument();
  });
});
