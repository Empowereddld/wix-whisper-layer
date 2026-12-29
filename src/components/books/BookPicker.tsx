import { useId } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMerchProducts } from "@/hooks/useMerchProducts";
import { chooseEdition } from "@/lib/bookEditions";
import { formatMerchPrice, merchImageUrl } from "@/lib/merch";
import { TRANSLATED_LANGUAGES } from "@/lib/translatedResources";
import { useMerchCartStore } from "@/stores/merchCartStore";

const nativeName = (language: string) => TRANSLATED_LANGUAGES.find((l) => language === l.english || language.startsWith(`${l.english} and `))?.native;

const Picker = ({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string; native?: string }>; onChange: (value: string) => void }) => {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id} className="text-[13px] font-bold text-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="mt-1.5 h-12 bg-background text-[15px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} className="min-h-11 text-[15px]">
              {o.label}{o.native && <> (<bdi>{o.native}</bdi>)</>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

/** Printed books: choose the book, then its language and format. The choice lives in the page address so it can be shared. */
const BookPicker = () => {
  const { data, isLoading, error, refetch } = useMerchProducts();
  const [params, setParams] = useSearchParams();
  const addItem = useMerchCartStore((s) => s.addItem);
  const openCart = useMerchCartStore((s) => s.openCart);

  const books = (data ?? []).filter((p) => p.node.kind === "book").map((p) => p.node);
  const choice = chooseEdition(books, { book: params.get("book"), language: params.get("language"), format: params.get("format") });

  const choose = (key: "book" | "language" | "format", value: string) =>
    setParams((previous) => { const next = new URLSearchParams(previous); next.set(key, value); return next; }, { replace: true, preventScrollReset: true });

  const add = async () => {
    if (!choice?.variant.printReady) return;
    const { book, variant } = choice;
    await addItem({
      // The cart shows the chosen edition's own cover.
      product: { node: { ...book, images: { edges: variant.images.slice(0, 1).map((node) => ({ node })) }, variants: { edges: [{ node: variant }] } } },
      variantId: variant.id, variantTitle: variant.title, price: variant.price, quantity: 1, selectedOptions: variant.selectedOptions,
    });
    toast.success("Added to cart", { description: `${book.title} (${variant.title})` });
    openCart();
  };

  return (
    <section id="order-books" aria-labelledby="order-books-title" className="py-10 md:py-16 scroll-mt-24">
      <div className="max-w-[1100px] mx-auto px-6 md:px-10">
        <div className="rounded-2xl bg-primary/10 p-6 md:p-10">
          <h2 id="order-books-title" className="text-[26px] md:text-[34px] font-black text-deep-purple leading-[1.12] mb-2">Order a Printed Book</h2>
          <p className="text-[15px] md:text-[16px] text-foreground/80 leading-[1.7] mb-7 max-w-[620px]">Pick a book, then the language you want to read it in.</p>

          {isLoading ? (
            <div role="status" className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /><span className="sr-only">Loading books</span></div>
          ) : error || !choice ? (
            <div className="py-10">
              <p className="text-[15px] font-semibold text-foreground mb-4">{error ? "We couldn't load the books just now." : "Printed books are not available in your region right now."}</p>
              {error && <Button onClick={() => refetch()} className="h-11">Try again</Button>}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr] gap-8 lg:gap-12 items-center">
              <div className="aspect-square rounded-xl bg-background overflow-hidden">
                {choice.variant.images[0] && (
                  <img key={choice.variant.id} src={merchImageUrl(choice.variant.images[0].url, 700)} width={600} height={600} loading="lazy"
                    alt={`Cover of ${choice.book.title}, ${choice.language} ${choice.format.toLowerCase()}`} className="h-full w-full object-contain p-4" />
                )}
              </div>
              <div className="space-y-5">
                <Picker label="Book" value={choice.book.handle} onChange={(v) => choose("book", v)} options={books.map((b) => ({ value: b.handle, label: b.title }))} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Picker label="Language" value={choice.language} onChange={(v) => choose("language", v)} options={choice.languages.map((l) => ({ value: l, label: l, native: nativeName(l) }))} />
                  <Picker label="Format" value={choice.format} onChange={(v) => choose("format", v)} options={choice.formats.map((f) => ({ value: f, label: f }))} />
                </div>
                <p className="text-[14px] md:text-[15px] text-foreground/80 leading-[1.7]">{choice.book.description}</p>
                <div className="flex flex-wrap items-center gap-5">
                  <p aria-live="polite" className="text-[24px] md:text-[28px] font-bold text-foreground">{formatMerchPrice(choice.variant.price.amount, choice.variant.price.currencyCode)}</p>
                  <Button onClick={add} disabled={!choice.variant.printReady} className="h-12 px-8 bg-deep-purple text-deep-purple-foreground hover:bg-deep-purple/90 text-[14px] font-semibold">{choice.variant.printReady ? "Add to Cart" : "Available Soon"}</Button>
                </div>
                <p className="text-[13px] text-muted-foreground">Printed to order. Shipping is calculated at checkout.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default BookPicker;
