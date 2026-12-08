import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import CartDrawer from '@/components/CartDrawer';
import { useStoreSettings } from '@/context/StoreSettingsContext';

export default function Layout() {
  const { pathname } = useLocation();
  const { announcement } = useStoreSettings().settings;
  const hasAnnouncement = announcement.enabled && announcement.text.trim().length > 0;
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  // Scroll to top on route change.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return (
    <div className={`flex min-h-screen flex-col ${isAdminRoute ? 'bg-ink' : 'storefront'}`}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-5 focus:top-3 focus:z-[110] focus:bg-[#f7f2e9] focus:px-4 focus:py-3 focus:font-semibold">
        Skip to content
      </a>
      <Navbar />
      <CartDrawer />
      {/* top padding clears the fixed navbar (+ 36px announcement bar when shown) */}
      <main id="main-content" tabIndex={-1} className={hasAnnouncement ? 'flex-1 pt-[100px] md:pt-[116px]' : 'flex-1 pt-16 md:pt-20'}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
