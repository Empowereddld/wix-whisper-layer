import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BulkEmailComposer from "./BulkEmailComposer";

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), success: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: vi.fn() } }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("bulk email failure privacy", () => {
  it.each(["returned", "thrown"])("keeps recipient delivery and counts but sanitizes %s failures", async (mode) => {
    const recipient = "member@example.com";
    const error = { name: "FunctionsHttpError", message: `Failed for ${recipient}`, context: new Response(recipient, { status: 503 }) };
    if (mode === "returned") mocks.invoke.mockResolvedValue({ error });
    else mocks.invoke.mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const close = vi.fn();
    render(<BulkEmailComposer users={[{ id: "test", name: "Member Name", email: recipient, invite_count: 0, referral_code: "test", created_at: "2026-01-01" }]} onClose={close} />);
    fireEvent.change(screen.getByLabelText("Subject Line"), { target: { value: "Test subject" } });
    fireEvent.change(screen.getByLabelText(/Email Body/), { target: { value: "Hello {name}" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send Emails" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(mocks.invoke).toHaveBeenCalledWith("send-waitlist-email", { body: { to: recipient, template: "announcement", subject: "Test subject", data: { name: "Member", body: "Hello Member" } } });
    expect(log).toHaveBeenCalledWith("Bulk email delivery failed:", { category: "FunctionsHttpError", status: 503 });
    expect(JSON.stringify(log.mock.calls)).not.toContain(recipient);
    expect(mocks.success).toHaveBeenCalledWith("Email sending complete! Successfully sent: 0. Failed: 1");
  });
});