import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { testimonials, verseChips } from '@/data/products';
import { useCatalog } from '@/context/CatalogContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { formatPrice, productImage } from '@/lib/format';
import { modelSrcSet } from '@/lib/img';
import { productSoldOut } from '@/lib/stock';
import ProductCard from '@/components/ProductCard';
import CinematicIntro from '@/components/CinematicIntro';
import RunwayLooks, { buildLooks } from '@/components/runway/RunwayLooks';
import { ArrowRight } from '@/components/icons';
import type { HomeSectionKey, Product } from '@/types';
import './Home.css';

const DEFAULT_FEATURED = ['lion-of-judah', 'god-is-with-me', 'made-for-more', 'praise-god'];
const COLLECTIONS = [
  { name: 'Statement', image: '/assets/carosel/IMG_2759.webp' },
  { name: 'Remix', image: '/assets/models/IMG_2765.webp' },
];
const LOOKBOOK_COVER = [
  { slug: 'i-want-it-gods-way', title: 'I Want It God’s Way', reference: 'John 14:6' },
  { slug: 'light-of-the-world', title: 'Light of the World', reference: 'Matthew 5:14' },
];
const LOOKBOOK_PORTRAIT = { slug: 'excellent', title: 'Excellent', reference: 'Daniel 6:3' };
const [scriptureHeading, ...scriptureVerses] = verseChips;
const ARROW = <ArrowRight width={17} height={17} />;

export default function Home() {
  const { products, getProduct } = useCatalog();
  const { hash, search } = useLocation();
  const { settings } = useStoreSettings();
  const { hero, featuredIds, sections, intro, story } = settings.homepage;
  const previewScripture = import.meta.env.DEV && hash === '#scripture-title';
  const scrollToScripture = hash === '#scripture-title' && (previewScripture || sections.some(({ key, visible }) => key === 'marquee' && visible));
  const looks = useMemo(() => buildLooks(products), [products]);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (hash !== '#lookbook-title' && hash !== '#levush-promise' && !scrollToScripture) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, scrollToScripture]);

  const storyProduct = products.find((product) => product.id === story.productId);
  const storyColor = storyProduct?.colorways.find((color) => color.name === story.color);
  const storyImage = storyProduct && (
    storyColor ? productImage(storyProduct, storyColor.name) : storyProduct.modelImage || productImage(storyProduct)
  );

  const picked = featuredIds.map((id) => products.find((product) => product.id === id)).filter((product) => product !== undefined);
  const editorialPicks = DEFAULT_FEATURED.map(getProduct).filter((product): product is Product => product !== undefined && !productSoldOut(product));
  const available = products.filter((product) => !productSoldOut(product));
  const featured = picked.length ? picked : [...new Set([...editorialPicks, ...available, ...products])].slice(0, 4);
  const collections = COLLECTIONS.map((collection) => ({
    ...collection,
    count: products.filter((product) => product.collection === collection.name).length,
  })).filter(({ count }) => count > 0);
  const coverLooks = LOOKBOOK_COVER.map((look) => ({ ...look, product: getProduct(look.slug) }));
  const portraitProduct = getProduct(LOOKBOOK_PORTRAIT.slug);
  const showPromise = sections.some(({ key, visible }) => key === 'promise' && visible);
  const showTestimonials = sections.some(({ key, visible }) => key === 'testimonials' && visible);
  const brandPromise = (
    <section className="home-promise" aria-labelledby="levush-promise">
      <div className="container-site home-section home-promise-layout">
        <div className="home-promise-copy">
          <h2 id="levush-promise" className="home-label scroll-mt-32">The Levush promise</h2>
          <ul className="home-promise-list">
            {[
              { title: 'Premium Cotton', description: 'Heavyweight ringspun fabric built to outlast trends.' },
              { title: 'Made With Intention', description: 'Every print is a verse chosen on purpose.' },
              { title: 'Wear the Word', description: 'Clothing that opens conversations about faith.' },
            ].map(({ title, description }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="home-promise-photo">
          <img
            src="/assets/models/IMG_2778.webp"
            srcSet={modelSrcSet('/assets/models/IMG_2778.webp')}
            sizes="(min-width: 768px) 45vw, 90vw"
            alt="A model adjusting her sunglasses in a burgundy I Want It God’s Way tee"
            width={1024}
            height={1536}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );

  const homepageSections: Record<HomeSectionKey, JSX.Element | null> = {
    featured: featured.length > 0 ? (
      <section className="container-site home-section" aria-labelledby="featured-title">
        <div className="home-section-heading">
          <div>
            <p className="home-label">The collection</p>
            <h2 id="featured-title" className="home-title">New &amp; Noted</h2>
          </div>
          <Link to="/shop" className="home-link">View all pieces {ARROW}</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {featured.map((product) => <ProductCard key={product.id} product={product} editorial />)}
        </div>
      </section>
    ) : null,
    story: storyProduct && storyImage ? (
      <section className="home-story text-[#f7f2e9]" aria-labelledby="story-title">
        <div className="container-site home-section grid items-center gap-8 md:grid-cols-2 md:gap-12 lg:gap-[9%]">
          <div>
            <h2 id="story-title" className="home-label">From Verse to Garment</h2>
            <blockquote className="my-5 md:my-7">
              <p className="home-title">“{story.verse || storyProduct.verse.text}”</p>
              <cite className="mt-4 block text-sm font-semibold not-italic text-[#d3c9be] md:mt-6">{story.reference || storyProduct.verse.reference}</cite>
            </blockquote>
            {story.notes.some(Boolean) && (
              <ul className="space-y-1 border-t border-white/20 pt-5 text-sm leading-relaxed text-[#d3c9be]">
                {story.notes.filter(Boolean).map((note, i) => <li key={i}>{note}</li>)}
              </ul>
            )}
            <Link to={`/shop/${storyProduct.slug}`} className="home-link mt-6">Shop {storyProduct.name} {ARROW}</Link>
          </div>
          <figure>
            <div className="aspect-[4/5] overflow-hidden bg-[#463931]">
              <img
                src={storyImage}
                srcSet={modelSrcSet(storyImage)}
                sizes="(min-width: 768px) 50vw, 100vw"
                alt={storyProduct.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-[50%_55%]"
              />
            </div>
            <figcaption className="mt-3 flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="font-semibold">{storyProduct.name}</span>
              {storyColor && <span className="text-[#d3c9be]">{storyColor.label}</span>}
            </figcaption>
          </figure>
        </div>
      </section>
    ) : null,
    lookbook: (
      <section className="home-lookbook" aria-labelledby="lookbook-title">
        <div className="container-site home-section">
          <div className="home-lookbook-heading">
            <h2 id="lookbook-title" className="scroll-mt-32">The Studio Lookbook</h2>
            <Link to="/studio" className="home-lookbook-cta">Explore the Studio {ARROW}</Link>
          </div>
          <div className="home-lookbook-spread">
            <figure className="home-lookbook-cover">
              <div className="home-lookbook-photo">
                <img
                  src="/assets/carosel/IMG_2785.webp"
                  alt="Two models in brown and crimson Levush tees, with both scripture prints visible"
                  width={1024}
                  height={1536}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <figcaption className="home-lookbook-pair">
                {coverLooks.map(({ slug, title, reference, product }) => (
                  <Link key={slug} to={product ? `/shop/${product.slug}` : '/shop'} className="home-lookbook-piece">
                    <span>
                      <strong>{product?.name || title}</strong>
                      <span>{product?.verse.reference || reference}</span>
                    </span>
                    {ARROW}
                  </Link>
                ))}
              </figcaption>
            </figure>
            <figure className="home-lookbook-portrait">
              <div className="home-lookbook-photo">
                <img
                  src="/assets/models/IMG_2757.webp"
                  srcSet={modelSrcSet('/assets/models/IMG_2757.webp')}
                  sizes="(min-width: 768px) 35vw, 90vw"
                  alt="A model smiling in the white Excellent tee"
                  width={1024}
                  height={1536}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <figcaption>
                <Link to={portraitProduct ? `/shop/${portraitProduct.slug}` : '/shop'} className="home-lookbook-piece">
                  <span>
                    <strong>{portraitProduct?.name || LOOKBOOK_PORTRAIT.title}</strong>
                    <span>{portraitProduct?.verse.reference || LOOKBOOK_PORTRAIT.reference}</span>
                  </span>
                  {ARROW}
                </Link>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>
    ),
    promise: (
      <>
        {!showTestimonials && brandPromise}
        <section className="border-t border-black/15 bg-[#eae2d5]" aria-label="Store services">
          <div className="container-site grid gap-4 py-7 sm:grid-cols-3 sm:gap-7 sm:py-9">
            <Link to="/policies/shipping-returns" className="home-link">
              {settings.freeShippingThreshold > 0
                ? `Free delivery from ${formatPrice(settings.freeShippingThreshold)}`
                : 'Shipping & returns'} {ARROW}
            </Link>
            <Link to="/track" className="home-link">Track your order {ARROW}</Link>
            <Link to="/contact" className="home-link">Get in touch {ARROW}</Link>
          </div>
        </section>
      </>
    ),
    marquee: (
      <section className="home-scripture" aria-labelledby="scripture-title">
        <div className="container-site home-scripture-layout">
          <h2 id="scripture-title" className="home-label scroll-mt-32">{scriptureHeading.snippet}</h2>
          <div className="home-scripture-verses">
            {scriptureVerses.map(({ snippet, reference }) => (
              <figure key={reference}>
                <blockquote>“{snippet}”</blockquote>
                <figcaption>{reference}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    ),
    collections: collections.length > 0 ? (
      <section className="container-site home-section" aria-labelledby="collections-title">
        <h2 id="collections-title" className="home-title mb-7">Explore the collections</h2>
        <ul className="grid gap-7 sm:grid-cols-2 sm:gap-6 lg:gap-9">
          {collections.map(({ name, image, count }) => (
            <li key={name}>
              <Link to={`/shop?collection=${encodeURIComponent(name)}`} className="group block">
                <div className="aspect-[5/4] overflow-hidden bg-[#ded4c6]">
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-[center_26%] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.035]"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-bone/15 py-4">
                  <h3 className="text-2xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4">{name}</h3>
                  <span className="flex shrink-0 items-center gap-2 text-sm tabular-nums text-[#60564e]">
                    {count} {count === 1 ? 'piece' : 'pieces'} {ARROW}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null,
    testimonials: (
      <>
        {showPromise && brandPromise}
        <section className="home-community" aria-labelledby="community-title">
          <div className="container-site home-section">
            <h2 id="community-title" className="home-title">Worn by you</h2>
            <div className="home-community-quotes">
              {testimonials.map(({ author, quote, location }) => (
                <figure key={author}>
                  <blockquote>“{quote}”</blockquote>
                  <figcaption><span>{author}</span><span>{location}</span></figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      </>
    ),
    cta: (
      <section className="border-y border-black/15 bg-[#eae2d5]">
        <div className="container-site home-section flex flex-wrap items-end justify-between gap-5">
          <h2 className="home-title">Wear the Word with us.</h2>
          <Link to="/shop" className="home-cta">Shop the collection {ARROW}</Link>
        </div>
      </section>
    ),
  };

  return (
    <>
      {((intro.enabled && !hash) || new URLSearchParams(search).get('intro') === '1') && <CinematicIntro onPlayingChange={setOpening} />}
      <div className="home-campaign">
        <section className="home-hero" aria-labelledby="home-title" data-runway={looks.length > 0}>
          <div className="container-site home-hero-layout">
            <div className="home-hero-copy">
              {hero.eyebrow && <p className="home-label home-hero-label">{hero.eyebrow}</p>}
              <h1 id="home-title" className="home-headline">
                <span className="block">{hero.title}</span>
                {hero.accent && <span className="block">{hero.accent}</span>}
              </h1>
              {hero.subtitle && <p className="home-subtitle">{hero.subtitle}</p>}
              <Link to="/shop" className="home-hero-shop">Shop the collection {ARROW}</Link>
            </div>
          </div>
          {looks.length > 0 && <RunwayLooks looks={looks} opening={opening} />}
        </section>
        {previewScripture && homepageSections.marquee}
        {sections.filter(({ key, visible }) => visible && !(previewScripture && key === 'marquee')).map(({ key }) => (
          homepageSections[key] && <div key={key}>{homepageSections[key]}</div>
        ))}
      </div>
    </>
  );
}
