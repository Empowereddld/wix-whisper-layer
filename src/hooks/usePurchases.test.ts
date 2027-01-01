import { renderHook, waitFor, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WAITING_LIST_ID } from "@/lib/waitingList";
import { usePurchases } from "./usePurchases";

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), rows: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: () => ({ select: () => ({ eq: () => ({ eq: mocks.rows }) }) }),
  },
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const guide = { resource_id: WAITING_LIST_ID, user_id: "member", status: "completed", access_status: "active" };

it("keeps existing active member access without an extra check", async () => {
  mocks.rows.mockResolvedValue({ data: [guide] });
  const { result } = renderHook(() => usePurchases("member"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.purchasedResourceIds.has(WAITING_LIST_ID)).toBe(true);
  expect(mocks.invoke).not.toHaveBeenCalled();
});

it("shows a verified guest purchase without disclosing the order and clears it on account change", async () => {
  mocks.rows.mockResolvedValue({ data: [] });
  mocks.invoke.mockResolvedValueOnce({ data: { has_access: true } })
    .mockResolvedValueOnce({ data: { has_access: false } });
  const { result, rerender } = renderHook((id: string) => usePurchases(id), { initialProps: "member" });
  await waitFor(() => expect(result.current.purchasedResourceIds.has(WAITING_LIST_ID)).toBe(true));
  expect(result.current.purchases).toEqual([]);
  expect(mocks.invoke).toHaveBeenCalledWith("generate-download-url", {
    body: { resource_id: WAITING_LIST_ID, check_access: true },
  });
  rerender("other");
  expect(result.current.purchasedResourceIds.has(WAITING_LIST_ID)).toBe(false);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.purchasedResourceIds.has(WAITING_LIST_ID)).toBe(false);
});

it("preserves other purchases but never grants access or suggests rebuying on lookup error", async () => {
  mocks.rows.mockResolvedValue({ data: [{ ...guide, access_status: "suspended" }, { ...guide, resource_id: "book" }] });
  mocks.invoke.mockRejectedValue(new Error("offline"));
  const { result } = renderHook(() => usePurchases("member"));
  await waitFor(() => expect(result.current.guideCheckFailed).toBe(true));
  expect([...result.current.purchasedResourceIds]).toEqual(["book"]);
});
