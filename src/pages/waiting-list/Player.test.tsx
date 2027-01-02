import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Player from "./Player";

vi.mock("./access", () => ({
  authorize: async (asset: string) => ({ url: "/" + asset, refreshAt: Date.now() + 60000 }),
  GuideAccessRequired: class extends Error {},
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("offers the public DLD handout only in Episode 2 and keeps it outside the timed words", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("First word.")));
  render(
    <MemoryRouter>
      <Player pass="private-test-pass" guestOnly onAccessDenied={vi.fn()} />
    </MemoryRouter>,
  );
  const name = /Could it be DLD\? Common Red Flags Checklist/i;
  const episode2 = await screen.findByRole("button", { name: /^Play 2\./ });
  expect(screen.queryByRole("link", { name })).toBeNull();
  fireEvent.click(episode2);
  const handout = await screen.findByRole("link", { name });
  expect(handout).toHaveAttribute(
    "href",
    "https://haafpznzuazanylcelse.supabase.co/storage/v1/object/public/resources/fact-sheets/could-it-be-dld-checklist.png",
  );
  expect(handout).toHaveAttribute("target", "_blank");
  expect(handout).toHaveAttribute("rel", "noopener noreferrer");
  fireEvent.click(screen.getByRole("button", { name: "Transcript" }));
  const reader = await screen.findByRole("dialog");
  expect(within(reader).getByRole("link", { name })).toHaveAttribute("href", handout.getAttribute("href"));
  await within(reader).findByText("First");
  expect(reader.querySelectorAll("[data-word]")).toHaveLength(2);
  fireEvent.click(within(reader).getByRole("button", { name: "Close transcript" }));
  fireEvent.click(screen.getByRole("button", { name: "Next episode" }));
  await screen.findByRole("heading", { name: "Your First Week" });
  expect(screen.queryByRole("link", { name })).toBeNull();
});
