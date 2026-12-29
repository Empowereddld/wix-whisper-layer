import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NoIndexHead from "@/components/NoIndexHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMerchPrice, formatMinor, REGION_COUNTRIES } from "@/lib/merch";
import { getMerchDisplayTitle } from "@/components/merch/MerchProductTitle";
import { COPIES_MESSAGE, tooManyCopies } from "../../supabase/functions/_shared/merchBundles";
import { useCartItemImage, useCartItemPrice, useCartSubtotal, useSetNotSoldHere, useUnavailableCartItems } from "@/hooks/useMerchProducts";
import { useMerchCartStore } from "@/stores/merchCartStore";
import { useRegionStore } from "@/stores/regionStore";

type Quote = { currency: string; subtotal: number; shipping: number; total: number; delivery: { minDays: number | null; maxDays: number | null } };
const EMPTY = { firstName: "", lastName: "", email: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", postCode: "" };
const countryName = new Intl.DisplayNames(["en"], { type: "region" });

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("merch-checkout", { body });
  if (!error) return { data };
  const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
  return { error: (details?.error as string) || "Something went wrong. You have not been charged. Please try again.", fields: (details?.fields ?? {}) as Record<string, string> };
}

// Delivery details, Gelato's shipping price for that address, then payment.
const ShopMerchCheckout = () => {
  const items = useMerchCartStore((s) => s.items);
  const removeItem = useMerchCartStore((s) => s.removeItem);
  const unavailable = useUnavailableCartItems();
  const imageOf = useCartItemImage();
  const priceOf = useCartItemPrice();
  const region = useRegionStore((s) => s.countryCode);
  const countries = REGION_COUNTRIES[region];
  const [form, setForm] = useState(EMPTY);
  const [country, setCountry] = useState(countries[0]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState<"quote" | "pay" | null>(null);

  const deliveryCountry = countries.includes(country) ? country : countries[0];
  const payload = useMemo(() => ({
    region, items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })), address: { ...form, country: deliveryCountry },
  }), [region, items, form, deliveryCountry]);
  const subtotal = useCartSubtotal();
  const notSoldHere = useSetNotSoldHere();
  const overLimit = tooManyCopies(items);

  const change = (key: keyof typeof EMPTY, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setQuote(null); // the shipping price belongs to the address it was worked out for
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const action = quote ? "pay" : "quote";
    setBusy(action); setError(null); setFields({});
    const result = await call({ action, ...payload });
    if ("error" in result) { setBusy(null); setError(result.error); setFields(result.fields); setQuote(null); return; }
    if (action === "pay" && result.data?.url) { window.location.href = result.data.url; return; }
    setBusy(null); setQuote(result.data as Quote);
  };

  const field = (key: keyof typeof EMPTY, label: string, autoComplete: string, options: { type?: string; required?: boolean; className?: string } = {}) => (
    <div className={options.className}>
      <Label htmlFor={`co-${key}`}>{label}{options.required === false && <span className="text-muted-foreground font-normal"> (optional)</span>}</Label>
      <Input id={`co-${key}`} type={options.type ?? "text"} autoComplete={autoComplete} required={options.required !== false} value={form[key]}
        onChange={(e) => change(key, e.target.value)} aria-invalid={!!fields[key]} aria-describedby={fields[key] ? `co-${key}-error` : undefined}
        className="mt-1.5 h-11" />
      {fields[key] && <p id={`co-${key}-error`} className="text-[13px] text-destructive mt-1">{fields[key]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <NoIndexHead title="Checkout | Empowered DLD Merch" />
      <Header />
      <main className="flex-1 bg-background">
        <div className="max-w-[1100px] mx-auto px-6 md:px-8 py-10 md:py-16">
          <h1 className="text-[28px] md:text-[36px] font-black text-foreground leading-[1.1] mb-8">Checkout</h1>
          {items.length === 0 ? (
            <div className="text-center py-16 bg-muted/40 rounded-xl border border-border/40">
              <p className="text-[18px] font-bold text-foreground mb-4">Your cart is empty</p>
              <Button asChild className="h-11"><Link to="/shop/merch">Browse merch</Link></Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
              <form onSubmit={submit} className="space-y-5" noValidate={false}>
                <h2 className="text-[18px] font-bold text-foreground">Delivery details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {field("firstName", "First name", "given-name")}
                  {field("lastName", "Last name", "family-name")}
                  {field("email", "Email", "email", { type: "email" })}
                  {field("phone", "Phone", "tel", { type: "tel", required: false })}
                  {field("addressLine1", "Street address", "address-line1", { className: "sm:col-span-2" })}
                  {field("addressLine2", "Apartment, unit or suite", "address-line2", { required: false, className: "sm:col-span-2" })}
                  {field("city", "Town or city", "address-level2")}
                  {field("state", "State or province", "address-level1", { required: ["US", "CA", "AU"].includes(deliveryCountry) })}
                  {field("postCode", "Postal code", "postal-code")}
                  <div>
                    <Label htmlFor="co-country">Country</Label>
                    <select id="co-country" value={deliveryCountry} disabled={countries.length === 1} autoComplete="country"
                      onChange={(e) => { setCountry(e.target.value); setQuote(null); }}
                      className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-100">
                      {countries.map((code) => <option key={code} value={code}>{countryName.of(code)}</option>)}
                    </select>
                    {fields.country && <p className="text-[13px] text-destructive mt-1">{fields.country}</p>}
                  </div>
                </div>
                <p className="text-[13px] text-muted-foreground">
                  Delivering somewhere else? Change your region at the top of the merch page; prices and delivery are set per region.
                </p>
                {error && <p role="alert" className="text-[14px] text-destructive font-semibold">{error}</p>}
                {unavailable.size > 0 && <p role="status" className="text-[14px] text-destructive font-semibold">Some items are not available to order {[...unavailable].every(notSoldHere) ? "in your region" : "yet"}. Remove them from your order summary to continue.</p>}
                {overLimit && <p role="status" className="text-[14px] text-destructive font-semibold">{COPIES_MESSAGE} Go back to your cart and lower a quantity.</p>}
                <Button type="submit" disabled={!!busy || unavailable.size > 0 || overLimit} className="w-full sm:w-auto h-12 px-8 bg-deep-purple text-white hover:bg-deep-purple/90 font-semibold">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : quote ? <Lock className="h-4 w-4 mr-2" /> : null}
                  {quote ? `Pay ${formatMinor(quote.total, quote.currency)} securely` : "Calculate shipping"}
                </Button>
              </form>

              <aside className="bg-muted/50 rounded-xl border border-border/40 p-6 h-fit" aria-label="Order summary">
                <h2 className="text-[18px] font-bold text-foreground mb-4">Order summary</h2>
                <ul className="space-y-4 mb-5">
                  {items.map((item) => (
                    <li key={item.variantId} className="flex gap-3">
                      <img src={imageOf(item)} alt="" className="h-16 w-16 rounded-md object-cover bg-white flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-foreground leading-tight">{getMerchDisplayTitle(item.product.node.handle, item.product.node.title)}</p>
                        <p className="text-[12px] text-muted-foreground">
                          {[...item.selectedOptions.filter((o) => o.value.toLowerCase() !== "default title").map((o) => o.value), `Qty ${item.quantity}`].join(" • ")}
                        </p>
                        {unavailable.has(item.variantId) && (
                          <button type="button" onClick={() => { removeItem(item.variantId); setQuote(null); }} className="inline-flex min-h-11 items-center text-[13px] font-semibold text-destructive underline">
                            {notSoldHere(item.variantId) ? "Canada only: remove" : "Not available yet: remove"}
                          </button>
                        )}
                      </div>
                      <p className="text-[14px] font-semibold text-foreground">{formatMerchPrice((parseFloat(priceOf(item).amount) * item.quantity).toFixed(2), priceOf(item).currencyCode)}</p>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-2 text-[14px] border-t border-border/50 pt-4">
                  <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="font-semibold">{quote ? formatMinor(quote.subtotal, quote.currency) : formatMerchPrice(subtotal.amount, subtotal.currency)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Shipping</dt><dd className="font-semibold">{quote ? formatMinor(quote.shipping, quote.currency) : "Enter your address"}</dd></div>
                  {quote && (
                    <div className="flex justify-between text-[17px] font-bold border-t border-border/50 pt-3"><dt>Total</dt><dd>{formatMinor(quote.total, quote.currency)}</dd></div>
                  )}
                </dl>
                {quote?.delivery.minDays != null && quote.delivery.maxDays != null && (
                  <p className="text-[13px] text-muted-foreground mt-3" role="status">Estimated delivery: {quote.delivery.minDays} to {quote.delivery.maxDays} days after printing.</p>
                )}
              </aside>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ShopMerchCheckout;
