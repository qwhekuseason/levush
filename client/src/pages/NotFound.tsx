import { Link } from 'react-router-dom';
import { usePageTitle } from '@/lib/usePageTitle';

export default function NotFound() {
  usePageTitle('Page Not Found');
  return (
    <div className="container-site flex min-h-[55vh] flex-col items-start justify-center py-16 md:py-24">
      <p className="eyebrow mb-4">404</p>
      <h1 className="storefront-title max-w-[14ch] text-5xl sm:text-7xl">This page wandered off.</h1>
      <p className="mt-5 text-bone/75">Let’s get you back to the collection.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="btn-primary">Home</Link>
        <Link to="/shop" className="btn-outline">Shop</Link>
      </div>
    </div>
  );
}
