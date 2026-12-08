import { Link } from 'react-router-dom';
import { useCatalog } from '@/context/CatalogContext';
import { useWishlist } from '@/context/WishlistContext';
import ProductCard from '@/components/ProductCard';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Saved() {
  usePageTitle('Saved');
  const { products } = useCatalog();
  const { saved, recent } = useWishlist();
  const savedProducts = saved.map((id) => products.find((p) => p.id === id)).filter((p) => p !== undefined);
  const recentProducts = recent
    .filter((id) => !saved.includes(id))
    .map((id) => products.find((p) => p.id === id))
    .filter((p) => p !== undefined)
    .slice(0, 4);

  return (
    <div className="container-site storefront-section">
      <header className="mb-7 border-b border-bone/15 pb-6 sm:mb-9">
        <h1 className="storefront-title">Saved pieces</h1>
        <p className="mt-3 text-sm text-bone/75">Tap the heart on any piece to save it on this device.</p>
      </header>

      {savedProducts.length === 0 ? (
        <div className="card-surface px-5 py-14 text-center sm:py-20">
          <h2 className="text-xl font-bold tracking-tight text-bone">Nothing saved yet</h2>
          <Link to="/shop" className="btn-primary mt-5">Browse the collection</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {recentProducts.length > 0 && (
        <section className="mt-16 border-t border-bone/15 pt-7 sm:mt-20">
          <h2 className="mb-6 text-2xl font-bold tracking-tight text-bone">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {recentProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
