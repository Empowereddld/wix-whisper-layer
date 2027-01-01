import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { LISTEN_PATH, WAITING_LIST_ID } from "@/lib/waitingList";
import { safeResourceReturn } from "@/lib/resourceReturn";
import Listen from "./Listen";
import { readAccess } from "./access";

const invoke = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("./Player", () => ({ default: () => <div>Guest player</div> }));

afterEach(() => {
  cleanup();
  invoke.mockReset();
  auth.user = null;
  sessionStorage.clear();
  history.replaceState(null, "", "/");
});

it("opens a personal link pasted into the existing recovery tab and clears the address", async () => {
  history.replaceState(null, "", LISTEN_PATH);
  render(<MemoryRouter><HelmetProvider><Listen /></HelmetProvider></MemoryRouter>);
  expect(await screen.findByText("Let’s get you back to your guide")).toBeInTheDocument();

  function openFragment(fragment: string) {
    act(() => {
      history.pushState(null, "", LISTEN_PATH + fragment);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(location.hash).toBe("");
  }

  openFragment("#t=invalid");
  expect(screen.queryByText("Guest player")).toBeNull();
  const pass = "g1.00000000-0000-0000-0000-000000000000.1." + "z".repeat(40);
  openFragment("#t=" + pass);
  expect(await screen.findByText("Guest player")).toBeInTheDocument();
  expect(readAccess().pass).toBe(pass);
});

it("returns members to the player and keeps guest recovery private and correctable", async () => {
  history.replaceState(null, "", LISTEN_PATH);
  invoke.mockResolvedValue({ data: { ok: true } });
  render(<MemoryRouter><HelmetProvider><Listen /></HelmetProvider></MemoryRouter>);
  const login = await screen.findByRole("link", { name: "Open My Library" });
  expect(login).toHaveAttribute("href", "/hub/login?next=" + encodeURIComponent(LISTEN_PATH));
  expect(safeResourceReturn(LISTEN_PATH)).toBe(LISTEN_PATH);
  for (const extension of ["#t=" + link, "?session_id=secret", "/../admin", "//external"])
    expect(safeResourceReturn(LISTEN_PATH + extension)).toBeNull();
  expect(screen.queryByText("Try again")).toBeNull();
  const email = "parent@example.invalid";
  fireEvent.change(screen.getByLabelText("Email used at checkout"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a listening link" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/If there’s a guest purchase/);
  expect(invoke).toHaveBeenCalledWith("recover-audio-guide", { body: { email } });
  expect(invoke).toHaveBeenCalledTimes(1);
  expect(location.href + JSON.stringify(sessionStorage)).not.toContain(email);
  fireEvent.click(screen.getByText("Use a different email"));
  expect(screen.getByLabelText("Email used at checkout")).toHaveValue(email);
});

const checkout = () => {
  history.replaceState(null, "", LISTEN_PATH + "?session_id=cs_test_example");
  render(<MemoryRouter><HelmetProvider><Listen /></HelmetProvider></MemoryRouter>);
};
const data = { success: true, resource_id: WAITING_LIST_ID, amount_total: 1599, currency: "usd" };
const link = "g1.00000000-0000-0000-0000-000000000000.1." + "z".repeat(40);

it("confirms a verified guest order, waits for a tap and saves access without another exchange", async () => {
  invoke.mockResolvedValue({ data: { ...data, access_token: link, confirmation_email_accepted: true, confirmation_email_recipient: "parent@example.invalid", livemode: true } });
  checkout();
  expect(await screen.findByText("Your guide is ready")).toBeInTheDocument();
  expect(screen.getByText("While You’re on a Waiting List")).toBeInTheDocument();
  expect(screen.getByText("Listening link sent to")).toHaveTextContent("parent@example.invalid");
  expect(document.body).not.toHaveTextContent(/checkout complete|payment confirmed|charged|USD|\$/i);
  expect(screen.queryByText("Guest player")).toBeNull();
  expect(location.search).toBe("");
  expect(readAccess().pass).toBe(link);
  fireEvent.click(screen.getByRole("button", { name: "Start listening" }));
  expect(await screen.findByText("Guest player")).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledTimes(1);
  cleanup();
  render(<MemoryRouter><HelmetProvider><Listen /></HelmetProvider></MemoryRouter>);
  expect(await screen.findByText("Guest player")).toBeInTheDocument();
  expect(screen.queryByText("Your guide is ready")).toBeNull();
});

it("shows member confirmation without claiming mail was sent during a provider delay", async () => {
  auth.user = { id: "member" };
  invoke.mockResolvedValue({ data: { ...data, livemode: false, confirmation_email_accepted: false, confirmation_email_recipient: 'unconfirmed@example.invalid' } });
  checkout();
  expect(await screen.findByText("Your guide is ready")).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent(/test checkout|payment confirmed|charged|USD|\$|unconfirmed@example.invalid/i);
  expect(screen.getByText(/You can listen now/)).toBeInTheDocument();
  expect(screen.queryByText(/emailed you/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Start listening" }));
  expect(await screen.findByText("Guest player")).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledTimes(1);
});

it("keeps the player and confirmation hidden for a pending or rejected purchase", async () => {
  invoke.mockResolvedValueOnce({ data: { pending: true } });
  checkout();
  expect(await screen.findByText(/Confirming your payment/)).toBeInTheDocument();
  expect(screen.queryByText("Your guide is ready")).toBeNull();
  expect(screen.queryByText("Guest player")).toBeNull();
  cleanup();
  invoke.mockResolvedValue({ data: { success: false } });
  checkout();
  expect(await screen.findByText(/don’t pay again/)).toBeInTheDocument();
  expect(screen.queryByText("Your guide is ready")).toBeNull();
  expect(screen.queryByText("Guest player")).toBeNull();
});

it("shows the verified member address only on the confirmation and keeps it out of browser storage", async () => {
  auth.user = { id: "member" };
  const recipient = "member@example.invalid";
  invoke.mockResolvedValue({ data: { ...data, confirmation_email_accepted: true, confirmation_email_recipient: recipient } });
  checkout();
  expect(await screen.findByText("Listening link sent to")).toHaveTextContent(recipient);
  expect(location.href).not.toContain(recipient);
  expect(JSON.stringify(sessionStorage)).not.toContain(recipient);
  expect(JSON.stringify(localStorage)).not.toContain(recipient);
  fireEvent.click(screen.getByRole("button", { name: "Start listening" }));
  expect(await screen.findByText("Guest player")).toBeInTheDocument();
  expect(screen.queryByText(recipient)).toBeNull();
});
