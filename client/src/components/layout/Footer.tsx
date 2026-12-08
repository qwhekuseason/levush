import { Link } from 'react-router-dom';
import Logo from '@/components/Logo';

const cols = [
  {
    title: 'Shop',
    links: [
      { to: '/shop', label: 'All Pieces' },
      { to: '/shop?collection=Remix', label: 'Remix Collection' },
      { to: '/shop?collection=Statement', label: 'Statement Collection' },
    ],
  },
  {
    title: 'Levush',
    links: [
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact Us' },
      { to: '/track', label: 'Track Your Order' },
      { to: '/saved', label: 'Saved Pieces' },
      { to: '/account', label: 'Account' },
    ],
  },
  {
    title: 'Help & Policies',
    links: [
      { to: '/policies/shipping-returns', label: 'Shipping & Returns' },
      { to: '/policies/terms', label: 'Terms of Service' },
      { to: '/policies/privacy', label: 'Privacy Policy' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-[#24201c] text-[#f7f2e9]">
      <div className="container-site grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:grid-cols-3 lg:grid-cols-[1.45fr_1fr_1fr_1fr] lg:py-16">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo className="!text-[#f7f2e9]" />
          <p className="mt-5 max-w-xs text-base font-semibold">Faith, worn.</p>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#d3c9be]">
            Scripture streetwear from Ghana.
            <span className="mt-1 block">
              <span lang="he" dir="rtl">לְבוּשׁ</span> — “garment.”
            </span>
          </p>
        </div>

        {cols.map((col) => (
          <div key={col.title}>
            <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em]">{col.title}</h2>
            <ul className="space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.to}
                    className="text-sm leading-relaxed text-[#d3c9be] decoration-gold underline-offset-4 hover:text-white hover:underline focus-visible:!outline-gold-light"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

      </div>

      <div className="border-t border-white/15">
        <div className="container-site flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-[#d3c9be]">
          <p>© {new Date().getFullYear()} Levush. All rights reserved.</p>
          <p className="italic">Wear the Word.</p>
        </div>
      </div>
    </footer>
  );
}
