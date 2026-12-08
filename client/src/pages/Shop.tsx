import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collections } from '@/data/products';
import { useCatalog } from '@/context/CatalogContext';
import ProductCard from '@/components/ProductCard';
import Reveal from '@/components/Reveal';
import { classNames, getDiscountInfo } from '@/lib/format';
import { sizeAvailableAnyColor } from '@/lib/stock';
import { usePageTitle } from '@/lib/usePageTitle';

// Fixed colour palette for the shop filter
const COLOUR_PALETTE = [
  { key: 'white',    label: 'White',    hex: '#f5f5f5', aliases: ['white', 'magnolia', 'cream white', 'off white', 'offwhite'] },
  { key: 'cream',    label: 'Cream',    hex: '#FFFDD0', aliases: ['cream', 'ivory', 'sand', 'beige', 'ecru'] },
  { key: 'brown',    label: 'Brown',    hex: '#7B5230', aliases: ['brown', 'chocolate', 'tan', 'caramel', 'mocha', 'coffee', 'earth'] },
  { key: 'red',      label: 'Red',      hex: '#C0392B', aliases: ['red', 'scarlet', 'crimson', 'tomato'] },
  { key: 'wine',     label: 'Wine',     hex: '#722F37', aliases: ['wine', 'burgundy', 'maroon', 'plum', 'merlot', 'bordeaux'] },
  { key: 'hot-pink', label: 'Hot Pink', hex: '#FF69B4', aliases: ['hot pink', 'hotpink', 'pink', 'fuchsia', 'rose', 'dusty pink'] },
] as const;

const ALL_SIZES = ['S', 'M', 'L', 'XL', '2XL'];

function productMatchesColor(
  product: { colorways: Array<{ name: string; label: string }> },
  paletteKey: string
): boolean {
  const entry = COLOUR_PALETTE.find((c) => c.key === paletteKey);
  if (!entry) return false;
  return product.colorways.some((cw) => {
    const n = cw.name.toLowerCase().replace(/[-_]/g, ' ');
    const l = cw.label.toLowerCase().replace(/[-_]/g, ' ');
    return entry.aliases.some((alias) => n.includes(alias) || l.includes(alias));
  });
}

export default function Shop() {
  usePageTitle('Shop');
  const { products } = useCatalog();
  const [params, setParams] = useSearchParams();
  const active = params.get('collection') ?? 'All';

  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-select states
  const [selectedColors, setSelectedColors] = useState<Set<string>>(new Set());
  const [selectedSizes, setSelectedSizes] = useState<Set<string>>(new Set());

  const [showColorPanel, setShowColorPanel] = useState(false);
  const [showSizePanel, setShowSizePanel] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);

  // Close the colour/size panels when tapping outside them or pressing Escape.
  useEffect(() => {
    if (!showColorPanel && !showSizePanel) return;
    const close = () => {
      setShowColorPanel(false);
      setShowSizePanel(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!filtersRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [showColorPanel, showSizePanel]);

  const setCollection = (c: string) => {
    if (c === 'All') params.delete('collection');
    else params.set('collection', c);
    setParams(params, { replace: true });
  };

  // Toggle helpers
  const toggleColor = (key: string) => {
    setSelectedColors((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const toggleSize = (s: string) => {
    setSelectedSizes((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  };

  // Only show colours that actually have products in the catalog
  const availableColours = useMemo(
    () => COLOUR_PALETTE.filter((col) => products.some((p) => productMatchesColor(p, col.key))),
    [products]
  );

  // Sizes that exist in the catalog
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => (p.sizes ?? []).forEach((s) => set.add(s.toUpperCase())));
    const custom = Array.from(set).filter((s) => !ALL_SIZES.includes(s));
    return [...ALL_SIZES.filter((s) => set.has(s)), ...custom];
  }, [products]);

  // Filter products
  const visible = useMemo(() => {
    let list =
      active === 'All'
        ? products
        : active === 'On Sale'
        ? products.filter((p) => getDiscountInfo(p).hasDiscount)
        : products.filter((p) => p.collection === active);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.tagline?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.verse?.text?.toLowerCase().includes(q) ||
          p.verse?.reference?.toLowerCase().includes(q) ||
          p.collection?.toLowerCase().includes(q)
      );
    }

    if (selectedColors.size > 0) {
      list = list.filter((p) => [...selectedColors].some((key) => productMatchesColor(p, key)));
    }

    if (selectedSizes.size > 0) {
      // Only count sizes that are actually in stock in at least one colour.
      list = list.filter((p) =>
        (p.sizes ?? []).some((s) => selectedSizes.has(s.toUpperCase()) && sizeAvailableAnyColor(p, s))
      );
    }

    return list;
  }, [active, searchQuery, selectedColors, selectedSizes, products]);

  const saleCount = useMemo(
    () => products.filter((p) => getDiscountInfo(p).hasDiscount).length,
    [products]
  );

  const isFiltered = selectedColors.size > 0 || selectedSizes.size > 0 || active !== 'All' || Boolean(searchQuery);

  const resetFilters = () => {
    setCollection('All');
    setSearchQuery('');
    setSelectedColors(new Set());
    setSelectedSizes(new Set());
  };

  // Preferred color for ProductCard (first selected, or undefined)
  const preferredColor = selectedColors.size === 1 ? [...selectedColors][0] : undefined;

  return (
    <div className="container-site storefront-section">
      <header className="mb-8 flex flex-col gap-6 border-b border-bone/15 pb-7 md:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow mb-3">Scripture streetwear</p>
          <h1 className="storefront-title">Shop the collection</h1>
        </div>

        {/* Search Input Bar */}
        <div className="relative w-full md:max-w-xs">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search designs or verses"
            aria-label="Search products"
            className="field pl-10 pr-16"
          />
          <svg
            className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-bone/65"
            aria-hidden="true"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 px-4 text-xs font-semibold text-bone/75 hover:text-bone"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        {/* Collection Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {collections.map((c) => (
            <button
              key={c}
              onClick={() => setCollection(c)}
              aria-pressed={active === c}
              className={classNames(
                'min-h-10 border px-3.5 py-2 text-sm font-semibold transition',
                active === c
                  ? 'border-bone bg-bone text-[#fffaf3]'
                  : 'border-bone/20 text-bone hover:border-bone/60'
              )}
            >
              {c}
            </button>
          ))}

          {/* On Sale Filter Tag — hidden until something is actually discounted */}
          {(saleCount > 0 || active === 'On Sale') && (
          <button
            onClick={() => setCollection('On Sale')}
            aria-pressed={active === 'On Sale'}
            className={classNames(
              'min-h-10 border px-3.5 py-2 text-sm font-semibold transition',
              active === 'On Sale'
                ? 'border-bone bg-bone text-[#fffaf3]'
                : 'border-bone/20 text-bone hover:border-bone/60'
            )}
          >
            On Sale {saleCount > 0 && `(${saleCount})`}
          </button>
          )}
        </div>

        {/* Colour & Size Checkbox Panels */}
        <div ref={filtersRef} className="flex flex-wrap items-center gap-2">

          {/* ── Colour Checkbox Group ── */}
          <div className="relative">
            <button
              onClick={() => { setShowColorPanel((v) => !v); setShowSizePanel(false); }}
              aria-expanded={showColorPanel}
              className={classNames(
                'flex min-h-10 items-center gap-2 border px-3.5 py-2 text-sm font-semibold transition',
                selectedColors.size > 0
                  ? 'border-bone bg-[#ece4d7] text-bone'
                  : 'border-bone/20 text-bone hover:border-bone/60'
              )}
            >
              Colour
              {selectedColors.size > 0 && (
                <span className="rounded-full bg-bone text-[#fffaf3] text-xs w-5 h-5 flex items-center justify-center font-bold">
                  {selectedColors.size}
                </span>
              )}
              <svg className={classNames('w-3 h-3 transition-transform', showColorPanel ? 'rotate-180' : '')} viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 1l5 5 5-5"/>
              </svg>
            </button>

            {showColorPanel && (
              <div className="absolute left-0 top-full z-30 mt-2 min-w-[200px] border border-bone/20 bg-[var(--storefront-panel)] p-4 shadow-lg">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[color:var(--storefront-muted)]">Colour</p>
                <div className="flex flex-col gap-2.5">
                  {COLOUR_PALETTE.map((col) => {
                    const available = availableColours.some((a) => a.key === col.key);
                    const checked = selectedColors.has(col.key);
                    return (
                      <label
                        key={col.key}
                        className={classNames(
                          'flex items-center gap-3 cursor-pointer select-none',
                          !available && 'opacity-35 cursor-not-allowed'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!available}
                          onChange={() => available && toggleColor(col.key)}
                          className="peer sr-only"
                        />
                        {/* Custom checkbox */}
                        <span
                          className={classNames(
                            'flex h-4 w-4 shrink-0 items-center justify-center border transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                            checked
                              ? 'border-bone bg-bone'
                              : 'border-bone/25 bg-transparent hover:border-gold/50'
                          )}
                        >
                          {checked && (
                            <svg className="w-2.5 h-2.5 text-[#fffaf3]" viewBox="0 0 10 8" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 4l3 3 5-6"/>
                            </svg>
                          )}
                        </span>
                        {/* Colour swatch */}
                        <span
                          className="h-4 w-4 rounded-full border border-white/10 shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span className="text-sm text-bone/80">{col.label}</span>
                        {!available && <span className="text-xs text-bone/30 ml-auto">–</span>}
                      </label>
                    );
                  })}
                </div>
                {selectedColors.size > 0 && (
                  <button
                    onClick={() => setSelectedColors(new Set())}
                    className="mt-4 w-full text-center text-xs text-[color:var(--storefront-muted)] hover:text-bone hover:underline underline-offset-4 transition"
                  >
                    Clear colours
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ── Size Checkbox Group ── */}
          <div className="relative">
            <button
              onClick={() => { setShowSizePanel((v) => !v); setShowColorPanel(false); }}
              aria-expanded={showSizePanel}
              className={classNames(
                'flex min-h-10 items-center gap-2 border px-3.5 py-2 text-sm font-semibold transition',
                selectedSizes.size > 0
                  ? 'border-bone bg-[#ece4d7] text-bone'
                  : 'border-bone/20 text-bone hover:border-bone/60'
              )}
            >
              Size
              {selectedSizes.size > 0 && (
                <span className="rounded-full bg-bone text-[#fffaf3] text-xs w-5 h-5 flex items-center justify-center font-bold">
                  {selectedSizes.size}
                </span>
              )}
              <svg className={classNames('w-3 h-3 transition-transform', showSizePanel ? 'rotate-180' : '')} viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 1l5 5 5-5"/>
              </svg>
            </button>

            {showSizePanel && (
              <div className="absolute left-0 top-full z-30 mt-2 min-w-[160px] border border-bone/20 bg-[var(--storefront-panel)] p-4 shadow-lg md:left-auto md:right-0">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[color:var(--storefront-muted)]">Size</p>
                <div className="flex flex-col gap-2.5">
                  {availableSizes.map((s) => {
                    const checked = selectedSizes.has(s);
                    return (
                      <label key={s} className="flex items-center gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSize(s)}
                          className="peer sr-only"
                        />
                        {/* Custom checkbox */}
                        <span
                          className={classNames(
                            'flex h-4 w-4 shrink-0 items-center justify-center border transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                            checked
                              ? 'border-bone bg-bone'
                              : 'border-bone/25 bg-transparent hover:border-gold/50'
                          )}
                        >
                          {checked && (
                            <svg className="w-2.5 h-2.5 text-[#fffaf3]" viewBox="0 0 10 8" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 4l3 3 5-6"/>
                            </svg>
                          )}
                        </span>
                        <span className="text-sm font-medium text-bone/80">{s}</span>
                      </label>
                    );
                  })}
                </div>
                {selectedSizes.size > 0 && (
                  <button
                    onClick={() => setSelectedSizes(new Set())}
                    className="mt-4 w-full text-center text-xs text-[color:var(--storefront-muted)] hover:text-bone hover:underline underline-offset-4 transition"
                  >
                    Clear sizes
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Reset all filters */}
          {isFiltered && (
            <button
              onClick={resetFilters}
              className="px-2 text-xs font-semibold text-bone underline underline-offset-4"
            >
              Reset all
            </button>
          )}
        </div>
      </div>

      {/* Active filter chips */}
      {(selectedColors.size > 0 || selectedSizes.size > 0) && (
        <div className="mb-6 flex flex-wrap gap-2">
          {[...selectedColors].map((key) => {
            const col = COLOUR_PALETTE.find((c) => c.key === key);
            return col ? (
              <span key={key} className="flex items-center gap-1.5 border border-bone/20 bg-[#ece4d7] px-2 py-1 text-xs text-bone">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col.hex }} />
                {col.label}
                <button onClick={() => toggleColor(key)} aria-label={`Remove ${col.label} filter`} className="ml-1 opacity-75 hover:opacity-100">✕</button>
              </span>
            ) : null;
          })}
          {[...selectedSizes].map((s) => (
            <span key={s} className="flex items-center gap-1.5 border border-bone/20 bg-[#ece4d7] px-2 py-1 text-xs text-bone">
              Size {s}
              <button onClick={() => toggleSize(s)} aria-label={`Remove size ${s} filter`} className="ml-1 opacity-75 hover:opacity-100">✕</button>
            </span>
          ))}
        </div>
      )}

      {/* Product Grid */}
      <p className="mb-5 border-t border-bone/15 pt-4 text-sm font-medium text-bone/75" aria-live="polite">
        {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12">
        {visible.map((p, i) => (
          <Reveal key={p.id} delay={(i % 3) * 80}>
            <ProductCard
              product={p}
              preferredColor={preferredColor}
            />
          </Reveal>
        ))}
      </div>

      {visible.length === 0 && (
        <div className="card-surface px-4 py-12 text-center sm:py-20">
          {active === 'On Sale' && saleCount === 0 ? (
            <>
              <p className="text-lg font-medium text-bone">Nothing on sale right now.</p>
              <p className="mt-2 text-sm text-[color:var(--storefront-muted)]">Check back soon — or browse the full collection.</p>
            </>
          ) : searchQuery.trim() && selectedColors.size === 0 && selectedSizes.size === 0 ? (
            <>
              <p className="text-lg font-medium text-bone">No results for “{searchQuery.trim()}”.</p>
              <p className="mt-2 text-sm text-[color:var(--storefront-muted)]">Try a design name or a verse, like “Psalm” or “Lion”.</p>
            </>
          ) : (
            <>
              <p className="text-lg font-medium text-bone">No shirts match your selected filters.</p>
              <p className="mt-2 text-sm text-[color:var(--storefront-muted)]">Try choosing a different colour or size.</p>
            </>
          )}
          <button onClick={resetFilters} className="btn-outline mt-5">
            Reset all filters
          </button>
        </div>
      )}
    </div>
  );
}
