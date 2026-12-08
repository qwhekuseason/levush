import { Link } from 'react-router-dom';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { formatPrice } from '@/lib/format';
import { usePageTitle } from '@/lib/usePageTitle';

export default function ShippingReturns() {
  usePageTitle('Shipping & Returns');
  const { settings } = useStoreSettings();
  return (
    <div className="container-site py-10 md:py-16">
      <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-sm text-bone/65">
        <Link to="/" className="hover:text-bone hover:underline">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-medium text-bone">Shipping & Returns</span>
      </nav>

      <h1 className="storefront-title mb-8 text-4xl sm:text-6xl">Shipping & Returns</h1>
      
      <div className="max-w-[72ch] space-y-8 border-t border-bone/15 pt-8 leading-relaxed text-bone/80">
        <section className="border-b border-bone/15 pb-8">
          <h2 className="heading-serif font-bold text-2xl text-bone mb-4">Shipping Policy</h2>
          <p className="mb-4">
            All orders are processed within 1 to 3 business days (excluding weekends and holidays) after receiving your order confirmation email. You will receive another notification when your order has shipped.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-bone/70">
            <li><strong>Standard Delivery (Ghana):</strong> 2-4 business days. Cost: {formatPrice(settings.shippingFee)}</li>
            {settings.freeShippingThreshold > 0 && (
              <li><strong>Free Shipping:</strong> On all domestic orders over {formatPrice(settings.freeShippingThreshold)}</li>
            )}
            <li><strong>International Shipping:</strong> We currently do not offer international shipping but are working to bring Levush to the world soon.</li>
          </ul>
        </section>

        <section className="border-b border-bone/15 pb-8">
          <h2 className="heading-serif font-bold text-2xl text-bone mb-4">Returns & Exchanges</h2>
          <p className="mb-4">
            We want you to be completely satisfied with your Levush purchase. If you are not completely satisfied, you may return the item within 14 days of receiving it for a full refund or exchange.
          </p>
          <h3 className="font-bold text-bone mb-2">Conditions for Return:</h3>
          <ul className="list-disc pl-5 space-y-2 text-bone/70 mb-4">
            <li>Items must be unworn, unwashed, and have original tags attached.</li>
            <li>Items must be returned in their original packaging.</li>
            <li>Receipt or proof of purchase is required.</li>
          </ul>
          <p>
            To initiate a return, please contact us at <a href="mailto:support@levush.com" className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">support@levush.com</a> with your order number.
          </p>
        </section>

        <section className="border-b border-bone/15 pb-8">
          <h2 className="heading-serif font-bold text-2xl text-bone mb-4">Refunds</h2>
          <p>
            Once your return is received and inspected, we will notify you of the approval or rejection of your refund. If approved, your refund will be processed, and a credit will automatically be applied to your original method of payment within 5-7 business days.
          </p>
        </section>
      </div>
    </div>
  );
}
