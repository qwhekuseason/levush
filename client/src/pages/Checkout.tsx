import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useCatalog } from '@/context/CatalogContext';
import { api } from '@/lib/api';
import { formatPrice, toWebp } from '@/lib/format';
import { ArrowRight } from '@/components/icons';
import OrderPayment, { LAST_ORDER_KEY, type PlacedOrder } from '@/components/OrderPayment';
import { rememberOrder } from '@/lib/recentOrders';
import type { PublicCoupon } from '@/types';
import { usePageTitle } from '@/lib/usePageTitle';

/** Mirror of the server's coupon maths, for the live order summary. */
function couponDiscount(c: PublicCoupon, subtotal: number): number {
  if (c.kind === 'shipping' || subtotal < c.minSubtotal) return 0;
  let d = c.kind === 'percent' ? Math.round((subtotal * c.value) / 100) : c.value;
  if (c.kind === 'percent' && c.maxDiscount !== null) d = Math.min(d, c.maxDiscount);
  return Math.max(0, Math.min(d, subtotal));
}

function describeOffer(c: PublicCoupon): string {
  const what =
    c.kind === 'percent'
      ? `${c.value}% off${c.maxDiscount ? ` (up to ${formatPrice(c.maxDiscount)})` : ''}`
      : c.kind === 'fixed'
      ? `${formatPrice(c.value)} off`
      : 'Free delivery';
  return c.minSubtotal > 0 ? `${what} on orders over ${formatPrice(c.minSubtotal)}` : what;
}

export default function Checkout() {
  usePageTitle('Checkout');
  const { items, subtotal, clear, hasUnavailable, removeItem } = useCart();
  const { user, authHeader } = useAuth();
  const { settings, shippingFor } = useStoreSettings();
  const { refresh: refreshCatalog } = useCatalog();

  const [email, setEmail] = useState(user?.email ?? '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [couponApplied, setCouponApplied] = useState<PublicCoupon | null>(null);
  const [offers, setOffers] = useState<PublicCoupon[]>([]);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [placing, setPlacing] = useState(false);
  // Survives a refresh of the confirmation screen (payment details stay visible).
  const [placed, setPlaced] = useState<PlacedOrder | null>(() => {
    // Only restore it if the bag is empty; a new bag means a new checkout.
    if (items.length > 0) return null;
    try {
      const raw = sessionStorage.getItem(LAST_ORDER_KEY);
      return raw ? (JSON.parse(raw) as PlacedOrder) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.publicCoupons().then(setOffers).catch(() => setOffers([]));
  }, []);

  const zones = settings.deliveryZones;
  const [zoneId, setZoneId] = useState<string>('');
  const zone = zones.find((z) => z.id === zoneId);
  const needsZone = zones.length > 0 && !zone;
  const baseShipping = shippingFor(subtotal, zoneId);
  const couponMeetsMinimum = !couponApplied || subtotal >= couponApplied.minSubtotal;
  const freeShippingPromo = couponApplied?.kind === 'shipping' && couponMeetsMinimum;
  // Until a delivery option is chosen, show the total before delivery.
  const shipping = freeShippingPromo || needsZone ? 0 : baseShipping;
  const discount = couponApplied ? couponDiscount(couponApplied, subtotal) : 0;
  const total = Math.max(0, subtotal - discount) + shipping;

  const applyCoupon = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await api.validateCoupon(trimmed, { subtotal, email: email || undefined });
      if (res.valid) {
        const { valid: _valid, ...coupon } = res;
        setCouponApplied(coupon);
        setCouponInput('');
      } else {
        setCouponError(res.error ?? 'Invalid or expired coupon code.');
      }
    } catch {
      setCouponError('Could not check that code. Try again.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setCouponApplied(null);
    setCouponError(null);
  };

  const idemRef = useRef<{ payload: string; key: string } | null>(null);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !firstName || !lastName || !address || !city || !phone) {
      setError('Please fill out all required fields.');
      return;
    }
    if (!settings.ordersOpen) {
      setError(settings.closedMessage);
      return;
    }
    if (needsZone) {
      setError('Please choose a delivery option.');
      document.getElementById('delivery-options')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setPlacing(true);
    try {
      const header = await authHeader();
      const input = {
        email,
        couponCode: couponApplied?.code ?? null,
        deliveryZoneId: zone?.id ?? null,
        shippingAddress: {
          firstName,
          lastName,
          address,
          city,
          phone,
        },
        paymentMethod: 'Mobile Money',
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          image: i.image.startsWith('data:') ? undefined : i.image,
          color: i.colorLabel ?? i.color,
          colorKey: i.color,
          size: i.size,
          quantity: i.quantity,
          price: i.price,
        })),
      };
      // One key per distinct order attempt: retrying the same order reuses it,
      // changing the bag or details starts a new one.
      const payload = JSON.stringify(input);
      if (idemRef.current?.payload !== payload) idemRef.current = { payload, key: crypto.randomUUID() };
      const res = await api.createOrder(input, header, idemRef.current.key);
      const order: PlacedOrder = {
        id: res.id,
        items: items.map((i) => ({
          name: i.name,
          color: i.colorLabel ?? i.color,
          size: i.size,
          quantity: i.quantity,
          price: i.price,
        })),
        subtotal,
        discount: res.discount,
        couponCode: res.discount > 0 || freeShippingPromo ? couponApplied?.code ?? null : null,
        shipping: res.shipping,
        total: res.total,
        customer: { firstName, lastName, phone, email, address, city },
        delivery: zone ? `${zone.name}${zone.eta ? `, ${zone.eta}` : ''}` : undefined,
      };
      try {
        sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
      } catch {
        /* non-critical */
      }
      rememberOrder({ id: res.id, phone, total: res.total, at: Date.now() });
      setPlaced(order);
      clear();
      window.scrollTo({ top: 0 });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not place order.';
      // A coupon that stopped applying (limit hit, wrong email...) shouldn't
      // block the order: drop it and let the shopper review and retry.
      if (couponApplied && /code/i.test(message)) {
        setCouponApplied(null);
        setCouponError(message);
        setError(`${message} We removed the code. Check your new total and place the order again.`);
      } else {
        setError(`Could not place order: ${message}`);
        // Pull fresh stock so the sold-out line gets flagged in the bag.
        if (/sold out|no longer available/i.test(message)) void refreshCatalog(true);
      }
    } finally {
      setPlacing(false);
    }
  };

  if (placed) {
    return (
      <OrderPayment
        order={placed}
        onDone={() => {
          sessionStorage.removeItem(LAST_ORDER_KEY);
          setPlaced(null);
        }}
      />
    );
  }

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
      <header className="mb-7 border-b border-bone/15 pb-6 sm:mb-9">
        <Link to="/cart" className="inline-flex items-center gap-2 text-sm font-semibold text-bone underline underline-offset-4">
          <ArrowRight width={14} height={14} className="rotate-180" /> Back to bag
        </Link>
        <h1 className="storefront-title mt-4">Checkout</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
        {/* Left Side: Forms */}
        <form onSubmit={placeOrder} className="space-y-4 sm:space-y-6">
          {/* Contact */}
          <section className="card-surface p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-bone">Contact information</h2>
            <div>
              <label htmlFor="checkout-email" className="mb-2 block text-sm font-medium text-bone/80">Email Address *</label>
              <input
                id="checkout-email"
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="field"
                required
              />
            </div>
            {!user && (
              <p className="mt-3 text-sm text-bone/75">
                Already have an account? <Link to="/account" className="font-semibold text-bone underline underline-offset-4">Log in</Link>
              </p>
            )}
          </section>

          {/* Shipping */}
          <section className="card-surface p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-bone">Delivery address</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="checkout-firstName" className="mb-2 block text-sm font-medium text-bone/80">First Name *</label>
                <input
                  id="checkout-firstName"
                  autoComplete="given-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="checkout-lastName" className="mb-2 block text-sm font-medium text-bone/80">Last Name *</label>
                <input
                  id="checkout-lastName"
                  autoComplete="family-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="field"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="checkout-address" className="mb-2 block text-sm font-medium text-bone/80">Address *</label>
                <input
                  id="checkout-address"
                  autoComplete="street-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address, P.O. box, etc."
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="checkout-city" className="mb-2 block text-sm font-medium text-bone/80">City *</label>
                <input
                  id="checkout-city"
                  autoComplete="address-level2"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="checkout-phone" className="mb-2 block text-sm font-medium text-bone/80">Phone Number *</label>
                <input
                  id="checkout-phone"
                  autoComplete="tel"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="field"
                  required
                />
              </div>
            </div>

            {zones.length > 0 && (
              <fieldset id="delivery-options" className="mt-7">
                <legend className="mb-3 text-sm font-medium text-bone/80">Delivery option *</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {zones.map((z) => {
                    const fee = shippingFor(subtotal, z.id);
                    return (
                      <label
                        key={z.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 border p-3.5 transition-colors ${zoneId === z.id ? 'border-bone bg-[#ece4d7]' : 'border-bone/20 hover:border-bone/50'}`}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="delivery-zone"
                            value={z.id}
                            checked={zoneId === z.id}
                            onChange={() => setZoneId(z.id)}
                            className="h-4 w-4 shrink-0 accent-bone"
                          />
                          <span>
                            <span className="block text-sm font-medium text-bone">{z.name}</span>
                            {z.eta && <span className="block text-xs text-bone/75">{z.eta}</span>}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-bone">{fee === 0 ? 'Free' : formatPrice(fee)}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </section>

          {/* Payment */}
          <section className="card-surface p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-bone">Payment</h2>
            <div className="flex items-start gap-4 border border-bone/15 bg-[#ece4d7] p-4">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bone text-sm font-bold text-[#fffaf3]" aria-hidden="true">₵</span>
              <div>
                <p className="font-medium text-bone">Mobile Money (MoMo)</p>
                <p className="mt-1 text-sm text-bone/60">
                  After you place your order, you’ll get our MoMo number and can send us your order on WhatsApp
                  {settings.whatsappNumber ? '' : ' or by phone'}. We confirm every payment before dispatch.
                </p>
              </div>
            </div>

            {error && <p className="mt-5 bg-red-800/10 p-4 text-sm text-red-800" role="alert">{error}</p>}

            {!settings.ordersOpen && (
              <p className="mt-5 bg-[#ece4d7] p-4 text-sm font-medium text-bone">{settings.closedMessage}</p>
            )}

            {hasUnavailable && (
              <div className="mt-5 bg-red-800/10 p-4 text-sm text-red-800" role="alert">
                Some items in your bag just sold out.{' '}
                <button
                  type="button"
                  onClick={() => items.filter((i) => i.soldOut).forEach((i) => removeItem(i.id))}
                  className="font-semibold underline"
                >
                  Remove them
                </button>{' '}
                to continue.
              </div>
            )}

            <button type="submit" disabled={placing || !settings.ordersOpen || hasUnavailable} className="btn-primary mt-6 w-full py-4">
              {placing ? 'Placing order…' : `Place Order · ${formatPrice(total)}`}
            </button>
          </section>
        </form>

        {/* Right Side: Order Summary */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="card-surface p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-bone">Order summary</h2>
            
            <ul className="divide-y divide-bone/10 mb-6">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  <div className="relative">
                    <img
                      src={toWebp(item.image) || '/assets/Created_with_purpose.webp'}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/assets/Created_with_purpose.webp';
                      }}
                      className="h-16 w-14 object-cover"
                    />
                    <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-bone text-[10px] font-bold text-[#fffaf3]">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center">
                    <p className="text-sm font-medium text-bone">{item.name}</p>
                    <p className="text-xs text-bone/75">{item.colorLabel ?? item.color} · {item.size}</p>
                    {item.soldOut && <p className="text-xs font-semibold text-red-800">Sold out</p>}
                  </div>
                  <p className="shrink-0 self-center text-sm font-bold tabular-nums text-bone">{formatPrice(item.price * item.quantity)}</p>
                </li>
              ))}
            </ul>

            {/* Coupon Code Section */}
            <div className="my-6 border-y border-bone/10 py-5">
              {couponApplied ? (
                <div className="border border-bone/20 bg-[#ece4d7] p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-bone">
                        {couponApplied.code}
                      </span>
                      <span className="text-xs text-bone/60">{couponApplied.label || describeOffer(couponApplied)}</span>
                    </div>
                    <button type="button" onClick={removeCoupon} className="text-xs text-[color:var(--storefront-muted)] hover:text-bone underline">
                      Remove
                    </button>
                  </div>
                  {!couponMeetsMinimum && (
                    <p className="mt-2 text-xs text-red-800">
                      Add {formatPrice(couponApplied.minSubtotal - subtotal)} more to use this code.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="checkout-coupon" className="sr-only">Discount code</label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-coupon"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        // Enter here must apply the code, not submit the order form.
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void applyCoupon(couponInput);
                        }
                      }}
                      placeholder="Discount code"
                      autoComplete="off"
                      className="field min-w-0 flex-1 uppercase placeholder:normal-case"
                    />
                    <button
                      type="button"
                      onClick={() => void applyCoupon(couponInput)}
                      disabled={validatingCoupon || !couponInput.trim()}
                      className="btn-outline shrink-0 px-4"
                    >
                      {validatingCoupon ? 'Checking...' : 'Apply'}
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-red-800" role="alert">{couponError}</p>}

                  {offers.length > 0 && (
                    <div className="pt-2">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-[color:var(--storefront-muted)]">Available offers</p>
                      <ul className="space-y-2">
                        {offers.map((o) => (
                          <li key={o.code}>
                            <button
                              type="button"
                              onClick={() => void applyCoupon(o.code)}
                              disabled={validatingCoupon}
                              className="flex w-full items-center justify-between gap-3 border border-dashed border-bone/25 px-3 py-2 text-left transition hover:bg-[#ece4d7] disabled:opacity-50"
                            >
                              <span>
                                <span className="block font-mono text-xs font-bold text-bone">{o.code}</span>
                                <span className="block text-xs text-[color:var(--storefront-muted)]">{o.label || describeOffer(o)}</span>
                              </span>
                              <span className="text-xs font-semibold text-bone underline underline-offset-4">Apply</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <dl className="space-y-3 text-sm tabular-nums">
              <div className="flex justify-between text-bone/65">
                <dt>Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              {couponApplied && discount > 0 && (
                <div className="flex justify-between text-red-800">
                  <dt>Discount{couponApplied.kind === 'percent' ? ` (${couponApplied.value}%)` : ''}</dt>
                  <dd>-{formatPrice(discount)}</dd>
                </div>
              )}
              {freeShippingPromo && baseShipping > 0 && (
                <div className="flex justify-between text-red-800">
                  <dt>Free Delivery Promo</dt>
                  <dd>-{formatPrice(baseShipping)}</dd>
                </div>
              )}
              <div className="flex justify-between text-bone/65">
                <dt>Delivery{zone ? ` · ${zone.name}` : ''}</dt>
                <dd>{needsZone && baseShipping > 0 ? 'Choose option' : shipping === 0 ? 'Free' : formatPrice(shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-bone/10 pt-4 mt-4 text-base font-medium text-bone">
                <dt>Total{needsZone && baseShipping > 0 && !freeShippingPromo ? ' (before delivery)' : ''}</dt>
                <dd className="text-xl font-bold text-bone">{formatPrice(total)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
