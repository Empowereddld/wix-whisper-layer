import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, Loader2, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NoIndexHead from "@/components/NoIndexHead";
import { formatMinor } from "@/lib/merch";
import { useMerchCartStore } from "@/stores/merchCartStore";

type Order = { currency: string; total: number; items: Array<{ title: string; variantTitle: string; quantity: number; includes?: string[] }> };

// Merch order confirmation: the payment is checked on the server before anything is shown.
const ShopMerchOrderConfirmed = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    // Keep the checkout reference out of history and analytics.
    window.history.replaceState(null, "", window.location.pathname);
    if (!sessionId) { setStatus("error"); return; }
    let cancelled = false, timer: number | undefined, attempts = 0;
    const verify = async () => {
      attempts += 1;
      const { data, error } = await supabase.functions.invoke("merch-checkout", { body: { action: "confirm", session_id: sessionId } });
      if (cancelled) return;
      if (!error && data?.state === "pending") {
        if (attempts < 40) timer = window.setTimeout(verify, 5000); else setStatus("error");
        return;
      }
      if (error || data?.state !== "paid") { setStatus("error"); return; }
      useMerchCartStore.getState().clearCart();
      setOrder(data.order); setStatus("success");
    };
    verify();
    return () => { cancelled = true; if (timer) window.clearTimeout(timer); };
  }, [searchParams]);

  return (
    <div className="min-h-screen flex flex-col">
      <NoIndexHead title="Order confirmed | Empowered DLD Merch" />
      <Header />
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6 py-16">
          {status === "verifying" && (<>
            <Loader2 className="h-16 w-16 text-primary animate-spin mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">Confirming your payment…</h1>
            <p className="text-muted-foreground" role="status">This page will update automatically. Please keep it open.</p>
          </>)}
          {status === "success" && order && (<>
            <CheckCircle className="h-16 w-16 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">Thank you for your order! 💜</h1>
            <p className="text-muted-foreground">Your order is on its way to be printed. Your payment receipt has been sent to your email.</p>
            <ul className="text-left bg-muted/50 rounded-lg border border-border/40 p-5 space-y-2 text-[14px]">
              {order.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>{item.quantity} × {item.title}{/default title/i.test(item.variantTitle) ? "" : ` (${item.variantTitle})`}{item.includes && <span className="block text-[13px] text-muted-foreground">Includes: {item.includes.join(", ")}</span>}</span>
                </li>
              ))}
              <li className="flex justify-between font-bold border-t border-border/50 pt-2"><span>Total paid</span><span>{formatMinor(order.total, order.currency)}</span></li>
            </ul>
            <Link to="/shop/merch" className="inline-flex items-center justify-center h-11 px-7 bg-deep-purple text-white text-[14px] font-semibold rounded-md hover:bg-deep-purple/90">Back to merch</Link>
          </>)}
          {status === "error" && (<>
            <XCircle className="h-16 w-16 text-destructive mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">We couldn't confirm this order</h1>
            <p className="text-muted-foreground">If you completed payment, your order is still being processed and your receipt will arrive by email. Otherwise you have not been charged.</p>
            <Link to="/contact" className="inline-flex items-center justify-center h-11 px-7 border border-border text-[14px] font-semibold rounded-md">Contact us</Link>
          </>)}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ShopMerchOrderConfirmed;
