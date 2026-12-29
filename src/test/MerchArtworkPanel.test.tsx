import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import MerchArtworkPanel from "@/components/admin/MerchArtworkPanel";

const { invoke, upload } = vi.hoisted(() => ({ invoke: vi.fn(), upload: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke }, storage: { from: () => ({ uploadToSignedUrl: upload }) } } }));

// jsdom has no layout; the checkbox only needs these to exist.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
const SHIRT = { id: "shirt", product: "Kids T-shirt", option: "White / L", template: "Kids T-shirt", sides: ["default", "back"], book: false, blocked: null, open: false, saved: null };
beforeEach(() => { invoke.mockReset().mockImplementation(async (_name: string, { body }: { body: Record<string, unknown> }) => ({ error: null, data:
  body.action === "list" ? { options: [SHIRT] } : body.action === "upload" ? { stored: false, path: `p/${body.file_type}`, token: "t" }
  : { matches: true, pageCount: null, problems: [], views: [{ side: "default", url: "https://files.example/front" }, { side: "back", url: "https://files.example/back" }] } })); });

it("asks for both sides of a shirt and sends each as its own file", async () => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MerchArtworkPanel /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: /White \/ L/ }));
  const pdf = (text: string) => Object.assign(new File([text], `${text}.pdf`, { type: "application/pdf" }), { arrayBuffer: async () => new TextEncoder().encode(text).buffer });
  const button = screen.getByRole("button", { name: "Upload and check" });
  fireEvent.change(screen.getByLabelText("Print PDF (front)"), { target: { files: [pdf("front")] } });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Print PDF (back)"), { target: { files: [pdf("back")] } });
  fireEvent.click(button);
  expect(await screen.findByText("Both files match Gelato's template.")).toBeInTheDocument();
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
  const bodies = invoke.mock.calls.map(([, { body }]) => body);
  expect(bodies.filter(b => b.action === "upload").map(b => b.file_type)).toEqual(["default", "back"]);
  const inspect = bodies.find(b => b.action === "inspect");
  expect(inspect.sha256).not.toBe(inspect.back_sha256);
});
