import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AUDIO_CHECKOUT_VERSION, audioCheckoutAppearance, audioSalesSetting } from "./waitingList.ts";

Deno.test("guide checkout uses owned images and the same brand as the receipt", () => {
  const origin = "https://sandbox.example.invalid";
  const { branding_settings: brand, adaptive_pricing } = audioCheckoutAppearance(origin);
  assertEquals(AUDIO_CHECKOUT_VERSION, "2025-09-30.clover");
  assertEquals(brand.logo, { type: "url", url: origin + "/email-assets/empowered-dld.png" });
  assertEquals(brand.icon.url, origin + "/apple-touch-icon.png");
  assertEquals(brand.display_name, "Empowered DLD");
  assertEquals(adaptive_pricing.enabled, false);
  assertEquals(audioCheckoutAppearance(origin).automatic_tax.enabled, false);
});

Deno.test("only the official backend defaults to the approved sale and can pause", () => {
  const official = "https://haafpznzuazanylcelse.supabase.co";
  assertEquals(audioSalesSetting(undefined, official), "true");
  assertEquals(audioSalesSetting("false", official), "false");
  assertEquals(audioSalesSetting(undefined, undefined), "false");
  assertEquals(audioSalesSetting(undefined, "https://example.invalid"), "false");
  assertEquals(audioSalesSetting("true", "https://example.invalid"), "true");
});
