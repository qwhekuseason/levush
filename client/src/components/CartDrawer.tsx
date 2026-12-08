import { Link } from 'react-router-dom';
import { useCart } from '@/context/CartContext';
import { CloseIcon, MinusIcon, PlusIcon } from '@/components/icons';
import { formatPrice, toWebp } from '@/lib/format';

export default function CartDrawer() {
  const { items, isOpen, closeCart, subtotal, changeQuantity, removeItem, maxQty, count } = useCart();

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className={`fixed inset-0 z-[60] bg-[#1d1917]/55 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden
      />

      <aside
        className={`fixed right-0 top-0 z-[70] flex h-dvh w-full max-w-md flex-col border-l border-bone/15 bg-[var(--storefront-paper)] shadow-xl transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-label="Shopping cart"
      >
        <header className="flex items-center justify-between border-b border-bone/10 px-6 py-5">
          <h2 className="text-2xl font-bold tracking-tight">
            Your bag <span className="text-base font-medium text-bone/70">({count})</span>
          </h2>
          <button onClick={closeCart} className="rounded-full p-2 text-bone/70 hover:bg-bone/5 hover:text-bone" aria-label="Close cart">
            <CloseIcon />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="font-semibold text-bone">Your bag is empty</p>
            <Link to="/shop" onClick={closeCart} className="btn-outline">
              Browse the collection
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-bone/10 overflow-y-auto px-6">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4 py-5">
                  <img
                    src={toWebp(item.image) || '/assets/Created_with_purpose.webp'}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/assets/Created_with_purpose.webp';
                    }}
                    className="aspect-[4/5] w-16 shrink-0 self-start object-cover sm:w-20"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="break-words font-semibold leading-tight">{item.name}</p>
                        <p className="mt-0.5 text-xs text-bone/75">
                          {item.colorLabel ?? item.color} · {item.size}
                        </p>
                        {item.soldOut && (
                          <p className="mt-1 text-xs font-semibold text-red-800" role="alert">Sold out. Remove to continue.</p>
                        )}
                      </div>
                      <div className="shrink-0 text-right text-sm tabular-nums">
                        <p className="font-bold text-bone">{formatPrice(item.price * item.quantity)}</p>
                        {item.originalPrice && item.originalPrice > item.price && (
                          <p className="text-xs text-bone/65 line-through">
                            {formatPrice(item.originalPrice * item.quantity)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 border border-bone/25 px-1 py-0.5">
                        <button onClick={() => changeQuantity(item.id, -1)} className="grid h-8 w-8 place-items-center rounded-full text-bone/70 hover:bg-bone/5 hover:text-bone" aria-label="Decrease quantity">
                          <MinusIcon width={15} height={15} />
                        </button>
                        <span className="w-5 text-center text-sm">{item.quantity}</span>
                        <button onClick={() => changeQuantity(item.id, 1)} disabled={item.quantity >= maxQty} className="grid h-8 w-8 place-items-center rounded-full text-bone/70 hover:bg-bone/5 hover:text-bone disabled:opacity-30 disabled:cursor-not-allowed" aria-label="Increase quantity">
                          <PlusIcon width={15} height={15} />
                        </button>
                      </div>
                      <button onClick={() => removeItem(item.id)} className="text-xs font-medium text-bone underline underline-offset-4">
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="border-t border-bone/15 bg-[var(--storefront-panel)] px-6 py-5">
              {(() => {
                const totalSavings = items.reduce((sum, i) => {
                  if (i.originalPrice && i.originalPrice > i.price) {
                    return sum + (i.originalPrice - i.price) * i.quantity;
                  }
                  return sum;
                }, 0);
                return (
                  <>
                    {totalSavings > 0 && (
                      <div className="mb-2 flex items-center justify-between text-xs font-medium text-red-800">
                        <span>Total Product Savings</span>
                        <span>-{formatPrice(totalSavings)}</span>
                      </div>
                    )}
                    <div className="mb-4 flex items-center justify-between text-sm">
                      <span className="text-bone/60">Subtotal</span>
                      <span className="text-xl font-bold tabular-nums text-bone">{formatPrice(subtotal)}</span>
                    </div>
                  </>
                );
              })()}
              <Link to="/cart" onClick={closeCart} className="btn-primary w-full">
                View bag
              </Link>
              <p className="mt-3 text-center text-xs text-bone/75">
                Shipping & taxes calculated at checkout.
              </p>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
