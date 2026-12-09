import { createHash } from 'node:crypto';
import { Router } from '../lib/router.js';
import { requireAdmin, resolveCaller } from '../lib/auth.js';
import { rateLimit } from '../lib/rateLimit.js';
import { getProductsByIds, isSoldOut } from '../store/productStore.js';
import { findZone, getSettings, shippingFor } from '../store/settingsStore.js';
import {
  CouponRejectedError,
  IdempotencyMismatchError,
  ORDER_ID_RE,
  ORDER_STATUSES,
  placeOrder,
  listAllOrders,
  listOrdersForUser,
  trackOrder,
  updateOrder,
  type OrderItem,
  type OrderStatus,
} from '../store/orderStore.js';

const router = Router();

// Anonymous checkout: cap how fast one address can create orders (spam, stock/coupon abuse).
const orderLimit = rateLimit({
  max: 10,
  windowMs: 10 * 60_000,
  message: 'You’ve placed several orders in a short time. Please wait a few minutes or reach us on WhatsApp.',
});

// Clients send a fresh random key per checkout attempt so a retried request
// (e.g. the reply was lost on a flaky connection) can't create a second order.
const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

router.post('/', orderLimit, async (req, res) => {
  const { items, email, couponCode, shippingAddress, paymentMethod, deliveryZoneId } = req.body ?? {};
  const idemKey = req.get('Idempotency-Key');
  if (idemKey !== undefined && !IDEMPOTENCY_KEY_RE.test(idemKey)) {
    return res.status(400).json({ error: 'Invalid Idempotency-Key (16–64 letters, digits, - or _).' });
  }
  const settings = await getSettings();

  if (!settings.ordersOpen) {
    return res.status(503).json({ error: settings.closedMessage || 'Orders are paused right now.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item.' });
  }
  if (items.length > 50) {
    return res.status(400).json({ error: 'Too many line items in one order.' });
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'A valid email is required.' });
  }
  const addr = shippingAddress && typeof shippingAddress === 'object' ? shippingAddress : null;
  const field = (v: unknown) => String(v ?? '').trim().slice(0, 200);
  if (!addr || !field(addr.firstName) || !field(addr.address) || !field(addr.city) || !field(addr.phone)) {
    return res.status(400).json({ error: 'Delivery name, address, city and phone are required.' });
  }

  // When the shop has delivery zones, the customer must pick one of them.
  const zone = findZone(settings, deliveryZoneId ? String(deliveryZoneId) : null);
  if (settings.deliveryZones.length > 0 && !zone) {
    return res.status(400).json({ error: 'Please choose a delivery option.' });
  }

  // Price, name and availability always come from the trusted catalogue —
  // never from the request.
  const catalogue = await getProductsByIds((items as OrderItem[]).map((i) => String(i?.productId)));
  const validItems: OrderItem[] = [];
  let subtotal = 0;
  for (const raw of items as OrderItem[]) {
    const product = catalogue.get(String(raw?.productId));
    if (!product || product.isHidden) {
      // Name comes from the catalogue when we have it; never echo client-sent text.
      const label = product?.name ? `“${product.name}”` : 'One of the items in your bag';
      return res.status(400).json({ error: `${label} is no longer available.` });
    }
    const quantity = Math.floor(Number(raw.quantity) || 0);
    if (quantity < 1 || quantity > settings.maxQtyPerItem) {
      return res.status(400).json({ error: `Quantity for ${product.name} must be between 1 and ${settings.maxQtyPerItem}.` });
    }
    const size = raw.size ? String(raw.size) : undefined;
    if (product.sizes?.length && (!size || !product.sizes.includes(size))) {
      return res.status(400).json({ error: `Please choose a valid size for ${product.name}.` });
    }
    // colorKey is the colourway id; `color` is the human label kept on the order.
    const colorKey = String((raw as OrderItem & { colorKey?: string }).colorKey ?? '');
    const colorway = product.colorways.find((c) => c.name === colorKey || c.label === raw.color);
    if (colorway && size && isSoldOut(product, colorway.name, size)) {
      return res.status(409).json({
        error: `${product.name} (${colorway.label}, ${size}) just sold out. Please remove it from your bag.`,
        soldOut: true,
      });
    }
    subtotal += product.price * quantity;
    // Picture from the catalogue, never from the request (it is shown in the admin
    // screen). Inline data-URL images can be tens of KB each; keep orders lean.
    const catalogueImage = colorway?.image ?? product.colorways[0]?.image;
    const image = catalogueImage && !catalogueImage.startsWith('data:') ? catalogueImage : undefined;
    validItems.push({
      productId: product.id,
      name: product.name,
      ...(image ? { image } : {}),
      ...(raw.color ? { color: String(raw.color).slice(0, 60) } : {}),
      ...(size ? { size } : {}),
      quantity,
      price: product.price,
    });
  }

  const caller = await resolveCaller(req);
  const orderInput = {
    email,
    uid: caller?.uid ?? null,
    shippingAddress: {
      firstName: field(addr.firstName),
      lastName: field(addr.lastName),
      address: field(addr.address),
      city: field(addr.city),
      phone: field(addr.phone),
    },
    // Firestore rejects `undefined` fields, so omit rather than set them.
    ...(paymentMethod ? { paymentMethod: String(paymentMethod).slice(0, 60) } : {}),
    ...(zone ? { delivery: { id: zone.id, name: zone.name, eta: zone.eta } } : {}),
    items: validItems,
    subtotal,
    shipping: shippingFor(subtotal, settings, zone?.id),
  };
  const coupon = couponCode ? String(couponCode) : null;
  // Hash of what will actually be ordered (validated values, not raw input).
  const requestHash = createHash('sha256').update(JSON.stringify([orderInput, coupon])).digest('hex');
  try {
    const { order, replayed } = await placeOrder(orderInput, coupon, idemKey ? { key: idemKey, requestHash } : undefined);
    if (replayed) res.set('Idempotent-Replayed', 'true');
    res.status(replayed ? 200 : 201).json({
      id: order.id,
      status: order.status,
      total: order.total,
      discount: order.discount,
      shipping: order.shipping,
    });
  } catch (e) {
    if (e instanceof CouponRejectedError) return res.status(409).json({ error: e.message, coupon: true });
    if (e instanceof IdempotencyMismatchError) return res.status(422).json({ error: e.message });
    console.error('[orders] create failed:', e);
    res.status(500).json({ error: 'Could not place your order. Please try again.' });
  }
});

// Brake on guessing order numbers (the phone check is the real protection).
const trackLimit = rateLimit({
  max: 20,
  windowMs: 10 * 60_000,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});

router.post('/track', trackLimit, async (req, res) => {
  const id = String(req.body?.id ?? '').trim();
  const phone = String(req.body?.phone ?? '');
  if (!ORDER_ID_RE.test(id.toUpperCase()) || !phone.trim()) {
    return res.status(400).json({ error: 'Enter your order number (e.g. LV-1A2B3C4D) and the phone number you ordered with.' });
  }
  const order = await trackOrder(id, phone);
  // Same message whether the order doesn't exist or the phone is wrong.
  if (!order) return res.status(404).json({ error: 'We couldn’t find an order with that number and phone. Check both and try again.' });
  res.set('Cache-Control', 'no-store');
  res.json(order);
});

router.get('/mine', async (req, res) => {
  const caller = await resolveCaller(req);
  if (!caller) return res.status(401).json({ error: 'Sign in to view your orders.' });
  res.json(await listOrdersForUser(caller.uid));
});

// ── Admin ──
router.get('/', requireAdmin, async (_req, res) => {
  res.json(await listAllOrders());
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const status = req.body?.status === undefined ? undefined : (String(req.body.status) as OrderStatus);
  if (status !== undefined && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${ORDER_STATUSES.join(', ')}` });
  }
  const customerNote = typeof req.body?.customerNote === 'string' ? req.body.customerNote : undefined;
  const updated = await updateOrder(req.params.id, { status, customerNote });
  if (!updated) return res.status(404).json({ error: 'Order not found.' });
  res.json(updated);
});

export default router;
