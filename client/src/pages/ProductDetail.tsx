import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCatalog } from '@/context/CatalogContext';
import { useCart } from '@/context/CartContext';
import ProductCard from '@/components/ProductCard';
import Reveal from '@/components/Reveal';
import SizeGuideModal from '@/components/SizeGuideModal';
import { CheckIcon } from '@/components/icons';
import { classNames, formatPrice, getDiscountInfo, productImage, toWebp } from '@/lib/format';
import type { ColorwayName } from '@/types';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { usePageTitle } from '@/lib/usePageTitle';
import { modelSrcSet } from '@/lib/img';
import { colorSoldOut, isSoldOut, productSoldOut } from '@/lib/stock';
import { useWishlist } from '@/context/WishlistContext';
import SaveButton from '@/components/SaveButton';
import ShareButton from '@/components/ShareButton';
import NotifyMe from '@/components/NotifyMe';
import ProductReviews from '@/components/ProductReviews';

// Keyed by slug so moving between products (e.g. via "You may also like")
// starts fresh instead of carrying over the previous piece's colour/size/image.
export default function ProductDetailRoute() {
  const { slug } = useParams();
  return <ProductDetail key={slug} slug={slug} />;
}

function ProductDetail({ slug }: { slug?: string }) {
  const { products, getProduct } = useCatalog();
  const product = slug ? getProduct(slug) : undefined;
  usePageTitle(product ? product.name : 'Piece not found');
  const { addItem } = useCart();
  const { settings } = useStoreSettings();
  const maxQty = settings.maxQtyPerItem;

  const [selectedColor, setColor] = useState<ColorwayName>(product?.defaultColor ?? 'black');
  // Open on the studio model photo when there is one; swatches switch to the shirts.
  const [activeImage, setActiveImage] = useState<string>(
    product ? (product.modelImage ? toWebp(product.modelImage) : productImage(product, product.defaultColor)) : ''
  );
  const [size, setSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [sizeModalOpen, setSizeModalOpen] = useState(false);
  // A sold-out size the shopper tapped: shows the "notify me" form for it.
  const [alertSize, setAlertSize] = useState<string | null>(null);
  const { recent, markViewed } = useWishlist();

  useEffect(() => {
    if (product) markViewed(product.id);
  }, [product?.id, markViewed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync active image when color selection changes
  const handleColorChange = (newColor: ColorwayName) => {
    setColor(newColor);
    if (product) {
      setActiveImage(productImage(product, newColor));
      // Don't keep a size that isn't available in the newly chosen colour.
      if (size && isSoldOut(product, newColor, size)) setSize('');
    }
  };

  if (!product) {
    return (
      <div className="container-site py-32 text-center">
        <h1 className="storefront-title">Piece not found</h1>
        <Link to="/shop" className="btn-outline mt-6">Back to shop</Link>
      </div>
    );
  }

  // Construct unique gallery items: all colorways + model shot + gallery shots
  const allMedia: Array<{ url: string; label: string; isModel?: boolean; colorMatch?: ColorwayName }> = [];
  
  // 1. Colorway garments
  product.colorways.forEach((c) => {
    const url = productImage(product, c.name);
    if (!allMedia.some((m) => m.url === url)) {
      allMedia.push({ url, label: c.label, colorMatch: c.name });
    }
  });

  // 2. Model photoshoot shot
  if (product.modelImage) {
    const url = toWebp(product.modelImage);
    if (!allMedia.some((m) => m.url === url)) {
      allMedia.push({ url, label: 'On Model', isModel: true });
    }
  }

  // 3. Additional photoshoot gallery shots
  if (product.gallery) {
    product.gallery.forEach((g, idx) => {
      const url = toWebp(g);
      if (!allMedia.some((m) => m.url === url)) {
        allMedia.push({ url, label: `Look ${idx + 1}`, isModel: true });
      }
    });
  }

  // The product may arrive after first render (catalogue sync), so fall back to
  // its default colour if the selected one doesn't belong to it.
  const color = product.colorways.some((c) => c.name === selectedColor) ? selectedColor : product.defaultColor;
  const colorLabel = product.colorways.find((c) => c.name === color)?.label ?? color;
  const currentDisplayedImage = activeImage || productImage(product, color);
  const isViewingModel = allMedia.find((m) => m.url === currentDisplayedImage)?.isModel;

  const related = products.filter((p) => p.id !== product.id && p.collection === product.collection);
  const fallback = products.filter((p) => p.id !== product.id).slice(0, 3);
  const recommendations = related.length ? related.slice(0, 3) : fallback;

  const allSoldOut = productSoldOut(product);
  const thisColorSoldOut = colorSoldOut(product, color);

  const recentlyViewed = recent
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  const handleAdd = () => {
    if (!size || isSoldOut(product, color, size)) return;
    addItem(product, color, size, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div className="container-site storefront-section">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-bone/75">
        <Link to="/shop" className="font-semibold text-bone underline underline-offset-4">Shop</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.16fr)_minmax(0,1fr)] lg:gap-16">
        {/* Gallery */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="relative aspect-[4/5] overflow-hidden bg-[#eae2d5]">
            <img
              src={currentDisplayedImage}
              srcSet={modelSrcSet(currentDisplayedImage)}
              sizes="(min-width: 1024px) 50vw, 100vw"
              alt={`${product.name} — ${colorLabel}`}
              {...{ fetchpriority: 'high' }}
              decoding="async"
              onError={(e) => {
                const match = product.colorways.find((c) => c.name === color);
                if (match?.image && !e.currentTarget.src.endsWith(match.image)) {
                  e.currentTarget.src = match.image;
                }
              }}
              className="h-full w-full object-cover object-top transition-all duration-300"
            />
            {isViewingModel && (
              <span className="absolute left-3 top-3 bg-[var(--storefront-panel)] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-bone">
                On model
              </span>
            )}
          </div>

          {/* Interactive Thumbnail Gallery Strip */}
          {allMedia.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {allMedia.map((m, idx) => {
                const isSelected = currentDisplayedImage === m.url;
                return (
                  <button
                    key={`${m.url}-${idx}`}
                    onClick={() => {
                      setActiveImage(m.url);
                      if (m.colorMatch) {
                        setColor(m.colorMatch);
                      }
                    }}
                    title={m.label}
                    aria-pressed={isSelected}
                    className={classNames(
                      'relative aspect-[4/5] w-14 overflow-hidden border transition sm:w-[4.5rem]',
                      isSelected
                        ? 'border-bone ring-1 ring-bone'
                        : 'border-bone/15 opacity-75 hover:opacity-100 hover:border-bone/50'
                    )}
                  >
                    <img
                      src={m.url}
                      alt={m.label}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                    {m.isModel && (
                      <span className="absolute bottom-1 right-1 bg-[var(--storefront-panel)] px-1 py-0.5 text-[9px] font-bold uppercase text-bone">
                        Model
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2">
            <span className="eyebrow">{product.collection}</span>
            {product.tier === 'limited' && (
              <span className="rounded-full border border-bone/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-bone/80">
                Limited
              </span>
            )}
          </div>
          <h1 className="storefront-title mt-3 break-words">{product.name}</h1>
          {product.tagline && <p className="mt-3 text-base italic text-bone/75 sm:text-lg">{product.tagline}</p>}
          {(() => {
            const discount = getDiscountInfo(product);
            return (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="text-2xl font-bold tabular-nums text-bone sm:text-3xl">{formatPrice(product.price)}</span>
                {discount.hasDiscount && (
                  <>
                    <span className="text-lg tabular-nums text-bone/65 line-through">{formatPrice(discount.originalPrice)}</span>
                    <span className="bg-[#ff402c] px-2 py-1 text-xs font-bold text-[#1d1917]">
                      Save {formatPrice(discount.savings)} ({discount.percent}% OFF)
                    </span>
                  </>
                )}
              </div>
            );
          })()}

          {/* Colour */}
          <div className="mt-7 border-t border-bone/15 pt-6">
            <p className="mb-3 text-sm font-medium text-bone">
              Colour: <span className="text-bone/75">{product.colorways.find((c) => c.name === color)?.label}</span>
              {thisColorSoldOut && <span className="ml-2 text-xs font-semibold text-red-800">Sold out</span>}
            </p>
            <div className="flex flex-wrap gap-3">
              {product.colorways.map((c) => {
                const gone = colorSoldOut(product, c.name);
                return (
                  <button
                    key={c.name}
                    onClick={() => handleColorChange(c.name)}
                    aria-label={gone ? `${c.label} (sold out)` : c.label}
                    aria-pressed={color === c.name}
                    title={gone ? `${c.label} — sold out` : c.label}
                    className={classNames(
                      'relative h-9 w-9 overflow-hidden rounded-full border transition',
                      color === c.name ? 'ring-2 ring-bone ring-offset-2 ring-offset-[var(--storefront-paper)]' : 'border-bone/35',
                      gone && 'opacity-55'
                    )}
                    style={{ backgroundColor: c.swatch }}
                  >
                    {gone && <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 rotate-45 bg-bone/70" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size */}
          <div className="mt-7">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium text-bone">Size</p>
              <button onClick={() => setSizeModalOpen(true)} className="text-sm text-bone underline underline-offset-4">
                Size Guide
              </button>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.sizes.map((s) => {
                const gone = isSoldOut(product, color, s);
                return (
                  <button
                    key={s}
                    onClick={() => {
                      if (gone) {
                        // Sold out: offer a back-in-stock alert instead of selecting it.
                        setAlertSize(s);
                        if (size === s) setSize('');
                      } else {
                        setSize(s);
                        setAlertSize(null);
                      }
                    }}
                    aria-label={gone ? `${s} (sold out — get notified)` : s}
                    aria-pressed={!gone && size === s}
                    title={gone ? 'Sold out — tap to get notified' : undefined}
                    className={classNames(
                      'h-11 min-w-[3rem] border px-3 text-sm font-semibold transition',
                      gone
                        ? 'border-dashed border-bone/35 text-bone/65 line-through hover:border-bone'
                        : size === s
                        ? 'border-bone bg-bone text-[#fffaf3]'
                        : 'border-bone/25 text-bone hover:border-bone'
                    )}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
            {product.sizes.some((s) => isSoldOut(product, color, s)) && !alertSize && (
              <p className="mt-2 text-xs text-bone/75">Select a crossed-out size for a WhatsApp restock alert.</p>
            )}
            {alertSize && isSoldOut(product, color, alertSize) && (
              <NotifyMe
                key={`${color}-${alertSize}`}
                productId={product.id}
                color={color}
                colorLabel={colorLabel}
                size={alertSize}
                onClose={() => setAlertSize(null)}
              />
            )}
          </div>

          {/* Quantity */}
          <div className="mt-7">
            <p className="mb-3 text-sm font-medium text-bone">Quantity</p>
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-bone/25 bg-[var(--storefront-panel)]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-11 w-11 items-center justify-center text-bone/70 transition hover:text-bone disabled:opacity-30"
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  -
                </button>
                <span className="w-8 text-center text-sm font-bold tabular-nums text-bone">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="flex h-11 w-11 items-center justify-center text-bone/70 transition hover:text-bone disabled:opacity-30"
                  disabled={quantity >= maxQty}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <span className="text-xs text-bone/75">Max {maxQty} per order</span>
            </div>
          </div>

          {/* Add to cart */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button onClick={handleAdd} disabled={!size || allSoldOut || thisColorSoldOut} className="btn-primary min-h-12 flex-1">
              {allSoldOut ? (
                'Sold out'
              ) : thisColorSoldOut ? (
                'Sold out in this colour'
              ) : added ? (
                <>
                  <CheckIcon width={18} height={18} /> Added {quantity} to bag
                </>
              ) : size ? (
                `Add ${quantity > 1 ? `(${quantity}) ` : ''}to Bag`
              ) : (
                'Select a size'
              )}
            </button>
            <div className="flex gap-3">
              <Link to="/cart" className="btn-outline flex-1 sm:flex-none">View Bag</Link>
              <SaveButton productId={product.id} productName={product.name} className="h-12 w-12 shrink-0 border border-bone/20" size={20} />
              <ShareButton
                title={`${product.name} — Levush`}
                text={`${product.name} · ${product.verse.reference}`}
                url={`${window.location.origin}/shop/${product.slug}`}
              />
            </div>
          </div>

          <div className="mt-8 border-t border-bone/15 pt-6">
            <h2 className="text-xs font-bold uppercase tracking-widest">Garment details</h2>
            <p className="mt-3 leading-relaxed text-bone/75">{product.description}</p>
          </div>

          <blockquote className="mt-6 border-l-2 border-gold bg-[#ece4d7] p-5">
            <p className="text-lg italic leading-relaxed text-bone">{product.verse.text}</p>
            <cite className="mt-2 block text-sm font-semibold not-italic text-bone/75">{product.verse.reference}</cite>
          </blockquote>

          <ul className="mt-6 space-y-2 text-sm text-bone/75">
            <li>• 100% premium ringspun cotton, 220gsm</li>
            <li>• Soft hand-feel print, made to last</li>
            {settings.freeShippingThreshold > 0 && (
              <li>• Free delivery on orders over {formatPrice(settings.freeShippingThreshold)}</li>
            )}
          </ul>
        </div>
      </div>

      {/* Related */}
      <section className="mt-16 border-t border-bone/15 pt-8 sm:mt-24">
        <Reveal className="mb-8">
          <h2 className="heading-serif text-2xl text-bone sm:text-3xl">You may also like</h2>
        </Reveal>
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6">
          {recommendations.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <ProductReviews productId={product.id} />

      {recentlyViewed.length > 0 && (
        <section className="mt-24">
          <h2 className="heading-serif mb-8 text-2xl text-bone sm:text-3xl">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {recentlyViewed.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <SizeGuideModal 
        isOpen={sizeModalOpen} 
        onClose={() => setSizeModalOpen(false)} 
        category={product.category ?? 't-shirt'} 
      />
    </div>
  );
}
