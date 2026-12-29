import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ visible: false }));

vi.mock("@/lib/waitingList", async (load) => ({
  ...await load<typeof import("@/lib/waitingList")>(),
  get GUIDE_VISIBLE() {
    return state.visible;
  },
}));

import ShopGlobalCommunity from "@/components/ShopGlobalCommunity";

beforeEach(() => {
  state.visible = true;
});

afterEach(() => {
  cleanup();
});

const renderSection = (showAudioGuide?: boolean) =>
  render(
    <MemoryRouter>
      <ShopGlobalCommunity showAudioGuide={showAudioGuide} />
    </MemoryRouter>
  );

describe("shop community section", () => {
  it("places the audio guide card at the top of the community section when asked", () => {
    renderSection(true);

    const card = screen.getByRole("heading", { name: "While You’re on a Waiting List" });
    const heading = screen.getByRole("heading", { name: "A Growing Global Community" });

    expect(card.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("leaves the community section unchanged by default", () => {
    const { container } = renderSection();

    expect(container.textContent).not.toContain("While You’re on a Waiting List");
    expect(container.textContent).toContain("A Growing Global Community");
  });

  it("hides the card when the guide is not visible", () => {
    state.visible = false;
    const { container } = renderSection(true);

    expect(container.textContent).not.toContain("While You’re on a Waiting List");
    expect(container.textContent).toContain("A Growing Global Community");
  });
});
