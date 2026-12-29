import { Link } from "react-router-dom";
import Header from "@/components/Header";
import WaitingListPromo from "@/components/WaitingListPromo";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import ChoosePathCTA from "@/components/ChoosePathCTA";
import MerchProductGrid from "@/components/merch/MerchProductGrid";
import { BookSetCard } from "@/components/books/BookSet";
import BookPicker from "@/components/books/BookPicker";
import BookCardAddToCart from "@/components/books/BookCardAddToCart";
import MerchCartDrawer from "@/components/merch/MerchCartDrawer";
import MerchCartButton from "@/components/merch/MerchCartButton";
import { useLocalPrice } from "@/hooks/useLocalPrice";
import { GUIDE_VISIBLE } from "@/lib/waitingList";
import { BOOKS } from "@/lib/booksCatalogue";
import coverGuide from "@/assets/book-parent-guidebook.webp";

const eyebrow = "text-[11px] md:text-[12px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3";
const heading = "text-[28px] md:text-[36px] lg:text-[42px] font-black text-foreground leading-[1.1]";
const card = "flex flex-col bg-muted rounded-xl border border-border/40 overflow-hidden";
const primaryButton = "inline-flex items-center justify-center min-h-11 px-6 bg-deep-purple text-deep-purple-foreground text-[13px] font-semibold rounded-md hover:bg-deep-purple/90 transition-colors duration-200";
const textLink = "inline-flex items-center min-h-11 text-[13px] font-semibold text-primary underline underline-offset-4 hover:text-primary/80";

/** Every book card opens its own product page, where the language and format can be chosen. */
const bookProductLink = (handle: string) => `/shop/merch/${encodeURIComponent(handle)}`;

const ShopAll = () => {
  const localPrice = useLocalPrice();
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead
        title="Shop All DLD Books, Guides & Merch | Empowered DLD"
        description="Browse everything in the Empowered DLD shop in one place: the Living Life with DLD storybooks, the Parent Guidebook, and DLD awareness merch."
        path="/shop/all"
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Shop", path: "/shop" },
          { name: "Shop All", path: "/shop/all" },
        ]}
      />
      <Header />
      <main className="flex-1">
        <section className="bg-deep-purple py-20 md:py-24">
          <div className="container px-6 md:px-8 flex flex-col items-center text-center gap-5">
            <p className="text-[11px] md:text-[12px] font-bold uppercase tracking-[0.22em] text-white/60">SHOP ALL</p>
            <h1 className="text-[32px] md:text-[48px] lg:text-[56px] font-black text-white leading-[1.1] max-w-[800px]">Everything in One Place</h1>
            <p className="text-[14px] md:text-[16px] text-white/80 leading-[1.7] max-w-[620px]">
              Storybooks, the Parent Guidebook, and awareness merch that help more people understand Developmental Language Disorder.
            </p>
            <nav aria-label="Shop sections" className="flex flex-wrap justify-center gap-3 mt-2">
              {[
                ["Books", "#books"],
                ["Parent Guidebook", "#guidebook"],
                ...(GUIDE_VISIBLE ? [["Parent audio guide", "#audio-guide"]] : []),
                ["Merch", "#shop"],
              ].map(([label, href]) => (
                <a key={href} href={href} className="inline-flex items-center justify-center min-h-11 px-5 rounded-md border border-white/40 text-white text-[13px] font-semibold hover:bg-white/10 transition-colors duration-200">{label}</a>
              ))}
            </nav>
          </div>
        </section>

        <section id="books" className="py-16 md:py-24 bg-background scroll-mt-24">
          <div className="max-w-[1300px] mx-auto px-6 md:px-8">
            <div className="mb-10 md:mb-14 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className={eyebrow}>LIVING LIFE WITH DLD</p>
                <h2 className={heading}>Storybooks</h2>
              </div>
              <Link to="/shop/books" className={textLink}>Read about each book</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
              {BOOKS.map((book) => (
                <article key={book.id} className={card}>
                  <Link to={bookProductLink(book.merchHandle)} className="relative block aspect-square bg-white overflow-hidden" aria-label={`Choose a language and format for ${book.name}`}>
                    <img src={book.image} alt={`Cover of ${book.name}`} loading="lazy" className="absolute inset-0 w-full h-full object-contain p-5" />
                  </Link>
                  <div className="p-6 flex flex-col flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">Book {book.position}</p>
                    <h3 className="text-[18px] font-bold text-foreground leading-tight mb-2"><Link to={bookProductLink(book.merchHandle)} className="hover:text-primary transition-colors">{book.name}</Link></h3>
                    <p className="text-[13px] md:text-[14px] text-muted-foreground leading-relaxed mb-5 flex-1">{book.description}</p>
                    <BookCardAddToCart handle={book.merchHandle} name={book.name} className={primaryButton} />
                    <Link to={bookProductLink(book.merchHandle)} className={`${textLink} justify-center`}>More languages and formats</Link>
                  </div>
                </article>
              ))}
            </div>
            <BookSetCard className="mt-6 md:mt-8" />
          </div>
        </section>

        <BookPicker />

        <section id="guidebook" className="py-16 md:py-24 bg-primary/5 scroll-mt-24">
          <div className="max-w-[1300px] mx-auto px-6 md:px-8">
            <div className="mb-10 md:mb-14">
              <p className={eyebrow}>FOR PARENTS</p>
              <h2 className={heading}>Parent Guidebook</h2>
            </div>
            <article className="flex flex-col md:flex-row bg-background rounded-xl border border-border/40 overflow-hidden">
              <div className="md:w-[320px] flex-shrink-0 bg-white flex items-center justify-center p-6">
                <img src={coverGuide} alt="Cover of Dan and the Paper Airplane: Parent Guidebook" loading="lazy" className="max-h-[300px] w-auto object-contain rounded-md" />
              </div>
              <div className="p-6 md:p-10 flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">Digital guide</p>
                <h3 className="text-[20px] md:text-[24px] font-bold text-foreground leading-tight mb-3">Dan and the Paper Airplane: Parent Guidebook</h3>
                <p className="text-[14px] md:text-[15px] text-muted-foreground leading-relaxed max-w-[560px] mb-4">
                  A practical companion for parents with conversation prompts, strategies, and confidence-building activities to use alongside Dan and the Paper Airplane.
                </p>
                <p className="text-[17px] font-bold text-foreground mb-5">{localPrice(999).label}</p>
                <div><Link to="/shop/parent-guidebook" className={primaryButton}>View the Parent Guidebook</Link></div>
              </div>
            </article>
          </div>
        </section>

        <WaitingListPromo />
        <MerchProductGrid />

        <section className="pb-16 md:pb-24 bg-background">
          <div className="max-w-[1300px] mx-auto px-6 md:px-8">
            <div className="rounded-xl border border-border/40 bg-muted p-6 md:p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-[18px] md:text-[20px] font-bold text-foreground mb-1">Ordering for a school, clinic, or organization?</h2>
                <p className="text-[14px] text-muted-foreground">Ask about bulk orders of the Living Life with DLD books.</p>
              </div>
              <Link to="/shop/bulk-orders" className={primaryButton}>Explore Bulk Orders</Link>
            </div>
          </div>
        </section>

        <ChoosePathCTA />
      </main>
      <Footer />
      <MerchCartDrawer />
      <MerchCartButton />
    </div>
  );
};

export default ShopAll;
