import { beforeEach, describe, expect, it, vi } from "vitest";
import { WAITING_LIST_ID, LISTEN_PATH } from "@/lib/waitingList";
import { readAccess, storePass, authorize, verifyPurchase, GuideAccessRequired } from "./access";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));
const token = "g1.00000000-0000-0000-0000-000000000000.1." + "z".repeat(40);
beforeEach(() => {
  invoke.mockReset();
  sessionStorage.clear();
  localStorage.clear();
  history.replaceState(null, "", LISTEN_PATH);
});
describe("waiting list access", () => {
  it.each([401, 403])("requests recovery only for access failures (%s)", async (status) => {
    invoke.mockResolvedValue({ error: { context: { status } } });
    await expect(authorize("01.mp3", token)).rejects.toBeInstanceOf(GuideAccessRequired);
  });
  it.each([429, 503, undefined])("keeps a retry available for temporary failures (%s)", async (status) => {
    invoke.mockResolvedValue({ error: { context: { status } } });
    await expect(authorize("01.mp3", token)).rejects.not.toBeInstanceOf(GuideAccessRequired);
  });
  it("keeps a guest link separate from the original guidebook and only in this tab", () => {
    sessionStorage.setItem("gb_access_pass", "original");
    expect(readAccess().pass).toBeNull();
    history.replaceState(null, "", LISTEN_PATH + "#t=" + token);
    expect(readAccess().pass).toBe(token);
    storePass(token);
    history.replaceState(null, "", LISTEN_PATH);
    expect(readAccess().pass).toBe(token);
    expect(sessionStorage.getItem("gb_access_pass")).toBe("original");
    expect(localStorage.length).toBe(0);
  });
  it("never uses an earlier guest link for a new purchase", () => {
    storePass(token);
    history.replaceState(null, "", LISTEN_PATH + "?session_id=cs_test_example");
    expect(readAccess()).toEqual({ pass: null, session: "cs_test_example" });
  });
  it("accepts verified member and guest responses for the correct guide", async () => {
    const data = { success: true, resource_id: WAITING_LIST_ID };
    invoke
      .mockResolvedValueOnce({ data })
      .mockResolvedValueOnce({ data: { ...data, access_token: token } });
    expect(await verifyPurchase("session")).toMatchObject({
      pending: false,
      pass: undefined,
    });
    expect(await verifyPurchase("session")).toMatchObject({
      pending: false,
      pass: token,
    });
  });
  it("leaves delayed payments pending", async () => {
    invoke.mockResolvedValue({ data: { pending: true } });
    expect(await verifyPurchase("session")).toEqual({ pending: true });
  });
  it.each([
    { resource_id: "other", success: true },
    { resource_id: WAITING_LIST_ID, success: false },
    { resource_id: WAITING_LIST_ID, success: true, access_token: null },
  ])("rejects invalid exchanges", async (data) => {
    invoke.mockResolvedValue({ data });
    await expect(verifyPurchase("session")).rejects.toThrow();
  });
  it("requests a fresh URL with a pass in the body only for guests", async () => {
    invoke.mockResolvedValue({
      data: { url: "https://example.org/episode", expires_in: 3600 },
    });
    await authorize("01.mp3", token);
    expect(invoke).toHaveBeenCalledWith("generate-download-url", {
      body: {
        resource_id: WAITING_LIST_ID,
        asset: "01.mp3",
        access_token: token,
        download: false,
      },
    });
    await authorize("workbook.pdf", null, true);
    expect(invoke).toHaveBeenLastCalledWith("generate-download-url", {
      body: {
        resource_id: WAITING_LIST_ID,
        asset: "workbook.pdf",
        download: true,
      },
    });
  });
});
