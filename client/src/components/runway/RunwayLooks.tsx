import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Product } from '@/types';
import { formatPrice, productImage, toWebp } from '@/lib/format';
import { productSoldOut } from '@/lib/stock';
import { RunwayEngine } from './engine';
import DepthModel, { type PointerState } from './DepthModel';
import './runway.css';

/* ───────────── data ───────────── */

interface Piece {
  product: Product;
  color: string;
  colorLabel: string;
  thumb: string;
  pin?: { x: number; y: number };
}

export interface RunwayLook {
  key: string;
  name: string;
  reference: string;
  image: string;
  image640: string;
  depthImage: string;
  pieces: Piece[];
}

const MODEL_RE = /^\/assets\/(?:models|carosel)\/(IMG_\d+\.webp)$/;
/** Studio photos that have a background-free cutout + depth map in /assets/models/{cutouts,depth}. */
const CUTOUTS = new Set(['2756', '2757', '2761', '2762', '2763', '2764', '2765', '2767', '2770', '2772', '2776', '2782'].map((n) => `IMG_${n}.webp`));
const SPEED = 5000;

const FLAT_SHIRT: Record<string, string> = {
  'lion-of-judah': '/assets/lion-of-judah-black.webp',
  'gods-way': '/assets/gods-way-white.webp',
  excellent: '/assets/WHSIA-Excellent-Cream.webp',
  favoured: '/assets/Favoured.webp',
  'ggg-collection': '/assets/GGG-3.webp',
  'god-is-with-me': '/assets/God_is_with_me.webp',
  'i-am-confident': '/assets/I-am-Confident-red-1.webp',
  'light-of-the-world': '/assets/LOTW-brown-1.webp',
  'made-for-more': '/assets/Made_For_More.webp',
};

function flatThumb(p: Product, color: string): string {
  if (FLAT_SHIRT[p.id]) return FLAT_SHIRT[p.id];
  const nonModel = p.colorways.find((c) => !c.image.includes('/assets/models/') && !c.image.includes('/assets/carosel/'));
  if (nonModel) return toWebp(nonModel.image);
  return productImage(p, color);
}

/** All studio-shot looks: just the shirt each model is wearing. */
export function buildLooks(products: Product[]): RunwayLook[] {
  const worn = products.filter((p) => {
    const file = p.modelImage?.match(MODEL_RE)?.[1];
    return Boolean(file && CUTOUTS.has(file)) && !productSoldOut(p);
  });

  const piece = (p: Product, color: string, pin?: Piece['pin']): Piece => ({
    product: p,
    color,
    colorLabel: p.colorways.find((c) => c.name === color)?.label ?? '',
    thumb: flatThumb(p, color),
    pin,
  });

  return worn.map((p) => {
    const raw = p.modelImage as string;
    const file = raw.match(MODEL_RE)![1];
    const image = `/assets/models/cutouts/${file}`;
    const wornColor = p.colorways.find((c) => toWebp(c.image) === raw)?.name ?? p.defaultColor;
    return {
      key: p.id,
      name: p.name,
      reference: p.verse?.reference ?? '',
      image,
      image640: image.replace(/\.webp$/, '-640.webp'),
      depthImage: `/assets/models/depth/${file.replace(/\.webp$/, '-depth.webp')}`,
      pieces: [piece(p, wornColor, { x: 50, y: 60 })],
    };
  });
}

const pad = (i: number) => String(i + 1).padStart(2, '0');

const Close = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

/* ───────────── component ───────────── */

interface Props {
  looks: RunwayLook[];
  heroSlot?: ReactNode;
}

export default function RunwayLooks({ looks, heroSlot }: Props) {
  const navigate = useNavigate();
  const n = looks.length;
  const N = n * Math.ceil(8 / Math.max(1, n));

  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const engineRef = useRef<RunwayEngine | null>(null);
  const lbStageRef = useRef<HTMLDivElement>(null);
  const lbModelRef = useRef<HTMLDivElement>(null);
  const lbCloseRef = useRef<HTMLButtonElement>(null);
  const lbRootRef = useRef<HTMLDivElement>(null);

  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const [barKey, setBarKey] = useState(0);
  const [revealed, setRevealed] = useState(true);
  const [live, setLive] = useState('');
  const [lb, setLb] = useState<{ look: number; open: boolean } | null>(null);

  const visibleRef = useRef(true);
  const engagedRef = useRef(false);
  const pointerRef = useRef<PointerState>({ x: 0, y: 0, inside: false });
  const lbRef = useRef(lb);
  lbRef.current = lb;
  const firstIndex = useRef(true);

  const look = looks[index] ?? looks[0];

  /* engine */
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || n < 2) return;
    const engine = new RunwayEngine(root, stage, cursorRef.current, { n, reduced, onIndex: setIndex });
    engineRef.current = engine;
    setIndex(0);
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [n, reduced]);

  /* visibility */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    setRevealed(true);
    const vis = new IntersectionObserver(([e]) => { visibleRef.current = e.isIntersecting; }, { threshold: 0 });
    vis.observe(root);
    return () => vis.disconnect();
  }, []);

  /* look change side effects */
  useEffect(() => {
    if (firstIndex.current) { firstIndex.current = false; return; }
    setLive(`Look ${index + 1}: ${looks[index]?.name ?? ''}`);
    if (lbRef.current?.open) closeLook();
    const st = stageRef.current;
    if (st && !reduced) {
      st.classList.remove('is-sweep');
      void st.offsetWidth;
      st.classList.add('is-sweep');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  /* autoplay */
  useEffect(() => {
    if (!playing || n < 2) return;
    const t = window.setTimeout(() => {
      const e = engineRef.current;
      const ok = visibleRef.current && e && !e.dragging && !document.hidden && !lbRef.current && !engagedRef.current;
      if (ok) e.next();
      else setBarKey((k) => k + 1);
    }, SPEED);
    return () => clearTimeout(t);
  }, [playing, index, barKey, n]);

  const engage = useCallback(() => {
    engagedRef.current = true;
    setPlaying(false);
  }, []);

  /* ───────────── "View look" popup ───────────── */

  const atTransform = () => {
    const from = stageRef.current?.querySelector('.rw__model.is-front .rw__figure');
    const wrap = lbModelRef.current;
    if (!from || !wrap) return '';
    const a = from.getBoundingClientRect();
    const b = wrap.getBoundingClientRect();
    if (!b.height) return '';
    return `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
  };

  const openLook = () => {
    engage();
    setLb({ look: engineRef.current?.index ?? index, open: true });
  };

  function closeLook() {
    const wrap = lbModelRef.current;
    if (wrap && !reduced) {
      wrap.style.transform = '';
      const at = atTransform();
      if (at) wrap.style.transform = at;
    }
    const hadFocus = rootRef.current?.querySelector('.rw__lb')?.contains(document.activeElement);
    setLb((v) => (v ? { ...v, open: false } : v));
    window.setTimeout(() => setLb((v) => (v && !v.open ? null : v)), reduced ? 0 : 950);
    if (hadFocus) stageRef.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!lb?.open) return;
    const st = lbStageRef.current;
    const wrap = lbModelRef.current;
    if (!st || !wrap) return;
    const r = st.getBoundingClientRect();
    const h = Math.max(160, Math.min(r.height, r.width / (2 / 3)));
    wrap.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
    if (!reduced) {
      wrap.style.transition = 'none';
      wrap.style.transformOrigin = '0 100%';
      wrap.style.transform = '';
      const at = atTransform();
      if (at) {
        wrap.style.transform = at;
        void wrap.offsetWidth;
      }
      wrap.style.transition = '';
      wrap.style.transform = '';
    }
    lbCloseRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lb?.open, lb?.look]);

  // Keep the closed popup's controls out of the tab order.
  useEffect(() => {
    lbRootRef.current?.toggleAttribute('inert', !lb?.open);
  }, [lb?.open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lbRef.current?.open) closeLook();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (n < 2 || !look) return null;

  const lbLook = lb ? looks[lb.look] : null;
  const lbPiece = lbLook?.pieces[0];

  const sectionClass = [
    'rw',
    'rw--hero',
    revealed && 'is-revealed',
    playing && 'is-playing',
    lb?.open && 'rw--zoom',
    reduced && 'rw--reduced',
  ].filter(Boolean).join(' ');

  return (
    <section
      ref={rootRef}
      className={sectionClass}
      aria-label="Runway showcase"
      style={{ ['--rw-progress' as string]: ((index + 1) / n).toFixed(3), ['--rw-speed' as string]: `${SPEED}ms` }}
    >
      <div className="rw__sticky">
        <div className="rw__grid rw__grid--hero">
          {/* ───────── full-screen cinematic 3D runway stage ───────── */}
          <div
            className="rw__left"
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              const r = e.currentTarget.getBoundingClientRect();
              pointerRef.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
              pointerRef.current.y = ((e.clientY - r.top) / r.height) * 2 - 1;
              pointerRef.current.inside = true;
            }}
            onPointerLeave={() => {
              pointerRef.current.inside = false;
            }}
          >
            <span className="rw__sr" aria-live="polite" aria-atomic="true">{live}</span>

            {heroSlot && <div className="rw__hero-overlay">{heroSlot}</div>}

            <div
              ref={stageRef}
              className="rw__stage"
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label="Runway — use arrow keys or swipe to change look"
              onClickCapture={(e) => { if (engineRef.current?.suppressClick()) { e.stopPropagation(); e.preventDefault(); } }}
            >
              <div className="rw__backdrop" aria-hidden="true">
                <span className="rw__spotlight" />
                <span className="rw__floor" />
              </div>
              <div key={`wm-${index}`} className="rw__watermark" aria-hidden="true">
                <span>{look.name}</span>
              </div>
              <div className="rw__actors">
                {Array.from({ length: N }, (_, a) => {
                  const lk = looks[a % n];
                  const isActive = a % n === index && !lb?.open;
                  return (
                    <div key={a} className="rw__model" data-rw-model data-index={a} aria-hidden="true">
                      <span className="rw__shadow" />
                      <div className="rw__figure">
                        {isActive ? (
                          <DepthModel
                            src={lk.image640}
                            depthSrc={lk.depthImage}
                            alt={lk.name}
                            pointerRef={pointerRef}
                            strength={0.03}
                            reduced={reduced}
                          />
                        ) : (
                          <img
                            src={lk.image640}
                            srcSet={`${lk.image640} 640w, ${lk.image} 1024w`}
                            sizes="(min-width: 1800px) 420px, (min-width: 750px) 340px, 240px"
                            alt={lk.name}
                            width={1024}
                            height={1536}
                            draggable={false}
                            loading={a < n ? 'eager' : 'lazy'}
                            decoding="async"
                            onLoad={(e) => e.currentTarget.classList.add('is-decoded')}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src.includes('/cutouts/')) {
                                img.srcset = '';
                                img.src = lk.image.replace('/cutouts/', '/');
                              }
                            }}
                          />
                        )}
                        <button
                          type="button"
                          className="rw__hit"
                          data-rw-go={a}
                          tabIndex={-1}
                          aria-label={`Look ${(a % n) + 1}: ${lk.name}`}
                          onClick={() => { if (engineRef.current?.bringForward(a)) openLook(); }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <span className="rw__sweep" aria-hidden="true" />
              <span ref={cursorRef} className="rw__cursor" aria-hidden="true">
                <span className="rw__cursor-in">
                  <span className="rw__cursor-label rw__cursor-drag">Drag</span>
                  <span className="rw__cursor-label rw__cursor-view">View</span>
                </span>
              </span>
            </div>

            {/* ───────── View look popup ───────── */}
            <div ref={lbRootRef} className="rw__lb" role="region" aria-label="View look" aria-hidden={!lb?.open}>
              <div
                ref={lbStageRef}
                className="rw__lb-stage"
                onClick={(e) => { if (e.target === e.currentTarget) closeLook(); }}
              >
                {lbLook && (
                  <div ref={lbModelRef} className="rw__lb-model">
                    <div className="rw__figure">
                      <DepthModel
                        src={lbLook.image}
                        depthSrc={lbLook.depthImage}
                        alt={lbLook.name}
                        pointerRef={pointerRef}
                        strength={0.038}
                        reduced={reduced}
                      />
                      <div className="rw__pins">
                        {lbLook.pieces.map((pc, p) =>
                          pc.pin ? (
                            <button
                              key={p}
                              type="button"
                              className="rw__pin"
                              data-tip={`${pc.product.name} · ${formatPrice(pc.product.price)}`}
                              style={{ left: `${pc.pin.x}%`, top: `${pc.pin.y}%`, ['--pi' as string]: p + 1 }}
                              aria-label={`Shop ${pc.product.name}`}
                              onClick={() => navigate(`/shop/${pc.product.slug}`)}
                            >
                              <span className="rw__pin-dot">{p + 1}</span>
                            </button>
                          ) : null
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="rw__lb-top">
                <p className="rw__lb-cap">
                  <span className="rw__lb-kicker">{lbLook ? `Look ${pad(lb!.look)}` : ''}</span>
                  <span className="rw__lb-name">{lbLook?.name}</span>
                  {lbLook?.reference && <span className="rw__lb-ref">{lbLook.reference}</span>}
                </p>
                <button ref={lbCloseRef} type="button" className="rw__lb-close" aria-label="Close" onClick={closeLook}><Close /></button>
              </div>
              {lbPiece && (
                <Link to={`/shop/${lbPiece.product.slug}`} className="rw__lb-shop">
                  Shop {lbPiece.product.name} · {formatPrice(lbPiece.product.price)} →
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
