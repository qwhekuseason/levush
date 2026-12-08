import { Link } from 'react-router-dom';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Terms() {
  usePageTitle('Terms of Service');
  return (
    <div className="container-site py-10 md:py-16">
      <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-sm text-bone/65">
        <Link to="/" className="hover:text-bone hover:underline">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-medium text-bone">Terms of Service</span>
      </nav>

      <h1 className="storefront-title mb-8 text-4xl sm:text-6xl">Terms of Service</h1>
      
      <div className="max-w-[72ch] border-t border-bone/15 pt-5 leading-relaxed text-bone/80">
        <p className="mb-7 text-sm text-bone/65">Last updated: {new Date().toLocaleDateString()}</p>
        
        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">1. Agreement to Terms</h2>
        <p>By accessing or using Levush's website, you agree to be bound by these Terms of Service. If you disagree with any part of the terms, you may not access our services.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">2. Intellectual Property</h2>
        <p>The service and its original content, features, and functionality are and will remain the exclusive property of Levush and its licensors. Our brand, logos, and designs are protected by copyright and trademark laws.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">3. Purchases</h2>
        <p>If you wish to purchase any product made available through the store, you may be asked to supply certain information relevant to your purchase including, without limitation, your name, email, phone number, and address.</p>

        <h2 className="heading-serif font-bold mb-3 mt-8 border-t border-bone/15 pt-6 text-2xl text-bone">4. Changes</h2>
        <p>We reserve the right, at our sole discretion, to modify or replace these Terms at any time. We will try to provide at least 30 days' notice prior to any new terms taking effect.</p>
      </div>
    </div>
  );
}
