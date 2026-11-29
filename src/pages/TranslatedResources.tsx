import { useEffect, useRef } from "react";
import { BookOpen, ChevronDown, ArrowRight, ExternalLink, FileText, Mail, Clock, Languages } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useResources } from "@/hooks/useResources";
import { translationsForLanguage, translatedResourcePath, TRANSLATED_LANGUAGES, languageFromCode, translatedCollectionCounts } from "@/lib/translatedResources";
import { TRANSLATED_BOOKS, UPCOMING_BOOKS, type TranslatedBook, type UpcomingBook } from "@/lib/translatedBooks";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import danAndDaria from "@/assets/dan-and-daria.webp";

type Item = { id: string; title: string; englishTitle?: string; description: string; image?: string | null; href: string };
const cardGrid = "grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch";

const btn =
  "w-full whitespace-normal h-auto min-h-11 px-3 py-2 text-[13px] font-semibold mt-auto";

const Card = ({ item, cta, external }: { item: Item; cta: string; external?: boolean }) => (
  <article className="min-w-0 flex flex-col bg-muted rounded-lg border border-border/40 overflow-hidden">
    {item.image && <div className="aspect-[4/5] p-3 bg-background"><img src={item.image} alt={item.title} loading="lazy" className="w-full h-full object-contain" /></div>}
    <div className="p-4 flex flex-col flex-1">
      <h4 className="text-[15px] font-bold text-foreground leading-snug mb-2 break-words">{item.title}</h4>
      {item.englishTitle && <p className="text-[13px] text-muted-foreground leading-snug mb-2">{item.englishTitle}</p>}
      <p className="text-[13px] text-muted-foreground leading-relaxed mb-4">{item.description}</p>
      <Button asChild className={btn}>
        {external ? <a href={item.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> {cta}</a> : <Link to={item.href}><ArrowRight size={16} /> {cta}</Link>}
      </Button>
    </div>
  </article>
);

const BookCard = ({ book, language }: { book: TranslatedBook; language: string }) => (
  <article className="min-w-0 flex flex-col bg-muted rounded-lg border border-border/40 overflow-hidden">
    <div className="aspect-[4/5] p-3 bg-background"><img src={book.cover} alt={`${book.title} (${language} edition of ${book.englishTitle}) cover`} loading="lazy" className="w-full h-full object-contain" /></div>
    <div className="p-4 flex flex-col flex-1">
      <h4 dir={book.dir} className="text-[15px] font-bold text-foreground leading-snug mb-2 break-words">{book.title}</h4>
      <p className="text-[13px] text-muted-foreground leading-relaxed mb-4">Book {book.book}: {book.englishTitle}</p>
      {book.href ? (
        <Button asChild className={btn}><a href={book.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> View / Buy Book</a></Button>
      ) : <p className="text-[12px] font-semibold text-muted-foreground mt-auto">Purchase link coming soon</p>}
    </div>
  </article>
);

const ComingSoonCard = ({ book, language }: { book: UpcomingBook; language: string }) => (
  <li className="min-w-0 border-l-2 border-primary/30 pl-4 py-1">
    <p className="text-[14px] font-bold text-foreground leading-tight">Book {book.book}: {book.englishTitle}</p>
    <p className="text-[12px] text-muted-foreground mt-1">{language} · {book.stage}</p>
  </li>
);

const CategoryTitle = ({ icon: Icon, title }: { icon: typeof BookOpen; title: string }) => (
  <div className="inline-flex items-center gap-2 bg-primary/10 text-foreground rounded-full px-4 py-2 mb-6">
    <Icon size={18} strokeWidth={1.6} className="text-primary" />
    <h3 className="text-[15px] md:text-[16px] font-bold">{title}</h3>
  </div>
);

const Category = ({ icon: Icon, title, items, cta, external }: { icon: typeof BookOpen; title: string; items: Item[]; cta: string; external?: boolean }) => (
  <div>
    <CategoryTitle icon={Icon} title={title} />
    <div className={cardGrid}>
      {items.map((i) => <Card key={i.id || i.href} item={i} cta={cta} external={external} />)}
    </div>
  </div>
);

const TranslatedResources = () => {
  const { allResources, loading } = useResources();
  const languages = TRANSLATED_LANGUAGES.map((language) => ({
    ...language,
    books: TRANSLATED_BOOKS[language.english] || [],
    upcoming: UPCOMING_BOOKS[language.english] || [],
    resources: translationsForLanguage(allResources, language.english).map((resource) => {
      const original = allResources.find((candidate) => candidate.id === resource.translation_group_id && candidate.languages?.includes("English"));
      return {
        id: resource.id, title: resource.title,
        englishTitle: original && original.title !== resource.title ? original.title : undefined,
        description: resource.description || "", image: resource.thumbnail_url, href: translatedResourcePath(resource),
      };
    }),
  }));
  const counts = translatedCollectionCounts(languages);
  const [params, setParams] = useSearchParams();
  const open = languageFromCode(params.get("lang"))?.id ?? null;
  const refs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!open || loading) return;
    const timer = window.setTimeout(() => refs.current[open]?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start",
    }), 100);
    return () => window.clearTimeout(timer);
  }, [open, loading]);

  const select = (id: string | null) => {
    const language = TRANSLATED_LANGUAGES.find((item) => item.id === id);
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (language) next.set("lang", language.code); else next.delete("lang");
      return next;
    }, { preventScrollReset: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Translated Resources | DLD Resources in Your Native Language | Empowered DLD"
        description="Explore translated children's books, strategy posters, and educational resources about Developmental Language Disorder (DLD) in many languages."
        path="/translated-resources"
        breadcrumbs={[{ name: "Home", path: "/" }, { name: "Translated Resources", path: "/translated-resources" }]}
      />
      <Header />
      <main>
        <section className="pt-8 pb-12 md:pt-12 md:pb-16">
          <div className="container px-6 md:px-8">
            <div className="grid lg:grid-cols-[minmax(0,400px)_1fr] gap-8 lg:gap-14 items-center">
              <div className="order-1 flex justify-center">
                <div className="relative w-full max-w-[240px] sm:max-w-[320px] lg:max-w-[400px]">
                  <div aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[94%] aspect-square bg-primary/10 rounded-full" />
                  <img src={danAndDaria} alt="Dan and Daria, the Empowered DLD characters" className="relative w-full h-auto" />
                </div>
              </div>
              <div className="order-2">
                <p className="text-[11px] md:text-[12px] font-bold uppercase tracking-[0.22em] text-primary mb-3">Translated Resources</p>
                <h1 className="text-[30px] md:text-[40px] lg:text-[44px] font-black text-foreground leading-[1.1] mb-5 max-w-[620px]">DLD Resources in Your Native Language</h1>
                <p className="text-[15px] md:text-[16px] leading-[1.8] text-foreground/80 mb-3 max-w-[680px]">
                  Everyone deserves access to information about Developmental Language Disorder (DLD) in a language they understand.
                </p>
                <p className="text-[15px] md:text-[16px] leading-[1.8] text-foreground/80 max-w-[680px]">
                  Explore our growing collection of translated children's books, strategy posters, and educational resources, made possible through collaborations with generous volunteers and partners around the world.
                </p>
              </div>
            </div>
            <dl aria-label="Translation collection summary" className="mt-10 md:mt-12 grid grid-cols-1 min-[480px]:grid-cols-3 gap-5 border-y border-border py-5">
              {[{ count: counts.languages, label: "languages represented" }, { count: counts.books, label: "published translated books" }, { count: loading ? "…" : counts.resources, label: "free translated resources" }].map((stat) => (
                <div key={stat.label} className="flex items-baseline gap-3">
                  <dd className="text-[28px] font-bold text-primary">{stat.count}</dd>
                  <dt className="text-[13px] text-muted-foreground leading-snug">{stat.label}</dt>
                </div>
              ))}
            </dl>
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {languages.map((l) => (
                  <Button
                    variant="ghost"
                    key={l.id}
                    onClick={() => select(l.id)}
                    aria-pressed={open === l.id}
                    className={`h-auto min-h-[64px] whitespace-normal rounded-lg border px-3 py-2 flex flex-col items-center justify-center transition-colors ${
                      open === l.id ? "bg-primary text-primary-foreground border-primary" : "bg-muted border-border/40 text-foreground hover:border-primary"
                    }`}
                  >
                    <span lang={l.code} dir={l.dir} className="text-[16px] font-bold leading-tight">{l.native}</span>
                    <span className={`text-[12px] ${open === l.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{l.english}</span>
                  </Button>
                ))}
              </div>
          </div>
        </section>

        <section className="pb-20 md:pb-[120px]">
          <div className="container px-6 md:px-8 flex flex-col gap-3">
            {languages.map((l) => {
              const isOpen = open === l.id;
              const empty = l.books.length === 0 && l.upcoming.length === 0 && l.resources.length === 0;
              const countLabel = [
                l.books.length ? `${l.books.length} published ${l.books.length === 1 ? "book" : "books"}` : null,
                !loading && l.resources.length ? `${l.resources.length} free ${l.resources.length === 1 ? "resource" : "resources"}` : null,
                l.upcoming.length ? `${l.upcoming.length} upcoming ${l.upcoming.length === 1 ? "book" : "books"}` : null,
              ].filter(Boolean).join(" · ");
              return (
                <div id={`language-${l.code}`} key={l.id} ref={(el) => (refs.current[l.id] = el)} className="scroll-mt-28 rounded-xl border border-border/40 overflow-hidden">
                  <Button
                    variant="ghost"
                    onClick={() => select(isOpen ? null : l.id)}
                    aria-expanded={isOpen}
                    aria-controls={`language-content-${l.code}`}
                    className={`h-auto min-h-14 whitespace-normal w-full flex items-center justify-between gap-4 px-5 md:px-8 py-4 md:py-5 text-left transition-colors ${
                      isOpen ? "bg-deep-purple text-deep-purple-foreground" : "bg-muted text-foreground hover:bg-primary/10"
                    }`}
                  >
                    <span className="min-w-0 flex flex-col gap-1">
                      <span className="text-[18px] md:text-[24px] font-bold"><span dir={l.dir}>{l.native}</span> | {l.english}</span>
                      {countLabel && <span className={`text-[12px] md:text-[13px] font-normal leading-relaxed ${isOpen ? "text-deep-purple-foreground/80" : "text-muted-foreground"}`}>{countLabel}</span>}
                    </span>
                    <ChevronDown size={22} className={`shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                  </Button>
                  {isOpen && (
                    <div id={`language-content-${l.code}`} className="bg-background px-5 md:px-8 py-8">
                      {loading ? <p role="status" className="text-muted-foreground">Loading resources...</p> : empty ? (
                        <p className="text-[15px] text-muted-foreground leading-relaxed">
                          {l.english} resources are being prepared and will be added here soon.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-10">
                          {l.books.length > 0 && (
                            <div>
                              <CategoryTitle icon={BookOpen} title="Children's Books" />
                              <div className={cardGrid}>{l.books.map((b) => <BookCard key={b.title} book={b} language={l.english} />)}</div>
                            </div>
                          )}
                          {l.resources.length > 0 && <Category icon={FileText} title="Free Posters & Educational Resources" items={l.resources} cta="Get Free Resource" />}
                          {l.upcoming.length > 0 && (
                            <section className="border-t border-primary/20 pt-6">
                              <CategoryTitle icon={Clock} title="Coming Soon" />
                              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">{l.upcoming.map((b) => <ComingSoonCard key={b.book} book={b} language={l.english} />)}</ul>
                            </section>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-primary/10 py-12 md:py-16">
          <div className="container px-6 md:px-8 flex flex-col items-center text-center gap-4 md:gap-5">
            <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-background">
              <Languages size={22} strokeWidth={1.6} className="text-primary" />
            </span>
            <h2 className="text-[28px] md:text-[36px] font-black text-deep-purple leading-[1.15]">Want to Help Us Translate More Resources?</h2>
            <p className="text-[15px] md:text-[16px] text-foreground/80 leading-[1.7] max-w-[640px]">
              Thank you to the volunteers and collaborators who have helped make our resources accessible in more languages. If you would like to help translate our educational materials, we would love to hear from you.
            </p>
            <a href="mailto:hello@empowereddld.com" className="inline-flex items-center gap-2 h-12 px-7 bg-primary text-primary-foreground text-[14px] font-semibold rounded-md hover:opacity-90 transition-opacity">
              <Mail size={18} /> Email Us at hello@empowereddld.com
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default TranslatedResources;
