import { forwardRef, memo, useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { ArrowRight } from '@/components/icons';
import { formatPrice, toWebp } from '@/lib/format';
import { modelSrcSet } from '@/lib/img';
import { productSoldOut } from '@/lib/stock';
import type { Product } from '@/types';
import './runway.css';

const LOCAL_STUDIO = /^\/assets\/(?:models|carosel)\/(IMG_(\d+))\.webp$/;
const CUTOUTS = new Set(['2756', '2757', '2761', '2762', '2763', '2764', '2765', '2767', '2770', '2772', '2776', '2782']);
const OPENING_LOOKS: Record<string, number> = { 'ggg-collection': -3, morphosis: -2, 'lion-of-judah': -1 };
// Only use a separate garment image when it matches the worn artwork in this studio photo.
const MATCHING_GARMENTS: Record<string, string> = {
  'i-am-confident:IMG_2761': '/assets/I-am-Confident-red-2.webp',
  'excellent:IMG_2757': '/assets/Excellent-brown-shape.webp',
};

export function buildLooks(products: Product[]) {
  const looks = products.flatMap((product) => {
    const studioImage = [product.modelImage, ...product.colorways.map(({ image }) => image)]
      .map(toWebp)
      .find((image) => LOCAL_STUDIO.test(image));
    const match = studioImage?.match(LOCAL_STUDIO);
    if (!studioImage || !match) return [];
    const [, model, modelNumber] = match;
    const matchingImage = MATCHING_GARMENTS[`${product.slug}:${model}`];
    const hasGarmentPhoto = Boolean(matchingImage && product.colorways.some(({ image }) => toWebp(image) === matchingImage));
    return [{
      product,
      studioImage,
      cutout: CUTOUTS.has(modelNumber) ? `/assets/models/cutouts/${model}.webp` : undefined,
      garmentImage: hasGarmentPhoto ? matchingImage : studioImage,
      garmentCrop: !hasGarmentPhoto,
      soldOut: productSoldOut(product),
      priority: OPENING_LOOKS[product.slug] ?? 0,
    }];
  });
  return looks.sort((a, b) => a.priority - b.priority);
}

type RunwayLook = ReturnType<typeof buildLooks>[number];

const DESKTOP_RAIL = '(min-width: 768px)';
const RAIL_EASE = [0.22, 0.75, 0.25, 1] as const;

const GarmentCard = forwardRef<HTMLLIElement, { look: RunwayLook; current: boolean; reduced: boolean }>(
  function GarmentCard({ look, current, reduced }, ref) {
    const isPresent = useIsPresent();
    const { product, garmentImage, garmentCrop, soldOut } = look;

    return (
      <motion.li
        ref={ref}
        layout={reduced ? false : 'position'}
        initial={reduced ? false : { opacity: 0, y: current ? -7 : 9 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduced ? 0 : -7 }}
        transition={reduced ? { duration: 0 } : {
          layout: { duration: 0.45, ease: RAIL_EASE },
          opacity: { duration: 0.24, ease: 'easeOut' },
          y: { duration: 0.4, ease: RAIL_EASE },
        }}
        data-exiting={isPresent ? undefined : true}
        aria-hidden={isPresent ? undefined : true}
      >
        <Link to={`/shop/${product.slug}`} className="hero-runway-garment" data-current={isPresent ? current : undefined} tabIndex={isPresent ? undefined : -1}>
          <div className="hero-runway-garment-photo" data-crop={garmentCrop}>
            <img src={garmentImage} srcSet={garmentCrop ? modelSrcSet(garmentImage) : undefined} sizes="(min-width: 768px) 24vw, 120px" alt="" loading="eager" decoding="async" />
          </div>
          <div className="hero-runway-garment-detail">
            <span className="hero-runway-name">{product.name} <ArrowRight width={15} height={15} aria-hidden="true" /></span>
            <span>{product.verse.reference} · {formatPrice(product.price)}{soldOut && ' · Sold out'}</span>
          </div>
        </Link>
      </motion.li>
    );
  },
);

const GarmentRail = memo(function GarmentRail({ looks, current, reduced, setHovered }: {
  looks: RunwayLook[];
  current: number;
  reduced: boolean;
  setHovered: (hovered: boolean) => void;
}) {
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_RAIL).matches);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_RAIL);
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const garments = Array.from({ length: Math.min(looks.length, desktop ? 3 : 1) }, (_, offset) => looks[wrap(current + offset, looks.length)]);

  return (
    <ul
      className="hero-runway-garments"
      data-size={garments.length}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {garments.map((look, offset) => <GarmentCard key={look.product.id} look={look} current={offset === 0} reduced={reduced} />)}
      </AnimatePresence>
    </ul>
  );
});

const AUTOPLAY_DELAY = 7500;
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// Slot geometry is shared by drag, autoplay, and either direction of a manual move.
const RUNWAY_STOPS = [
  { depth: -3, desktop: -50, mobile: -54, height: -13, scale: 0.34, opacity: 0 },
  { depth: -2, desktop: -17, mobile: -36, height: -11, scale: 0.47, opacity: 0.43 },
  { depth: -1, desktop: -4, mobile: -14, height: -10, scale: 0.67, opacity: 0.68 },
  { depth: 0, desktop: 20, mobile: 17, height: 0, scale: 1, opacity: 1 },
  { depth: 1, desktop: 61, mobile: 65, height: 15, scale: 1.11, opacity: 0 },
];

function wrap(index: number, count: number) {
  return ((index % count) + count) % count;
}

function poseAt(depth: number, count: number): CSSProperties {
  const end = RUNWAY_STOPS.findIndex((stop) => stop.depth >= depth);
  const from = RUNWAY_STOPS[Math.max(0, end - 1)];
  const to = RUNWAY_STOPS[end];
  const fraction = from === to ? 0 : (depth - from.depth) / (to.depth - from.depth);
  const interpolate = (key: 'desktop' | 'mobile' | 'height' | 'scale' | 'opacity') =>
    from[key] + (to[key] - from[key]) * fraction;
  // In a shorter catalog a recycled figure can reach the wrap before the far-left slot.
  const wrapFade = Math.min(1, Math.max(0, (count / 2 - Math.abs(depth)) * 2));

  return {
    '--runway-wide-x': `${interpolate('desktop')}%`,
    '--runway-narrow-x': `${interpolate('mobile')}%`,
    '--runway-y': `${interpolate('height')}%`,
    '--runway-scale': interpolate('scale'),
    opacity: interpolate('opacity') * wrapFade,
    zIndex: 100 - Math.round(Math.abs(depth) * 20),
  } as CSSProperties;
}

export default function RunwayLooks({ looks, opening = false }: { looks: RunwayLook[]; opening?: boolean }) {
  const host = useRef<HTMLElement>(null);
  const [position, setPosition] = useState(0);
  const phase = useRef(0);
  const animation = useRef(0);
  const gesture = useRef<{ x: number; y: number; width: number; origin: number; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [railHovered, setRailHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia(MOTION_QUERY).matches);
  const count = looks.length;
  const current = count ? wrap(Math.round(position), count) : 0;
  const active = looks[current];
  const hasLooks = Boolean(active);

  useEffect(() => {
    const media = window.matchMedia(MOTION_QUERY);
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.3), { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasLooks]);

  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  const renderPosition = useCallback((value: number) => {
    phase.current = value;
    setPosition(value);
  }, []);

  useEffect(() => {
    if (!reduced) return;
    cancelAnimationFrame(animation.current);
    renderPosition(Math.round(phase.current));
  }, [reduced, renderPosition]);

  const settle = useCallback((target: number, fromDrag = false) => {
    cancelAnimationFrame(animation.current);
    if (count < 2) return;
    const from = phase.current;
    const distance = target - from;
    if (reduced || Math.abs(distance) < 0.001) {
      renderPosition(wrap(target, count));
      return;
    }

    const duration = 520 + Math.min(Math.abs(distance), 1.1) * 310;
    const started = performance.now();
    const tick = (time: number) => {
      const elapsed = Math.min((time - started) / duration, 1);
      const eased = fromDrag ? 1 - (1 - elapsed) ** 3 : (1 - Math.cos(Math.PI * elapsed)) / 2;
      if (elapsed < 1) {
        renderPosition(from + distance * eased);
        animation.current = requestAnimationFrame(tick);
      } else {
        renderPosition(wrap(target, count));
      }
    };
    animation.current = requestAnimationFrame(tick);
  }, [count, reduced, renderPosition]);

  const move = useCallback((direction: number) => {
    settle(Math.round(phase.current) + direction);
  }, [settle]);

  const autoplay = count > 1 && visible && !opening && !paused && !reduced && !hasFocus && !railHovered && !dragging;
  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => move(1), AUTOPLAY_DELAY);
    return () => window.clearTimeout(timer);
  }, [autoplay, current, move]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || count < 2) return;
    gesture.current = { x: event.clientX, y: event.clientY, width: event.currentTarget.clientWidth, origin: phase.current, dragging: false };
    suppressClick.current = false;
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const press = gesture.current;
    if (!press || !event.isPrimary) return;
    const x = event.clientX - press.x;
    const y = event.clientY - press.y;
    if (!press.dragging && Math.abs(x) >= 8 && Math.abs(x) > Math.abs(y) * 1.2) {
      cancelAnimationFrame(animation.current);
      press.origin = phase.current;
      press.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    if (press.dragging && !reduced) {
      const steps = Math.max(-1.16, Math.min(1.16, x / Math.max(115, press.width * 0.45)));
      renderPosition(press.origin + steps);
    }
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (!event.isPrimary || !gesture.current) return;
    const press = gesture.current;
    gesture.current = null;
    if (!press.dragging) return;

    setDragging(false);
    suppressClick.current = !cancelled;
    const x = event.clientX - press.x;
    const step = !cancelled && Math.abs(x) >= 36 ? (x > 0 ? 1 : -1) : 0;
    settle(Math.round(press.origin) + step, true);
  }

  if (!active) return null;

  const visibleLooks = looks.flatMap((look, index) => {
    const depth = count === 1 ? 0 : wrap(position - index + count / 2, count) - count / 2;
    return depth >= -3 && depth <= 1 ? [{ look, depth, active: index === current }] : [];
  });

  return (
    <section
      ref={host}
      className="hero-runway"
      aria-label="Collection runway"
      aria-roledescription="carousel"
      onFocusCapture={(event) => setHasFocus(!event.target.classList.contains('hero-runway-playback'))}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
      }}
    >
      <div
        id="hero-runway-stage"
        className="hero-runway-stage"
        tabIndex={count > 1 ? 0 : undefined}
        role="group"
        aria-label="Looks. Use the left and right arrow keys, or press Enter to advance."
        data-interactive={count > 1}
        data-dragging={dragging || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishDrag(event)}
        onKeyDown={onKeyDown}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          move(1);
        }}
        onPointerCancel={(event) => finishDrag(event, true)}
        onPointerLeave={() => {
          if (!gesture.current?.dragging) gesture.current = null;
        }}
        onClickCapture={(event) => {
          if (event.detail > 0 && suppressClick.current) {
            suppressClick.current = false;
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {visibleLooks.map(({ look: { product, cutout, studioImage }, depth, active: front }) => {
          const slot = front ? 'front' : depth < -1.5 ? 'back' : depth < 0 ? 'middle' : 'approach';
          const source = cutout ? cutout.replace(/\.webp$/, '-640.webp') : studioImage;
          const imageContent = (
            <img
              src={source}
              srcSet={cutout ? `${source} 640w, ${cutout} 1024w` : modelSrcSet(studioImage)}
              sizes="(min-width: 1024px) 520px, 88vw"
              alt={front ? product.name : ''}
              width={1024}
              height={1536}
              fetchPriority={front ? 'high' : 'auto'}
              loading={front ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
          );
          return (
            <div key={product.id} className="hero-runway-look" data-position={slot} data-cutout={Boolean(cutout)} style={poseAt(depth, count)} aria-hidden={!front || undefined}>
              <div className="hero-runway-portrait">{imageContent}</div>
            </div>
          );
        })}
      </div>
      <aside className="hero-runway-rail" aria-label="Shop the runway">
        <div className="hero-runway-rail-heading">
          <p className="hero-runway-rail-label">Shop the runway</p>
          {count > 1 && !reduced && (
            <button type="button" className="hero-runway-playback" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Play runway' : 'Pause runway'}>
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
        </div>
        {count > 1 && <p className="hero-runway-gesture">Drag left or right to browse</p>}
        <p className="sr-only" aria-live={autoplay ? 'off' : 'polite'}>Now showing {active.product.name}</p>
        <GarmentRail looks={looks} current={current} reduced={reduced} setHovered={setRailHovered} />
      </aside>
    </section>
  );
}
