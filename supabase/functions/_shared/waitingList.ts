import { isWaitingListPrice } from "./waitingListPrice.ts";

// This switch governs creation of new sessions only. Even after sales close,
// existing buyers and payments still in flight must retain their normal access.
export const WAITING_LIST_ID = "1e2b966c-72d1-46ad-ae40-e64c6790d151";
export const LISTEN_PATH = "/listen/while-youre-on-a-waiting-list";
export const OVERVIEW_PATH = "/shop/while-youre-on-a-waiting-list";

// Checkout introduced session-specific branding in this version. Only this
// guide's session creation opts in. Other products keep their existing version.
export const AUDIO_CHECKOUT_VERSION = "2025-09-30.clover";
export function audioCheckoutAppearance(origin: string) {
  return {
    adaptive_pricing: { enabled: false },
    automatic_tax: { enabled: false },
    branding_settings: {
      display_name: "Empowered DLD",
      background_color: "#fffbf5",
      button_color: "#663bbf",
      border_style: "rounded",
      font_family: "inter",
      logo: { type: "url", url: origin + "/email-assets/empowered-dld.png" },
      icon: { type: "url", url: origin + "/apple-touch-icon.png" },
    },
  } as const;
}

// Outside the official project an explicit opt-in is required. Production
// can still be paused by setting this variable to false or closing the product.
export function audioSalesSetting(override: string | undefined, backend: string | undefined) {
  return override ?? (backend?.replace(/\/+$/, "") === "https://haafpznzuazanylcelse.supabase.co" ? "true" : "false");
}

export function waitingListOpen(
  enabled: string | undefined,
  product: { is_active: boolean; stripe_price_id: string | null },
  resource: { is_published: boolean; is_private: boolean } | null,
): boolean {
  return enabled === "true" && product.is_active && !!product.stripe_price_id?.startsWith("price_") &&
    resource?.is_published === true && resource.is_private;
}

// Require a preconfigured one-time price. Never auto-create or charge a
// different price from the one the store is displaying.
export function waitingListPriceMatches(
  product: { price: number; currency: string; stripe_price_id: string | null },
  price: { id: string; active: boolean; type: string; unit_amount: number | null; currency: string; custom_unit_amount?: unknown },
): boolean {
  return price.active && price.id === product.stripe_price_id &&
    price.type === "one_time" && !price.custom_unit_amount &&
    isWaitingListPrice(product.price, product.currency) && price.unit_amount === product.price &&
    price.currency === product.currency.toLowerCase();
}

// Staging uses synthetic checkout identities. No input from Checkout, the
// browser or a recovery form may choose where staging sends a listening pass.
export function waitingListTestInbox(
  stripeKey = Deno.env.get("STRIPE_SECRET_KEY"),
  inbox = Deno.env.get("WAITING_LIST_TEST_INBOX"),
) {
  if (/^(sk|rk)_test_/.test(stripeKey ?? "")) {
    if (!inbox || inbox.length > 254 ||
      !/^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(inbox)) {
      throw new Error("Configure one WAITING_LIST_TEST_INBOX before sandbox delivery");
    }
    return inbox;
  }
  if (!/^(sk|rk)_live_/.test(stripeKey ?? "") || inbox) {
    throw new Error("Check the audio guide delivery environment");
  }
  return undefined;
}

export function waitingListRecipient(verifiedAddress: string) {
  return waitingListTestInbox() ?? verifiedAddress;
}

// Use the same trusted destination for the checkout redirect and the access email.
// A request's Origin header must never determine where a guest pass is sent.
export function waitingListOrigin(
  testOrigin = Deno.env.get("WAITING_LIST_TEST_ORIGIN"),
  stripeKey = Deno.env.get("STRIPE_SECRET_KEY"),
) {
  if (/^(sk|rk)_test_/.test(stripeKey ?? "")) {
    if (!testOrigin) throw new Error("Configure WAITING_LIST_TEST_ORIGIN before sandbox checkout");
    const candidate = new URL(testOrigin);
    if (candidate.protocol !== "https:" || candidate.origin !== testOrigin ||
        ["www.empowereddld.com", "empowereddld.com", "wix-whisper-layer.lovable.app"].includes(candidate.hostname.replace(/\.+$/, ""))) {
      throw new Error("Expected a secure staging origin without a trailing slash");
    }
    return candidate.origin;
  }
  return "https://www.empowereddld.com";
}
