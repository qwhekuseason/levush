import { Link } from 'react-router-dom';
import Reveal from '@/components/Reveal';
import { ArrowRight } from '@/components/icons';
import { usePageTitle } from '@/lib/usePageTitle';

const values = [
  {
    title: 'Intention',
    body: 'Nothing on a Levush piece is arbitrary. Every verse is chosen, every layout considered. We design slowly so the message lands.',
  },
  {
    title: 'Quality',
    body: 'Heavyweight cotton, soft-hand prints, and finishing that survives the wash. Clothing meant to be worn, not just admired.',
  },
  {
    title: 'Witness',
    body: 'A Levush tee is a quiet invitation. It starts conversations, sparks questions, and lets you carry your faith into the everyday.',
  },
];

export default function About() {
  usePageTitle('Our Story');
  return (
    <div>
      {/* Hero */}
      <section className="container-site grid items-center gap-10 py-10 md:grid-cols-[1fr_0.85fr] md:gap-12 md:py-16 lg:gap-20">
        <div>
          <p className="eyebrow mb-4">Our Story</p>
          <h1 className="storefront-title text-[clamp(3rem,7vw,6rem)]">
            The name means <span className="block text-[#ab291c]">“garment.”</span>
          </h1>
          <p className="mt-8 max-w-[48ch] leading-relaxed text-bone/75">
            <strong className="font-semibold text-bone">Levush</strong> (<span lang="he" dir="rtl">לְבוּשׁ</span>) is the
            Hebrew word for clothing — but in scripture it carries more weight than fabric. We are
            told to clothe ourselves with compassion, with strength and dignity, with Christ
            himself. That idea became a brand.
          </p>
          <p className="mt-4 max-w-[48ch] leading-relaxed text-bone/75">
            Levush started with a simple conviction: what you wear can speak. So we make pieces that
            speak well — premium streetwear that carries the Word with style and without
            compromise.
          </p>
        </div>
        <div>
          <div className="aspect-[4/5] max-h-[36rem] overflow-hidden bg-[#d2c5b6]">
            <img
              src="/assets/models/IMG_2770.webp"
              srcSet="/assets/models/IMG_2770-640.webp 640w, /assets/models/IMG_2770.webp 1024w"
              sizes="(min-width: 1280px) 550px, (min-width: 768px) 45vw, 93vw"
              alt="Studio portrait of a model wearing the white I Want It God's Way Levush tee"
              decoding="async"
              className="h-full w-full object-cover object-[center_35%]"
            />
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-y border-bone/15 bg-[var(--storefront-panel)]">
        <div className="container-site py-12 md:py-16">
          <Reveal className="mb-8">
            <h2 className="heading-serif font-bold text-3xl sm:text-4xl">What we stand on</h2>
          </Reveal>
          <div className="grid gap-6 md:grid-cols-3 md:gap-10">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 90} className="border-t border-bone/20 pt-5">
                <h3 className="text-xl font-bold text-bone">{v.title}</h3>
                <p className="mt-3 max-w-[38ch] leading-relaxed text-bone/75">{v.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Verse band */}
      <section className="container-site py-14 md:py-20">
        <Reveal>
          <figure className="mx-auto max-w-4xl border-l-4 border-gold pl-6 sm:pl-10">
            <blockquote className="text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
              “Clothe yourselves with compassion, kindness, humility, gentleness and patience.”
            </blockquote>
            <figcaption className="mt-4 text-sm font-semibold text-[#ab291c]">Colossians 3:12</figcaption>
          </figure>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="border-t border-bone/15">
        <Reveal className="container-site flex flex-wrap items-center justify-between gap-6 py-10 md:py-14">
          <h2 className="heading-serif font-bold text-3xl sm:text-4xl">Wear the Word with us.</h2>
          <Link to="/shop" className="btn-primary">
            Shop the Collection <ArrowRight width={18} height={18} />
          </Link>
        </Reveal>
      </section>
    </div>
  );
}
