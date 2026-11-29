import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SocialLoginButtons from "./SocialLoginButtons";
import { getResourceReturn } from "@/lib/resourceReturn";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), toast: vi.fn() }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.signIn } } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
const poster = "/hub/resource/10ff43d4-5181-4b67-9d12-059fba417205";
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  window.history.replaceState({}, "", `/hub/login?next=${encodeURIComponent(poster)}`);
  mocks.signIn.mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); sessionStorage.clear(); window.history.replaceState({}, "", "/"); });

describe("social sign-in resource return", () => {
  it.each(["google", "apple"] as const)("preserves the exact poster for %s through the public login callback", async (provider) => {
    render(<SocialLoginButtons />);
    fireEvent.click(screen.getByRole("button", { name: `Continue with ${provider === "google" ? "Google" : "Apple"}` }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledTimes(1));
    expect(mocks.signIn).toHaveBeenCalledWith(provider, {
      redirect_uri: `${window.location.origin}/hub/login?next=${encodeURIComponent(poster)}`,
    });
    expect(getResourceReturn("")).toBe(poster);
  });
  it("does not accept an external return destination", async () => {
    window.history.replaceState({}, "", "/hub/login?next=https%3A%2F%2Fexample.com");
    render(<SocialLoginButtons />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledWith("google", {
      redirect_uri: `${window.location.origin}/hub/login?next=%2Fhub`,
    }));
  });
});