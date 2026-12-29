import { useParams, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import MerchProductDetail from "@/components/merch/MerchProductDetail";
import MerchCartDrawer from "@/components/merch/MerchCartDrawer";
import MerchCartButton from "@/components/merch/MerchCartButton";
import { BookSetCanadaOnly } from "@/components/books/BookSet";
import { BOOK_SET, BOOK_SET_PATH } from "@/lib/bookSet";
import { useRegionStore } from "@/stores/regionStore";
import { useMerchProduct, useMerchProducts } from "@/hooks/useMerchProducts";
import { getMerchDisplayTitle } from "@/components/merch/MerchProductTitle";

const ShopMerchProduct = () => {
  const { handle } = useParams();
  const { data: product, isLoading, error } = useMerchProduct(handle);
  const { data: products } = useMerchProducts();
  const region = useRegionStore((s) => s.countryCode);
  const canadaOnly = handle === BOOK_SET.handle && !BOOK_SET.prices[region] && !!products;

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </main>
        <Footer />
        <MerchCartButton />
      </div>
    );
  }

  if (canadaOnly) {
    return (
      <div className="min-h-screen flex flex-col">
        <SEOHead title={`${BOOK_SET.title} | Empowered DLD Shop`} description="All four Living Life with DLD storybooks and the printed Parent Guidebook in English paperback, sold together in Canada." path={BOOK_SET_PATH} type="product" />
        <Header />
        <main className="flex-1"><BookSetCanadaOnly products={products} /></main>
        <Footer />
        <MerchCartDrawer />
        <MerchCartButton />
      </div>
    );
  }

  if (!product || error) return <Navigate to="/shop/merch" replace />;
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead
        title={`${getMerchDisplayTitle(product.handle, product.title)} | Empowered DLD Shop`}
        description={product.description}
        path={`/shop/merch/${product.handle}`}
        type="product"
      />
      <Header />
      <main className="flex-1">
        <MerchProductDetail product={product} />
      </main>
      <Footer />
      <MerchCartDrawer />
      <MerchCartButton />
    </div>
  );
};

export default ShopMerchProduct;
