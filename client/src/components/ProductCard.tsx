import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/types';
import { formatPrice, getDiscountInfo, toWebp } from '@/lib/format';
import { productSoldOut } from '@/lib/stock';
import SaveButton from '@/components/SaveButton';
import { modelSrcSet } from '@/lib/img';

export default function ProductCard({
  product, preferredColor, editorial = false,
}: {
  product: Product;
  preferredColor?: string;
  editorial?: boolean;
}) {
  const matchingColor = preferredColor
    ? product.colorways.find((c) => c.name.toLowerCase() === preferredColor.toLowerCase() || c.label.toLowerCase().includes(preferredColor.toLowerCase()))?.name
    : undefined;

  const [selectedColor, setSelectedColor] = useState(matchingColor ?? product.defaultColor);
  const [isHovered, setIsHovered] = useState(false);
  // Once a shopper picks a colour (or filters by one), show that shirt rather than the model photo.
  const [pickedColour, setPickedColour] = useState(false);

  useEffect(() => {
    if (matchingColor) {
      setSelectedColor(matchingColor);
    }
  }, [matchingColor]);

  const activeColorway =
    product.colorways.find((c) => c.name === selectedColor) ?? product.colorways[0];
  const altColorway = product.colorways.find((c) => c.name !== activeColorway.name);
  const discount = getDiscountInfo(product);

  // Studio model photo leads when we have one; the flat shirt shows on hover.
  const showModel = Boolean(product.modelImage) && !pickedColour && !matchingColor;
  const mainImageUrl = showModel ? toWebp(product.modelImage!) : toWebp(activeColorway.image);
  const hoverImageUrl = showModel
    ? toWebp(activeColorway.image)
    : product.modelImage ? toWebp(product.modelImage) : altColorway ? toWebp(altColorway.image) : null;
  const cardSizes = editorial
    ? '(min-width: 1024px) 25vw, 50vw'
    : '(min-width: 1280px) 400px, (min-width: 768px) 33vw, 50vw';

  return (
    <div
      className="group relative block"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link to={`/shop/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-[#eae2d5]">
          <img
            src={mainImageUrl}
            srcSet={showModel ? modelSrcSet(product.modelImage) : undefined}
            sizes={cardSizes}
            alt={showModel ? `${product.name} worn by a model` : `${product.name} - ${activeColorway.label}`}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (activeColorway.image && !e.currentTarget.src.endsWith(activeColorway.image)) {
                e.currentTarget.removeAttribute('srcset');
                e.currentTarget.src = activeColorway.image;
              }
            }}
            className={`h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03] ${showModel ? 'object-[50%_48%]' : ''}`}
          />

          {hoverImageUrl && isHovered && (
            <img
              src={hoverImageUrl}
              srcSet={!showModel && product.modelImage ? modelSrcSet(product.modelImage) : undefined}
              sizes={cardSizes}
              alt=""
              aria-hidden
              loading="lazy"
              decoding="async"
              onError={(e) => {
                if (product.modelImage && !e.currentTarget.src.endsWith(product.modelImage)) {
                  e.currentTarget.src = product.modelImage;
                } else if (altColorway?.image && !e.currentTarget.src.endsWith(altColorway.image)) {
                  e.currentTarget.src = altColorway.image;
                }
              }}
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}

          {/* Badges */}
          <div className="absolute left-2 top-2 z-10 flex max-w-[calc(100%-3.25rem)] flex-wrap gap-1 sm:left-3 sm:top-3">
            {productSoldOut(product) && (
              <span className="bg-[#1d1917] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#fffaf3]">
                Sold out
              </span>
            )}
            {discount.hasDiscount && (
              <span className="bg-[#ff402c] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1d1917]">
                -{discount.percent}% OFF
              </span>
            )}
            {!editorial && product.isNew && (
              <span className="bg-[#fffaf3] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1d1917]">
                New
              </span>
            )}
            {!editorial && product.tier === 'limited' && (
              <span className="bg-[#fffaf3] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1d1917]">
                Limited
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Save — outside the link so it's its own control, positioned over the image corner */}
      <SaveButton
        productId={product.id}
        productName={product.name}
        className="absolute right-2 top-2 z-20 h-9 w-9 bg-[#fffaf3] sm:right-3 sm:top-3"
      />

      {/* Info & Swatches */}
      <div className="mt-3 grid gap-y-2 xl:flex xl:items-start xl:justify-between xl:gap-2">
        <div>
          <Link to={`/shop/${product.slug}`}>
            <h3 className="text-sm font-bold leading-tight hover:underline sm:text-base">
              {product.name}
            </h3>
          </Link>
          <p className="mt-1 text-xs text-[#60564e]">
            {product.verse.reference}
          </p>

          {/* Colorway Swatches */}
          {product.colorways.length > 1 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {product.colorways.map((c) => (
                <button
                  key={c.name}
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedColor(c.name);
                    setPickedColour(true);
                  }}
                  title={c.label}
                  aria-label={c.label}
                  aria-pressed={selectedColor === c.name}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full"
                >
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 rounded-full border transition-colors ${selectedColor === c.name ? 'border-bone ring-1 ring-bone/65' : 'border-bone/25 hover:border-bone'}`}
                    style={{ backgroundColor: c.swatch }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 text-sm font-bold tabular-nums xl:text-right">
          <p>{formatPrice(product.price)}</p>
          {discount.hasDiscount && (
            <p className="text-xs text-[#60564e] line-through">{formatPrice(discount.originalPrice)}</p>
          )}
        </div>
      </div>
    </div>
  );
}
