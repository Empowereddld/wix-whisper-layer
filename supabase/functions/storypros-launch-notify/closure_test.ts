import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as notify } from "./index.ts";
import { handler as register } from "../storybuilders-signup/index.ts";
import { handler as click } from "../track-referral-click/index.ts";
import { getEmailTemplate } from "../send-waitlist-email/index.ts";

const post = (body: unknown) => new Request("https://synthetic.invalid", {
  method: "POST", body: JSON.stringify(body),
});
const family = { name: "Sample Parent", email: "Sample@example.test", ref: "SAMPLE42" };

Deno.test("closed and unavailable campaigns reject direct signup and old links before any member lookup", async () => {
  for (const state of [{ closed: true }, null, {}, []]) {
    const calls: string[] = [];
    const admin = { rpc(name: string) { calls.push(name); return { data: state, error: null }; } };
    const isClosed = state && "closed" in state;
    const signup = await register(post(family), { admin });
    assertEquals(signup.status, isClosed ? 410 : 503);
    const referral = await click(post({ referral_code: family.ref }), admin);
    assertEquals(referral.status, isClosed ? 200 : 503);
    if (isClosed) assertEquals((await referral.json()).awarded, false);
    assertEquals(calls, ["get_storypros_campaign_status", "get_storypros_campaign_status"]);
  }
});

Deno.test("registration stops even when referral earning is active or the server reports legacy status", async () => {
  for (const data of [{ closed: false, registration_closed: true }, { closed: false }]) {
    const calls: string[] = [];
    const admin = { rpc(name: string) { calls.push(name); return { data, error: null }; } };
    for (const ref of [undefined, family.ref]) {
      const result = await register(post({ ...family, ref }), { admin });
      assertEquals(result.status, 410);
      assertEquals((await result.json()).registration_closed, true);
    }
    assertEquals(calls, ["get_storypros_campaign_status", "get_storypros_campaign_status"]);
  }
});

Deno.test("general launch interest records only the first consent, grants no points and sends no email", async () => {
  const saved: Record<string,string>[] = [];
  const tables: string[] = [];
  let allowed = true;
  const admin = {
    rpc(name: string) { assertEquals(name, "claim_public_email_limits"); return { data: allowed, error: null }; },
    from(name: string) {
      tables.push(name);
      return { insert(row: Record<string,string>) {
        if (saved.some(item => item.email === row.email)) return { error: { code: "23505" } };
        saved.push(row);
        return { error: null };
      } };
    },
  };
  const first = await notify(post(family), { admin });
  const repeat = await notify(post({ ...family, name: "Another name" }), { admin });
  assertEquals(first.status, 200);
  assertEquals(await first.json(), await repeat.json());
  allowed = false;
  assertEquals((await notify(post(family), { admin })).status, 429);
  assertEquals(tables, ["storypros_launch_notifications", "storypros_launch_notifications"]);
  assertEquals(saved, [{ name: family.name, email: family.email.toLowerCase(),
    source: "storypros-closed-waitlist", consent_text_version: "storypros-launch-notify-v1" }]);
});

Deno.test("closed reward emails retain the signed book and guide links and eligible lifetime promise", () => {
  const link = "https://synthetic.invalid/claim?token=sample";
  const data = { campaign_closed: true, claim_url: link, guide_download_url: link };
  for (const type of ["email7_tier6_founder", "email3_tier2"]) {
    assert(getEmailTemplate(type, data).html.includes(`href="${link}"`));
  }
  const pricing = getEmailTemplate("email6_tier5", data).html;
  assert(pricing.includes("lifetime founder pricing"));
  assert(!/\$\d/.test(pricing));
});
