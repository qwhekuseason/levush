import { useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { classNames, formatPrice } from '@/lib/format';
import type { Order } from '@/types';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Account() {
  usePageTitle('Your Account');
  const { user, role, isAdmin, loading, logout, authHeader } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setOrdersLoading(true);
      try {
        const header = await authHeader();
        if (header) setOrders(await api.listMyOrders(header));
      } catch {
        /* ignore */
      } finally {
        setOrdersLoading(false);
      }
    })();
  }, [user, authHeader]);

  if (loading) {
    return (
      <div className="container-site flex h-[70vh] items-center justify-center text-bone/75">
        <div className="text-center" role="status">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent mx-auto mb-4" />
          <p className="text-sm font-medium">Loading profile...</p>
        </div>
      </div>
    );
  }

  // Redirect to Sign In if not logged in
  if (!user) {
    return <Navigate to="/signin" replace />;
  }

  return (
    <div className="container-site min-h-[65vh] py-12 md:py-20">
      {/* Welcome header */}
      <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow mb-4">Your Account</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="storefront-title text-4xl sm:text-6xl">
              Welcome{user.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}.
            </h1>
            <span
              className={classNames(
                'px-2.5 py-1 text-xs font-semibold capitalize',
                isAdmin ? 'bg-gold text-bone' : 'border border-bone/20 text-bone/75'
              )}
            >
              {role}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/settings" className="btn-outline">
            Account Settings
          </Link>
          <button onClick={logout} className="btn-outline">
            Sign out
          </button>
        </div>
      </header>

      {/* Main dashboard grid */}
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {/* Profile Card */}
        <section
          className="border border-bone/15 bg-[var(--storefront-panel)] p-5 sm:p-7"
        >
          <div>
            <h2 className="heading-serif mb-6 text-2xl font-bold">Profile</h2>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="mb-1 text-sm text-bone/65">Name</dt>
                <dd className="break-words text-base font-medium text-bone">{user.displayName ?? '—'}</dd>
              </div>
              <div>
                <dt className="mb-1 text-sm text-bone/65">Email</dt>
                <dd className="break-words font-medium text-bone">{user.email}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 space-y-3">
            {isAdmin && (
              <Link to="/admin" className="btn-primary w-full">
                Go to Admin Panel
              </Link>
            )}
            <Link to="/shop" className="btn-outline w-full">
              Shop Collections
            </Link>
          </div>
        </section>

        {/* Orders Card */}
        <section
          className="border border-bone/15 bg-[var(--storefront-panel)] p-5 sm:p-7"
        >
          <h2 className="heading-serif mb-6 text-2xl font-bold">Order History</h2>

          {ordersLoading ? (
            <div className="flex h-48 items-center justify-center" role="status">
              <span className="sr-only">Loading orders…</span>
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-gold border-t-transparent" />
            </div>
          ) : orders.length === 0 ? (
            <div className="flex min-h-40 flex-col items-start justify-center border-t border-bone/15 py-6">
              <p className="text-sm text-bone/75">You haven't placed any orders yet.</p>
              <Link to="/shop" className="mt-4 font-semibold text-[#ab291c] underline underline-offset-4">
                Browse Shop →
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <ul className="divide-y divide-bone/15 border-y border-bone/15">
                {orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
                    <div>
                      <p className="font-mono text-sm font-bold text-bone">{o.id}</p>
                      <p className="mt-1 text-sm text-bone/65">
                        {o.items.length} item(s) · {new Date(o.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-bone">{formatPrice(o.total)}</p>
                      <p className={classNames(
                        "mt-1 text-sm font-medium capitalize",
                        o.status === 'paid' || o.status === 'shipped' ? 'text-green-700' :
                        o.status === 'cancelled' ? 'text-red-800' : 'text-bone/75'
                      )}>
                        {o.status === 'received' ? 'Awaiting payment' : o.status}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
