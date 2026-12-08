import { Link } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { useCatalog } from '@/context/CatalogContext';
import { usePageTitle } from '@/lib/usePageTitle';

const coverIds = ['gods-way', 'light-of-the-world'];

const studioLooks = [
  { id: 'ggg-collection', photo: 'IMG_2756' },
  { id: 'morphosis', photo: 'IMG_2772' },
  { id: 'lion-of-judah', photo: 'IMG_2765' },
  { id: 'light-of-the-world', photo: 'IMG_2763' },
];

export default function Studio() {
  usePageTitle('The Studio Lookbook');
  const { products } = useCatalog();
  const coverLooks = coverIds.flatMap((id) => products.filter((product) => product.id === id));
  const looks = studioLooks.flatMap((look) => {
    const product = products.find((item) => item.id === look.id);
    return product ? [{ product, photo: look.photo }] : [];
  });

  return (
    <div className="container-site py-10 md:py-16">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-bone/15 pb-6 md:mb-9">
        <h1 className="storefront-title text-5xl sm:text-6xl lg:text-7xl">The Studio Lookbook</h1>
        <Link to="/shop" className="inline-flex min-h-11 items-center gap-3 text-sm font-semibold underline decoration-gold underline-offset-4">
          Shop the collection <ArrowRight width={17} height={17} aria-hidden="true" />
        </Link>
      </header>

      <figure className="grid overflow-hidden bg-[#1d1917] text-[#fffaf2] md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="relative aspect-[4/5] bg-[#b5a08a] sm:aspect-[5/4] md:aspect-auto md:min-h-[clamp(28rem,47vw,42rem)]">
          <img
            src="/assets/carosel/IMG_2785.webp"
            alt="Two models in Levush’s I Want It God’s Way and Light of the World tees"
            width={1024}
            height={1536}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[center_60%] md:object-[center_23%]"
          />
        </div>
        <figcaption className="flex flex-col justify-end px-6 py-8 sm:p-10 lg:p-12">
          <p className="mb-6 border-l-4 border-gold pl-4 text-3xl font-bold leading-tight tracking-tight lg:text-5xl">Wear the Word.</p>
          {coverLooks.length > 0 && (
            <ul className="divide-y divide-white/20 border-y border-white/20">
              {coverLooks.map((product) => (
                <li key={product.id}>
                  <Link to={`/shop/${product.slug}`} className="group flex min-h-14 items-center justify-between gap-3 py-3">
                    <span>
                      <span className="block font-semibold group-hover:underline group-hover:underline-offset-4">{product.name}</span>
                      <span className="text-sm text-white/75">{product.verse.reference}</span>
                    </span>
                    <ArrowRight width={18} height={18} className="shrink-0 text-gold" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </figcaption>
      </figure>

      {looks.length > 0 && (
        <section className="mt-14 border-t border-bone/15 pt-6 md:mt-20" aria-labelledby="studio-looks">
          <h2 id="studio-looks" className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">In the studio</h2>
          <ul className="grid grid-cols-2 items-start gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {looks.map(({ product, photo }) => (
              <li key={product.id} className="lg:even:mt-12">
                <Link to={`/shop/${product.slug}`} className="group block">
                  <div className="aspect-[3/4] overflow-hidden bg-[#d2c5b6]">
                    <img
                      src={`/assets/models/${photo}-640.webp`}
                      alt=""
                      width={640}
                      height={960}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-[center_45%] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                  <div className="flex min-h-16 items-start justify-between gap-2 border-b border-bone/15 py-3">
                    <div>
                      <h3 className="text-base font-bold tracking-tight group-hover:underline group-hover:underline-offset-4 sm:text-lg">{product.name}</h3>
                      <p className="mt-1 text-sm text-bone/75">{product.verse.reference}</p>
                    </div>
                    <ArrowRight width={17} height={17} className="mt-1 shrink-0 text-[#ab291c]" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
