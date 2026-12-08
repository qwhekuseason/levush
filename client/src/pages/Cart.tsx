import { Link } from 'react-router-dom';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { MinusIcon, PlusIcon } from '@/components/icons';
import { formatPrice, toWebp } from '@/lib/format';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Cart() {
  usePageTitle('Your Bag');
  const { items, subtotal, changeQuantity, removeItem, maxQty, hasUnavailable, count } = useCart();
  const { user } = useAuth();
  const { settings, shippingFor } = useStoreSettings();
  // With delivery zones the fee depends on the option picked at checkout.
  const zoneFees = settings.deliveryZones.map((z) => shippingFor(subtotal, z.id));
  const hasZones = zoneFees.length > 0;
  const shipping = hasZones ? Math.min(...zoneFees) : shippingFor(subtotal);
  const total = subtotal + (hasZones ? 0 : shipping);
  const toFreeShipping =
    settings.freeShippingThreshold > 0 && shipping > 0 ? settings.freeShippingThreshold - subtotal : 0;

  if (items.length === 0) {
    return (
      <div className="container-site storefront-section">
        <div className="card-surface px-5 py-16 text-center sm:py-24">
          <h1 className="storefront-title">Your bag is empty</h1>
          <Link to="/shop" className="btn-primary mt-7">Browse the collection</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-site storefront-section">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b border-bone/15 pb-6 sm:mb-9">
        <div>
          <h1 className="storefront-title">Your bag</h1>
          <p className="mt-2 text-sm font-medium text-bone/75">{count} {count === 1 ? 'piece' : 'pieces'}</p>
        </div>
        <Link to="/shop" className="text-sm font-semibold text-bone underline underline-offset-4">Continue shopping</Link>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
        <ul className="card-surface divide-y divide-bone/15 px-4 sm:px-6">
          {items.map((item) => (
            <li key={item.id} className="flex gap-3 py-5 sm:gap-5">
              <img
                src={toWebp(item.image) || '/assets/Created_with_purpose.webp'}
                alt={item.name}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/Created_with_purpose.webp';
                }}
                className="aspect-[4/5] w-16 shrink-0 self-start bg-[#eae2d5] object-cover sm:w-24"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="break-words font-semibold leading-tight text-bone">{item.name}</p>
                    <p className="mt-1 text-xs text-bone/75">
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
                    <button onClick={() => changeQuantity(item.id, -1)} aria-label="Decrease" className="grid h-8 w-8 place-items-center rounded-full text-bone/70 hover:bg-bone/5 hover:text-bone">
                      <MinusIcon width={15} height={15} />
                    </button>
                    <span className="w-5 text-center text-sm">{item.quantity}</span>
                    <button onClick={() => changeQuantity(item.id, 1)} disabled={item.quantity >= maxQty} aria-label="Increase" className="grid h-8 w-8 place-items-center rounded-full text-bone/70 hover:bg-bone/5 hover:text-bone disabled:opacity-30 disabled:cursor-not-allowed">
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

        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="card-surface p-5 sm:p-7">
            <h2 className="text-2xl font-bold tracking-tight text-bone">Order summary</h2>

            {(() => {
              const totalSavings = items.reduce((sum, i) => {
                if (i.originalPrice && i.originalPrice > i.price) {
                  return sum + (i.originalPrice - i.price) * i.quantity;
                }
                return sum;
              }, 0);
              return (
                <dl className="mt-6 space-y-3 border-t border-bone/15 pt-5 text-sm tabular-nums">
                  {totalSavings > 0 && (
                    <div className="flex justify-between font-medium text-red-800">
                      <dt>Product Savings</dt>
                      <dd>-{formatPrice(totalSavings)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-bone/65">
                    <dt>Subtotal</dt>
                    <dd>{formatPrice(subtotal)}</dd>
                  </div>
                  <div className="flex justify-between text-bone/65">
                    <dt>Delivery</dt>
                    <dd>
                      {hasZones && Math.max(...zoneFees) > 0
                        ? shipping === 0 ? `Free to ${formatPrice(Math.max(...zoneFees))}` : `From ${formatPrice(shipping)}`
                        : shipping === 0 ? 'Free' : formatPrice(shipping)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-bone/10 pt-3 text-base font-medium text-bone">
                    <dt>Total{hasZones && Math.max(...zoneFees) > 0 ? ' (before delivery)' : ''}</dt>
                    <dd className="text-xl font-bold">{formatPrice(total)}</dd>
                  </div>
                </dl>
              );
            })()}

            {toFreeShipping > 0 && (
              <p className="mt-4 bg-[#ece4d7] px-3 py-2 text-center text-xs font-semibold text-bone">
                Add {formatPrice(toFreeShipping)} more for free delivery
              </p>
            )}

            {hasUnavailable ? (
              <p className="mt-5 bg-red-800/10 px-4 py-3 text-center text-sm text-red-800">
                Remove sold-out items to continue to checkout.
              </p>
            ) : (
              <Link to="/checkout" className="btn-primary mt-5 w-full py-4 text-center">
                Continue to checkout
              </Link>
            )}
            <p className="mt-3 break-words text-center text-xs text-bone/75">
              {user ? `Signed in as ${user.email}` : 'Checkout as guest or sign in for order history.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
