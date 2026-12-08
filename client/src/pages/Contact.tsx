import { useState, type FormEvent } from 'react';
import Reveal from '@/components/Reveal';
import { api } from '@/lib/api';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Contact() {
  usePageTitle('Contact Us');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', website: '' });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus('submitting');
    try {
      await api.sendMessage(form);
      setStatus('success');
      setForm({ name: '', email: '', phone: '', message: '', website: '' });
    } catch (err) {
      setStatus('idle');
      setError(err instanceof Error ? err.message : 'Could not send your message. Please try again.');
    }
  };

  return (
    <div className="container-site py-12 md:py-20">
      <header className="mb-10 max-w-2xl md:mb-14">
        <h1 className="storefront-title text-5xl sm:text-7xl">Contact Us</h1>
        <p className="mt-4 max-w-[52ch] text-bone/75">
          Have a question about an order, a design, or just want to say hi? Reach out to us below.
        </p>
      </header>

      <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-20">
        {/* Contact Form */}
        <div className="border border-bone/15 bg-[var(--storefront-panel)] p-5 sm:p-8 lg:p-10">
          {status === 'success' ? (
            <div className="py-10 text-center" role="status">
              <h2 className="heading-serif font-bold text-2xl">Message sent</h2>
              <p className="mt-2 text-bone/75">Thank you for reaching out. We will get back to you shortly.</p>
              <button onClick={() => setStatus('idle')} className="btn-outline mt-6">Send another</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5" aria-busy={status === 'submitting'}>
              <h2 className="heading-serif font-bold mb-6 text-2xl sm:text-3xl">Send us a message</h2>
              <div>
                <label htmlFor="contact-name" className="mb-2 block text-sm font-medium text-bone">Name</label>
                <input id="contact-name" required autoComplete="name" placeholder="Your name" className="field" value={form.name} onChange={set('name')} maxLength={100} />
              </div>
              <div>
                <label htmlFor="contact-email" className="mb-2 block text-sm font-medium text-bone">Email</label>
                <input id="contact-email" required type="email" autoComplete="email" placeholder="you@email.com" className="field" value={form.email} onChange={set('email')} maxLength={200} />
              </div>
              <div>
                <label htmlFor="contact-phone" className="mb-2 block text-sm font-medium text-bone">
                  Phone / WhatsApp <span className="font-normal text-bone/65">(optional)</span>
                </label>
                <input id="contact-phone" type="tel" autoComplete="tel" placeholder="024 123 4567" className="field" value={form.phone} onChange={set('phone')} maxLength={30} />
              </div>
              <div>
                <label htmlFor="contact-message" className="mb-2 block text-sm font-medium text-bone">Message</label>
                <textarea
                  id="contact-message"
                  required
                  placeholder="How can we help?"
                  rows={5}
                  maxLength={3000}
                  className="field min-h-36 resize-y"
                  value={form.message}
                  onChange={set('message')}
                />
              </div>
              {/* Honeypot: hidden from people, tempting to spam bots. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="contact-website">Website</label>
                <input id="contact-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </div>
              {error && <p className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
              <button type="submit" disabled={status === 'submitting'} className="btn-primary w-full sm:w-auto">
                {status === 'submitting' ? 'Sending…' : 'Send Message'}
              </button>
              <p className="text-sm text-bone/75">Need a faster reply? <a href="#contact-whatsapp" className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">Message us on WhatsApp</a>.</p>
            </form>
          )}
        </div>

        {/* Contact Info */}
        <div className="divide-y divide-bone/15 border-y border-bone/15 [&>div]:py-5">
          <Reveal delay={100}>
            <h2 className="text-lg font-bold text-bone">Customer Support</h2>
            <p className="mt-2 text-bone/75">
              Email us at <a href="mailto:support@levush.com" className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">support@levush.com</a>
              <br />We typically reply within 24 hours.
            </p>
          </Reveal>

          <Reveal delay={150}>
            <h2 id="contact-whatsapp" className="scroll-mt-32 text-lg font-bold text-bone">Call / WhatsApp</h2>
            <p className="mt-2 space-y-1 text-bone/75">
              <a href="https://wa.me/233204874332" className="block font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">
                020 487 4332
              </a>
              <a href="https://wa.me/233504337014" className="block font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">
                050 433 7014
              </a>
            </p>
            <p className="mt-1 text-sm text-bone/65">To place an order or pre-order, message us anytime.</p>
          </Reveal>

          <Reveal delay={200}>
            <h2 className="text-lg font-bold text-bone">Follow Us</h2>
            <p className="mt-2 text-bone/75">
              <a
                href="https://instagram.com/levushcreations"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current"
              >
                @levushcreations
              </a>{' '}
              on Instagram
            </p>
          </Reveal>

          <Reveal delay={250}>
            <h2 className="text-lg font-bold text-bone">Wholesale & Custom</h2>
            <p className="mt-2 text-bone/75">
              Interested in carrying Levush in your store or creating custom pieces for your ministry?
              <br />Reach out to <a href="mailto:partners@levush.com" className="font-medium text-[#ab291c] underline decoration-gold/45 underline-offset-4 hover:decoration-current">partners@levush.com</a>.
            </p>
          </Reveal>

          <Reveal delay={300}>
            <h2 className="text-lg font-bold text-bone">Studio</h2>
            <p className="mt-2 text-bone/75">
              Accra, Ghana<br />
              (Online operations only)
            </p>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
