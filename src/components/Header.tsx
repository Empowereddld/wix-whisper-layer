import { Button } from "@/components/ui/button";
import { Menu, X, ShoppingBag, ChevronDown } from "lucide-react";
import { lazy, Suspense, useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import logoImage from "@/assets/empowered-logo.webp";
import { useAuth } from "@/contexts/AuthContext";

import { useMerchCartStore } from "@/stores/merchCartStore";

const MerchCartDrawer = lazy(() => import("@/components/merch/MerchCartDrawer"));

const whoWeServeLinks: { label: string; href: string; separator?: boolean }[] = [
  { label: "For Parents", href: "/for-parents" },
  { label: "For Therapists", href: "/for-therapists" },
  { label: "For Educators", href: "/for-educators" },
  { label: "For Organizations", href: "/for-organizations" },
  { label: "Why Empowered DLD", href: "/why-empowered-dld", separator: true },
];

const resourcesLinks = [
  { label: "Podcasts", href: "/resources/podcasts" },
  { label: "Free Course", href: "/resources/free-course" },
  { label: "Downloadables", href: "/resources/downloadables" },
  { label: "Blogs", href: "/resources/blog" },
  { label: "Translated Resources", href: "/translated-resources" },
];

const shopLinks = [
  { label: "Books", href: "/shop/books" },
  { label: "Parent Guidebook", href: "/shop/parent-guidebook" },
  { label: "Bulk Orders", href: "/shop/bulk-orders" },
  { label: "Merch", href: "/shop/merch" },
  { label: "Educational App", href: "/storypros" },
];

const navLinks = [
  { label: "HOME", href: "/" },
  { label: "WHO WE SERVE", href: "/who-we-serve", children: whoWeServeLinks },
  { label: "RESOURCES", href: "/resources", children: resourcesLinks },
  { label: "SHOP", href: "/shop", children: shopLinks },
  { label: "MUSIC", href: "/music" },
  { label: "WORK WITH US", href: "/work-with-us" },
  { label: "ABOUT DLD", href: "/about-dld" },
  { label: "CONTACT", href: "/contact" },
];

const mobileNavLinks = [
  { label: "HOME", href: "/" },
  { label: "WHO WE SERVE", href: "/who-we-serve", children: whoWeServeLinks },
  { label: "RESOURCES", href: "/resources", children: resourcesLinks },
  { label: "SHOP", href: "/shop", children: shopLinks },
  { label: "MUSIC", href: "/music" },
  { label: "WORK WITH US", href: "/work-with-us" },
  { label: "ABOUT DLD", href: "/about-dld" },
  { label: "WHY EMPOWERED DLD", href: "/why-empowered-dld" },
  { label: "CONTACT", href: "/contact" },
];

const Header = ({ purchaseFocused = false }: { purchaseFocused?: boolean }) => {
  const { session } = useAuth();
  const signupHref = "/signup";
  const loginHref = "/login";
  const libraryHref = "/hub";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileSubOpen, setMobileSubOpen] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const openCart = useMerchCartStore((state) => state.openCart);
  const count = useMerchCartStore((state) => state.getItemCount());
  const cartOpen = useMerchCartStore((state) => state.isOpen);
  const [cartLoaded, setCartLoaded] = useState(cartOpen);

  // Keep the drawer mounted after its first use so exit and focus restoration can finish.
  useEffect(() => {
    if (cartOpen) setCartLoaded(true);
  }, [cartOpen]);
  useEffect(() => {
    setMobileOpen(false);
    setOpenDropdown(null);
    setMobileSubOpen(null);
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1280px)");
    const reset = () => {
      setMobileOpen(false);
      setOpenDropdown(null);
    };
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);

  const cartButton = (
    <button
      className="header-cart relative text-primary"
      aria-label="Shopping cart"
      aria-haspopup="dialog"
      onClick={() => {
        if (mobileOpen) {
          menuTrigger.current?.focus();
          setMobileOpen(false);
        }
        openCart();
      }}
    >
      <ShoppingBag size={21} aria-hidden="true" />
      <span>{count}</span>
    </button>
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMobileOpen(false);
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      <header
        ref={headerRef}
        className={`site-head sticky top-0 z-50 h-[70px] lg:h-[80px] bg-background backdrop-blur-md border-b border-border/20 ${purchaseFocused ? "" : "dld-head"}`}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (mobileOpen) {
            setMobileOpen(false);
            menuTrigger.current?.focus();
          }
          if (openDropdown) {
            dropdownRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus();
            setOpenDropdown(null);
          }
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
            setOpenDropdown(null);
            setMobileOpen(false);
          }
        }}
      >
        <div className="max-w-[1400px] mx-auto px-4 lg:px-6 h-full flex items-center justify-between gap-6">
          <Link to="/" className="flex-shrink-0">
            <img src={logoImage} alt="Empowered DLD" className="h-[32px] lg:h-[38px] w-auto" />
          </Link>

          <nav
            className={`hidden xl:flex items-center gap-4 2xl:gap-6 ${purchaseFocused ? "[&_a]:text-muted-foreground" : ""}`}
            ref={dropdownRef}
          >
            {navLinks.map((link) =>
              link.children ? (
                <div key={link.label} className="relative flex items-center">
                  <Link
                    to={link.href}
                    className="text-[13px] font-medium tracking-[0.06em] text-foreground/80 hover:text-primary transition-colors duration-200 whitespace-nowrap"
                  >
                    {link.label}
                  </Link>
                  <button
                    className="p-1 text-foreground/80 hover:text-primary transition-colors duration-200"
                    onClick={() => setOpenDropdown(openDropdown === link.label ? null : link.label)}
                    aria-label={`Show submenu — ${link.label}`}
                    aria-expanded={openDropdown === link.label}
                    aria-controls={openDropdown === link.label ? "site-submenu" : undefined}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${openDropdown === link.label ? "rotate-180" : ""}`}
                    />
                  </button>
                  {openDropdown === link.label && (
                    <div
                      id="site-submenu"
                      className="absolute top-full left-0 mt-2 bg-background border border-border/30 rounded-lg shadow-lg py-2 min-w-[200px] z-50"
                    >
                      {link.children.map((child: { label: string; href: string; separator?: boolean }) => (
                        <div key={child.label}>
                          {child.separator && <div className="border-t border-border/20 my-1" />}
                          <Link
                            to={child.href}
                            className="block px-4 py-2.5 text-[13px] font-medium text-foreground/70 hover:bg-accent hover:text-primary transition-colors"
                            onClick={() => setOpenDropdown(null)}
                          >
                            {child.label}
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-[13px] font-medium tracking-[0.04em] text-foreground/80 hover:text-primary transition-colors duration-200 whitespace-nowrap"
                >
                  {link.label}
                </Link>
              ),
            )}

            {cartButton}

            {session ? (
              <Button
                asChild
                variant="outline"
                size="default"
                className="rounded-md h-10 px-7 text-[12px] font-semibold tracking-[0.08em] border-primary text-primary bg-transparent hover:bg-primary hover:text-primary-foreground transition-all duration-300 ml-2 whitespace-nowrap"
              >
                <Link to={libraryHref}>MY LIBRARY</Link>
              </Button>
            ) : (
              <div className="flex items-center gap-3 xl:gap-4 ml-2">
                <Link
                  to={loginHref}
                  className="text-[12px] xl:text-[13px] font-medium tracking-[0.04em] text-foreground/80 hover:text-primary transition-colors duration-200 whitespace-nowrap"
                >
                  Log in
                </Link>
                <Button
                  asChild
                  variant={purchaseFocused ? "outline" : "default"}
                  size="default"
                  className={`rounded-md h-10 px-5 text-[12px] font-semibold tracking-[0.08em] transition-all duration-300 whitespace-nowrap ${purchaseFocused ? "border-border text-muted-foreground bg-transparent" : "bg-primary text-primary-foreground hover:bg-primary/90"}`}
                >
                  <Link to={signupHref}>JOIN THE LIBRARY</Link>
                </Button>
              </div>
            )}
          </nav>

          <button
            className="xl:hidden p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
            onClick={() => setMobileOpen(!mobileOpen)}
            ref={menuTrigger}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "mobile-navigation" : undefined}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-navigation"
            className="xl:hidden bg-background border-b border-border/30 px-6 pb-6 pt-4 flex flex-col gap-4 max-h-[75vh] overflow-y-auto shadow-[var(--shadow-elevated)]"
          >
            {mobileNavLinks.map((link) =>
              link.children ? (
                <div key={link.label}>
                  <div className="flex items-center justify-between">
                    <Link
                      to={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 text-[14px] font-semibold"
                    >
                      {link.label}
                    </Link>
                    <button
                      className="grid place-items-center w-12 h-12"
                      onClick={() => setMobileSubOpen(mobileSubOpen === link.label ? null : link.label)}
                      aria-label={`Show submenu — ${link.label}`}
                      aria-expanded={mobileSubOpen === link.label}
                      aria-controls={mobileSubOpen === link.label ? "mobile-submenu" : undefined}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${mobileSubOpen === link.label ? "rotate-180" : ""}`}
                      />
                    </button>
                  </div>
                  {mobileSubOpen === link.label && (
                    <div id="mobile-submenu" className="pl-4 flex flex-col">
                      {link.children.map((child) => (
                        <Link
                          key={child.label}
                          to={child.href}
                          className="text-[13px] font-medium text-foreground/60 py-1"
                          onClick={() => setMobileOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-[14px] font-semibold text-foreground py-1"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              ),
            )}
            <div className="flex items-center gap-4 pt-2 border-t border-border/20 mt-2">
              {cartButton}
              {session ? (
                <Button
                  asChild
                  variant="outline"
                  className="flex-1 font-bold text-[12px] tracking-[0.1em] border-primary text-primary bg-transparent hover:bg-primary hover:text-primary-foreground"
                >
                  <Link to={libraryHref} onClick={() => setMobileOpen(false)}>
                    MY LIBRARY
                  </Link>
                </Button>
              ) : (
                <div className="flex-1 flex flex-col gap-2">
                  <Button
                    asChild
                    variant={purchaseFocused ? "outline" : "default"}
                    className="font-bold text-[12px] tracking-[0.1em]"
                  >
                    <Link to={signupHref} onClick={() => setMobileOpen(false)}>
                      JOIN THE LIBRARY
                    </Link>
                  </Button>
                  <Link
                    to={loginHref}
                    onClick={() => setMobileOpen(false)}
                    className="text-center text-[13px] font-medium text-foreground/80 hover:text-primary py-1"
                  >
                    Log in
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>
      {cartLoaded && (
        <Suspense fallback={null}>
          <MerchCartDrawer />
        </Suspense>
      )}
    </>
  );
};

export default Header;
