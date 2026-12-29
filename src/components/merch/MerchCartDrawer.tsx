import { useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Minus, Plus, Trash2, ShoppingBag, Lock } from "lucide-react";
import { useMerchCartStore } from "@/stores/merchCartStore";
import { formatMerchPrice } from "@/lib/merch";
import { COPIES_MESSAGE, tooManyCopies } from "../../../supabase/functions/_shared/merchBundles";
import { useCartItemImage, useCartItemPrice, useCartSubtotal, useSetNotSoldHere, useUnavailableCartItems } from "@/hooks/useMerchProducts";
import { getMerchDisplayTitle } from "./MerchProductTitle";

const MerchCartDrawer = () => {
  const isOpen = useMerchCartStore((state) => state.isOpen);
  const closeCart = useMerchCartStore((state) => state.closeCart);
  const items = useMerchCartStore((state) => state.items);
  const updateQuantity = useMerchCartStore((state) => state.updateQuantity);
  const removeItem = useMerchCartStore((state) => state.removeItem);
  const priceOf = useCartItemPrice();
  const subtotal = useCartSubtotal();
  const notSoldHere = useSetNotSoldHere();
  const overLimit = tooManyCopies(items);
  const navigate = useNavigate();
  const unavailable = useUnavailableCartItems();
  const imageOf = useCartItemImage();

  const handleCheckout = () => {
    closeCart();
    navigate("/shop/merch/checkout");
  };

  return (
    <Sheet open={isOpen} onOpenChange={(o) => !o && closeCart()}>
      <SheetContent className="w-full sm:max-w-md flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border/50">
          <SheetTitle className="flex items-center gap-2 text-foreground">
            <ShoppingBag className="h-5 w-5" />
            Your Cart
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <ShoppingBag className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-[15px] font-semibold text-foreground mb-1">Your cart is empty</p>
            <p className="text-[13px] text-muted-foreground">Add a tee, mug, or tote to get started.</p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-3 p-3 rounded-lg bg-muted/50"
                >
                  <img
                    src={imageOf(item)}
                    alt={getMerchDisplayTitle(item.product.node.handle, item.product.node.title)}
                    className="h-20 w-20 rounded-md object-cover flex-shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-foreground leading-tight">
                      {getMerchDisplayTitle(item.product.node.handle, item.product.node.title)}
                    </p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      {item.selectedOptions.map((o) => o.value).join(" • ")}
                    </p>
                    {unavailable.has(item.variantId) && <p className="text-[12px] font-semibold text-destructive mt-1">{notSoldHere(item.variantId) ? "Available for delivery in Canada only" : "Not available to order yet"}</p>}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1.5 bg-background rounded-md border border-border">
                        <button
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-[13px] font-semibold w-5 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-[14px] font-bold text-foreground">
                        {formatMerchPrice(
                          (parseFloat(priceOf(item).amount) * item.quantity).toFixed(2),
                          priceOf(item).currencyCode
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeItem(item.variantId)}
                    className="text-muted-foreground hover:text-destructive self-start"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t border-border/50 px-6 py-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[14px] text-muted-foreground">Subtotal</span>
                <span className="text-[18px] font-bold text-foreground">
                  {formatMerchPrice(subtotal.amount, subtotal.currency)}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">Shipping is calculated at checkout.</p>
              {unavailable.size > 0 && <p role="status" className="text-[13px] font-semibold text-destructive">Remove the items that are not available {[...unavailable].every(notSoldHere) ? "in your region" : "yet"} to continue.</p>}
              {overLimit && <p role="status" className="text-[13px] font-semibold text-destructive">{COPIES_MESSAGE} Lower a quantity to continue.</p>}
              <Button
                onClick={handleCheckout}
                disabled={items.length === 0 || unavailable.size > 0 || overLimit}
                className="w-full h-12 bg-deep-purple text-white hover:bg-deep-purple/90 font-semibold text-[14px]"
              >
                <Lock className="h-4 w-4 mr-2" />
                Checkout
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default MerchCartDrawer;
