import { Link } from 'react-router-dom';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Privacy() {
  usePageTitle('Privacy Policy');
  return (
    <div className="container-site py-10 md:py-16">
      <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-sm text-bone/65">
        <Link to="/" className="hover:text-bone hover:underline">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-medium text-bone">Privacy Policy</span>
      </nav>

      <h1 className="storefront-title mb-8 text-4xl sm:text-6xl">Privacy Policy</h1>
      
      <div className="max-w-[72ch] border-t border-bone/15 pt-5 leading-relaxed text-bone/80">
        <p className="mb-7 text-sm text-bone/65">Last updated: {new Date().toLocaleDateString()}</p>
        
        <p>At Levush, we are committed to protecting your privacy and ensuring that your personal information is handled safely and responsibly.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">1. Information We Collect</h2>
        <p>We collect information that you provide directly to us when you create an account, make a purchase, or sign up for our newsletter. This includes your name, email address, shipping address, phone number, and payment information.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">2. How We Use Your Information</h2>
        <p>We use the information we collect to process your transactions, communicate with you about your orders, send you marketing communications (if you've opted in), and improve our site and services.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">3. Sharing of Information</h2>
        <p>We do not sell or rent your personal information to third parties. We only share information with trusted third-party service providers (such as payment processors and shipping companies) necessary to fulfill your orders.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">4. Your Rights</h2>
        <p>You have the right to access, update, or delete your personal information at any time. If you wish to do so, please log into your account or contact our support team at <a href="mailto:support@levush.com" className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">support@levush.com</a>.</p>
      </div>
    </div>
  );
}
