import { describe, expect, it } from "vitest";
import { emailFailureDiagnostic } from "./emailDiagnostics";

describe("non-identifying bulk email diagnostics", () => {
  it("omits recipients and provider details while retaining HTTP status", () => {
    const result = emailFailureDiagnostic({ name: "FunctionsHttpError", message: "Recipient member@example.com failed", email: "member@example.com", context: new Response("member@example.com", { status: 429 }) });
    expect(result).toEqual({ category: "FunctionsHttpError", status: 429 });
    expect(JSON.stringify(result)).not.toContain("member@example.com");
  });
  it("does not leak personal information through an arbitrary error name", () => {
    expect(emailFailureDiagnostic({ name: "member@example.com", message: "Private detail" })).toEqual({ category: "EmailSendError" });
  });
  it("retains useful network failure categories without error messages", () => {
    expect(emailFailureDiagnostic(new TypeError("member@example.com"))).toEqual({ category: "TypeError" });
  });
});