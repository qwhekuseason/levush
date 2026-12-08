import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from '@/components/Logo';
import { CartIcon, CloseIcon, MenuIcon, UserIcon } from '@/components/icons';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useWishlist } from '@/context/WishlistContext';
import { classNames } from '@/lib/format';

const baseLinks = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact Us' },
];

export default function Navbar() {
  const { count, openCart } = useCart();
  const { isAdmin, user } = useAuth();
  const { saved } = useWishlist();
  const { announcement } = useStoreSettings().settings;
  const showAnnouncement = announcement.enabled && announcement.text.trim().length > 0;
  const links = isAdmin ? [...baseLinks, { to: '/admin', label: 'Admin' }] : baseLinks;
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const menuRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.key]);

  useEffect(() => {
    const menu = menuRef.current;
    if (!mobileOpen || !menu) return;

    const desktop = window.matchMedia('(min-width: 768px)');
    if (desktop.matches) {
      setMobileOpen(false);
      return;
    }

    const prev = document.body.style.overflow;
    const closeOnDesktop = () => setMobileOpen(false);
    menu.showModal();
    document.body.style.overflow = 'hidden';
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      document.body.style.overflow = prev;
      desktop.removeEventListener('change', closeOnDesktop);
      if (menu.open) menu.close();
    };
  }, [mobileOpen]);

  return (
    <header
      className={classNames(
        'site-header fixed inset-x-0 top-0 z-50 border-b border-bone/10 transition-colors duration-200',
        scrolled ? 'bg-[#f7f2e9]/95 backdrop-blur-md' : 'bg-[#f7f2e9]'
      )}
    >
      {showAnnouncement && (
        <div className="flex h-9 items-center justify-center bg-gold px-4 text-center text-xs font-semibold tracking-wide text-[#1d1917]">
          {announcement.link ? (
            <Link to={announcement.link} className="truncate hover:underline underline-offset-2">
              {announcement.text} →
            </Link>
          ) : (
            <span className="truncate">{announcement.text}</span>
          )}
        </div>
      )}
      <nav className="container-site grid h-16 grid-cols-[1fr_auto] items-center md:h-20 md:grid-cols-[1fr_auto_1fr]" aria-label="Main navigation">
        <Logo className="justify-self-start" />

        <ul className="hidden items-center gap-4 md:flex lg:gap-8">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  classNames(
                    'inline-flex min-h-11 items-center whitespace-nowrap border-y-2 border-t-transparent text-sm font-semibold transition-colors',
                    isActive ? 'border-b-gold text-bone' : 'border-b-transparent text-bone/70 hover:text-bone'
                  )
                }
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-self-end sm:gap-1">
          <Link
            to="/saved"
            className="relative grid size-11 place-items-center text-bone/80 transition-colors hover:bg-bone/5 hover:text-bone"
            aria-label={saved.length ? `Saved pieces (${saved.length})` : 'Saved pieces'}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinejoin="round" d="M12 20.5s-7.5-4.4-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.8-9.3 9.2-9.3 9.2z" />
            </svg>
            {saved.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-bone text-[10px] font-bold text-ink shadow-sm">
                {saved.length}
              </span>
            )}
          </Link>
          <Link
            to={user ? '/account' : '/signin'}
            className="grid size-11 place-items-center text-bone/80 transition-colors hover:bg-bone/5 hover:text-bone"
            aria-label="Account"
          >
            <UserIcon width={22} height={22} strokeWidth={1.5} />
          </Link>
          <button
            type="button"
            onClick={openCart}
            className="relative grid size-11 place-items-center text-bone/80 transition-colors hover:bg-bone/5 hover:text-bone"
            aria-label="Open cart"
          >
            <CartIcon width={22} height={22} strokeWidth={1.5} />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-gold text-[10px] font-bold text-bone">
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="grid size-11 place-items-center text-bone/80 transition-colors hover:bg-bone/5 hover:text-bone md:hidden"
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            <MenuIcon />
          </button>
        </div>
      </nav>

      <dialog
        id="mobile-menu"
        ref={menuRef}
        aria-label="Menu"
        onClose={() => setMobileOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setMobileOpen(false);
        }}
        className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[min(88vw,26rem)] max-w-none bg-[#f7f2e9] text-bone backdrop:bg-[#1d1917]/45 motion-safe:open:animate-fade-in"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-bone/15 px-6">
            <span className="eyebrow">Menu</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="grid size-11 place-items-center hover:bg-bone/5"
              aria-label="Close menu"
            >
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-6 py-7">
            <ul className="divide-y divide-bone/15 border-y border-bone/15">
              {links.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.to === '/'}
                    className="flex items-center justify-between py-3 text-2xl font-bold tracking-tight hover:text-[#ab291c] aria-[current=page]:text-[#ab291c]"
                  >
                    {link.label}
                    <span aria-hidden="true" className="text-base">→</span>
                  </NavLink>
                </li>
              ))}
            </ul>

            <ul className="mt-7 space-y-1 text-sm font-medium">
              <li><Link to="/saved" className="flex min-h-11 items-center justify-between hover:underline">Saved pieces {saved.length > 0 && <span>{saved.length}</span>}</Link></li>
              <li><Link to="/track" className="flex min-h-11 items-center hover:underline">Track your order</Link></li>
              <li><Link to={user ? '/account' : '/signin'} className="flex min-h-11 items-center hover:underline">{user ? 'My account' : 'Sign in'}</Link></li>
            </ul>
          </nav>
        </div>
      </dialog>
    </header>
  );
}
