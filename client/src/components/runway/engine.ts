// Runway carousel engine: springs, 3D ring / diagonal line layout, drag, wheel, keyboard
// and the custom cursor. It writes styles straight onto the DOM every animation frame,
// so React never re-renders while the ring is turning.

type Mode = 'ring' | 'classic';

interface Body {
  el: HTMLElement;
  hit: HTMLElement | null;
  /** classic mode: place in line (spring position) */
  x: number;
  /** classic mode: follow target that lags behind the goal */
  g: number;
  v: number;
  goal: number;
  from: number;
  trip: boolean;
  blur: number;
}

export interface EngineOptions {
  n: number;
  reduced: boolean;
  /** called whenever the active look changes */
  onIndex: (i: number) => void;
  onDrag?: (dragging: boolean) => void;
}

const K = 52; // cinematic weighted spring stiffness
const C = 2 * Math.sqrt(K); // critical damping, silky glide with no overshoot
const AR = 2 / 3; // Levush studio photos are 1024×1536
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mod = (v: number, m: number) => ((v % m) + m) % m;

export class RunwayEngine {
  readonly n: number;
  readonly N: number;
  private root: HTMLElement;
  private stage: HTMLElement;
  private cursor: HTMLElement | null;
  private bodies: Body[] = [];
  private opts: EngineOptions;

  mode: Mode = 'ring';
  private W = 0;
  private H = 0;
  private fs = 1;
  private unit = 120;
  private cardW = 0;

  target = 0;
  private cur = 0;
  private vel = 0;
  index = 0;

  private raf = 0;
  private last = 0;
  private visible = true;
  dragging = false;
  private latchedVh = 0;
  private latchedW = 0;
  private suppressUntil = 0;

  // pointer
  private p: { id: number; x0: number; y0: number; t: number; samples: { x: number; time: number }[]; drag: boolean; touch: boolean } | null = null;
  // wheel
  private wheelAcc = 0;
  private wheelLock = 0;
  // cursor
  private cx = 0;
  private cy = 0;
  private ctx = 0;
  private cty = 0;
  private craf = 0;
  private cOn = false;

  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private resizeTimer = 0;
  private cleanups: Array<() => void> = [];

  constructor(root: HTMLElement, stage: HTMLElement, cursor: HTMLElement | null, opts: EngineOptions) {
    this.root = root;
    this.stage = stage;
    this.cursor = cursor;
    this.opts = opts;
    this.n = opts.n;
    this.N = opts.n * Math.ceil(8 / opts.n);

    const els = Array.from(stage.querySelectorAll<HTMLElement>('[data-rw-model]'));
    const start = opts.reduced ? 0 : 1.15;
    this.bodies = els.map((el, a) => {
      const goal = mod(a, this.N);
      return { el, hit: el.querySelector<HTMLElement>('[data-rw-go]'), x: goal + start, g: goal + start, v: 0, goal, from: goal, trip: false, blur: -1 };
    });
    this.cur = -start; // the ring turns 1.15 steps into place on first view

    this.measure();
    this.bind();
    this.updateA11y();
    this.kick();
  }

  /* ───────────── measuring ───────────── */

  measure() {
    const mobile = window.innerWidth < 750;
    const prevMode = this.mode;
    this.mode = mobile ? 'classic' : 'ring';

    // Fit the frame under the fixed site header (desktop) or 109% of the phone screen.
    let frameH: number;
    if (mobile) {
      const w = window.innerWidth;
      const vh = window.innerHeight;
      if (!this.latchedVh || w !== this.latchedW || Math.abs(vh - this.latchedVh) >= 160) {
        this.latchedVh = vh;
        this.latchedW = w;
      }
      frameH = Math.round(this.latchedVh * 1.09);
    } else {
      const header = document.querySelector<HTMLElement>('.site-header');
      const hh = header && !header.contains(this.root) ? header.offsetHeight : 0;
      frameH = Math.max(560, window.innerHeight - hh);
    }
    this.root.style.setProperty('--rw-frame-h', `${frameH}px`);

    const r = this.stage.getBoundingClientRect();
    this.W = r.width;
    this.H = r.height;
    this.fs = this.mode === 'ring' ? 1.12 : 1;
    this.root.style.setProperty('--rw-fs', String(this.fs));

    let modelH: number;
    if (this.mode === 'ring') {
      modelH = Math.min(Math.round((this.H - 12) / this.fs), Math.round((this.W * 0.42) / AR));
      this.unit = Math.max(120, this.W * 0.3);
    } else {
      modelH = Math.min(Math.round(this.H - 16), Math.round((this.W * 0.62) / AR));
      this.unit = Math.max(90, this.W * 0.32 * 1.6);
    }
    modelH = Math.max(160, modelH);
    this.cardW = modelH * AR;
    this.stage.style.setProperty('--rw-model-h', `${modelH}px`);

    if (prevMode !== this.mode) this.updateA11y();
    this.renderAll();
    this.kick();
  }

  /* ───────────── navigation ───────────── */

  moveTo(T: number) {
    this.target = T;
    this.setIndex(mod(Math.round(T), this.n));
    this.kick();
  }
  next = () => this.moveTo(Math.round(this.target) + 1);
  prev = () => this.moveTo(Math.round(this.target) - 1);
  go = (i: number) => {
    let d = mod(i - this.index, this.n);
    if (d > this.n / 2) d -= this.n;
    this.moveTo(Math.round(this.target) + d);
  };

  /** Signed place of body `a` relative to the front, e.g. -2..2 */
  rank(a: number) {
    let k = mod(a - Math.round(this.target), this.N);
    if (k > this.N / 2) k -= this.N;
    return k;
  }

  /** A queue body was clicked: bring it forward. Returns true if it is already the front. */
  bringForward(a: number) {
    const k = this.rank(a);
    if (k === 0) return true;
    this.moveTo(Math.round(this.target) + k);
    return false;
  }

  suppressClick() {
    return performance.now() < this.suppressUntil;
  }

  private setIndex(i: number) {
    if (i === this.index) return;
    this.index = i;
    this.updateA11y();
    this.opts.onIndex(i);
  }

  private updateA11y() {
    const lim = this.mode === 'ring' ? 2 : 3;
    this.bodies.forEach((b, a) => {
      const k = this.rank(a);
      const on = Math.abs(k) <= lim;
      if (b.hit) b.hit.tabIndex = on ? 0 : -1;
      if (on) b.el.removeAttribute('aria-hidden');
      else b.el.setAttribute('aria-hidden', 'true');
      b.el.classList.toggle('is-front', k === 0);
    });
  }

  /* ───────────── loop ───────────── */

  kick() {
    if (this.raf || !this.visible || document.hidden) return;
    this.root.classList.remove('rw--still');
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (t: number) => {
    const dt = this.last ? Math.min(0.034, (t - this.last) / 1000) : 1 / 60;
    this.last = t;
    const moving = this.mode === 'ring' ? this.stepRing(dt) : this.stepClassic(dt);
    this.renderAll();
    if (moving || this.dragging) {
      this.raf = requestAnimationFrame(this.frame);
    } else {
      this.raf = 0;
      this.last = 0;
      this.root.classList.add('rw--still');
    }
  };

  private stepRing(dt: number) {
    if (this.opts.reduced) {
      this.cur = this.target;
      this.vel = 0;
      return false;
    }
    const h = dt / 3;
    for (let s = 0; s < 3; s++) {
      const acc = -K * (this.cur - this.target) - C * this.vel;
      this.vel += acc * h;
      this.cur += this.vel * h;
    }
    if (Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) {
      this.cur = this.target;
      this.vel = 0;
      // keep the classic bodies in step for a later breakpoint switch
      this.bodies.forEach((b, a) => {
        b.goal = b.x = b.g = mod(a - this.target, this.N);
        b.v = 0;
        b.trip = false;
      });
      return false;
    }
    return true;
  }

  private stepClassic(dt: number) {
    const N = this.N;
    let moving = false;
    this.cur = this.target;
    for (let a = 0; a < this.bodies.length; a++) {
      const b = this.bodies[a];
      const goal = mod(a - this.target, N);
      if (Math.abs(goal - b.goal) > N / 2) {
        b.trip = true;
        b.from = b.x;
      }
      b.goal = goal;
      if (this.opts.reduced) {
        b.x = b.g = goal;
        b.v = 0;
        b.trip = false;
        continue;
      }
      const tau = this.dragging ? 0.016 : b.trip ? 0.1 : 0.03 + 0.04 * Math.min(goal, 4);
      b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
      const h = dt / 3;
      for (let s = 0; s < 3; s++) {
        const acc = -K * (b.x - b.g) - C * b.v;
        b.v += acc * h;
        b.x += b.v * h;
      }
      if (b.trip && Math.abs(b.x - goal) < 0.02) b.trip = false;
      if (Math.abs(b.x - goal) < 0.0006 && Math.abs(b.v) < 0.0006 && Math.abs(b.g - goal) < 0.0006) {
        b.x = b.g = goal;
        b.v = 0;
        b.trip = false;
      } else moving = true;
    }
    return moving;
  }

  /* ───────────── rendering ───────────── */

  renderAll() {
    if (!this.W) return;
    if (this.mode === 'ring') this.renderRing();
    else this.renderClassic();
  }

  private put(b: Body, x: number, bottom: number, scale: number, opacity: number, blur: number, z: number, rotY = 0) {
    const half = (this.cardW * scale) / 2;
    if (x + half < -4 || x - half > this.W + 4) opacity = 0;
    const s = b.el.style;
    const rot = Math.abs(rotY) > 0.05 ? ` rotateY(${rotY.toFixed(2)}deg)` : '';
    s.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})${rot}`;
    s.opacity = opacity.toFixed(3);
    s.zIndex = String(z);
    s.visibility = opacity < 0.01 ? 'hidden' : 'visible';
    s.pointerEvents = opacity < 0.5 ? 'none' : '';
    const bl = Math.round(blur * 10) / 10;
    if (bl !== b.blur) {
      b.blur = bl;
      s.filter = bl <= 0.05 ? '' : `blur(${bl}px)`;
    }
  }

  private renderRing() {
    const { W, H, N, fs } = this;
    const step = (Math.PI * 2) / N;
    const cx = W >= 960 ? 0.58 * W : 0.5 * W;
    const R = 0.56 * W;
    const P = 1.65 * W;
    const floor = H - 8;
    const horizon = 0.34 * H;
    this.bodies.forEach((b, a) => {
      let phi = mod((a - this.cur) * step, Math.PI * 2);
      if (phi > Math.PI) phi -= Math.PI * 2;
      const z = R * (1 - Math.cos(phi));
      const persp = P / (P + z);
      const sl = Math.abs(phi) / step;
      const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
      const x = cx + R * Math.sin(phi) * persp;
      const feet = horizon + (floor - horizon) * persp;
      const blur = sl <= 1 ? 2.4 * sl : Math.min(2.4 + (sl - 1) * 2.4, 8);
      const op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1) * (sl <= 0.15 ? 1 : Math.max(0.45, 1 - sl * 0.14));
      const rotY = -Math.sin(phi) * 18;
      this.put(b, x, H - feet, scale, op, blur, Math.round(scale * 1000), rotY);
    });
  }

  private renderClassic() {
    const { W } = this;
    const ax = 0.3, ay = 22, sx = 0.32, sy = 22, sr = 0.76, ex = 0.55, d = 4;
    this.bodies.forEach((b) => {
      let k = b.x;
      let e = -1;
      if (b.trip) {
        const span = Math.abs(b.goal - b.from) || 1;
        const u = clamp(Math.abs(b.x - b.from) / span, 0, 1);
        if (b.goal > b.from) {
          if (u < 0.5) e = 2 * u * 1.4;
          else k = b.goal + 2 * (1 - u);
        } else if (u < 0.5) k = b.from + 2 * u;
        else e = 2 * (1 - u) * 1.4;
      } else if (k < 0) e = Math.min(-k, 1.4);

      if (e >= 0) {
        // walking out past the camera, growing
        this.put(b, W * (ax - ex * e), ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
        return;
      }
      const op = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
      this.put(b, W * (ax + sx * k), ay + sy * k, Math.pow(sr, k), op, Math.min(0.9 * k, 3.2), 1000 - Math.round(10 * k));
    });
  }

  /* ───────────── input ───────────── */

  private on<K extends keyof WindowEventMap>(t: Window, type: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions): void;
  private on<K extends keyof HTMLElementEventMap>(t: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions): void;
  private on<K extends keyof DocumentEventMap>(t: Document, type: K, fn: (e: DocumentEventMap[K]) => void, o?: AddEventListenerOptions): void;
  private on(t: EventTarget, type: string, fn: (e: Event) => void, o?: AddEventListenerOptions) {
    t.addEventListener(type, fn, o);
    this.cleanups.push(() => t.removeEventListener(type, fn, o));
  }

  private bind() {
    const st = this.stage;
    this.on(st, 'pointerdown', this.onDown);
    this.on(st, 'pointermove', this.onMove);
    this.on(st, 'pointerup', this.onUp);
    this.on(st, 'pointercancel', this.onUp);
    this.on(st, 'wheel', this.onWheel, { passive: false });
    this.on(st, 'keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
    });
    this.on(window, 'resize', () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.measure(), 120);
    });
    this.on(document, 'visibilitychange', () => { if (!document.hidden) this.kick(); });

    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(st);
    this.io = new IntersectionObserver(([en]) => {
      this.visible = en.isIntersecting;
      if (this.visible) this.kick();
    }, { threshold: 0 });
    this.io.observe(this.root);

    // Custom "Drag / View" cursor: only for a real mouse.
    if (this.cursor && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      this.root.classList.add('rw--cursor');
      this.on(st, 'pointerleave', () => {
        this.cOn = false;
        this.cursor?.classList.remove('is-on', 'is-link', 'is-view');
      });
    } else {
      this.cursor?.remove();
      this.cursor = null;
    }
  }

  private setDragging(on: boolean) {
    if (this.dragging === on) return;
    this.dragging = on;
    this.root.classList.toggle('is-dragging', on);
    this.opts.onDrag?.(on);
  }

  private onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t: this.target, samples: [{ x: e.clientX, time: e.timeStamp }], drag: false, touch: e.pointerType !== 'mouse' };
  };

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.moveCursor(e);
    const p = this.p;
    if (!p || e.pointerId !== p.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { this.onUp(e); return; }
    const dx = e.clientX - p.x0;
    const dy = e.clientY - p.y0;
    p.samples.push({ x: e.clientX, time: e.timeStamp });
    if (p.samples.length > 6) p.samples.shift();
    if (!p.drag) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        p.drag = true;
        this.setDragging(true);
        try { this.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      } else if (Math.abs(dy) > 10) {
        this.p = null; // vertical page scroll wins
        return;
      } else return;
    }
    this.target = p.t - dx / this.unit;
    this.setIndex(mod(Math.round(this.target), this.n));
    this.kick();
  };

  private onUp = (e: PointerEvent) => {
    const p = this.p;
    if (!p || e.pointerId !== p.id) return;
    this.p = null;
    if (!p.drag) return;
    const dx = e.clientX - p.x0;
    const s = p.samples;
    const first = s[0];
    const lastS = s[s.length - 1];
    const vx = lastS.time > first.time ? (lastS.x - first.x) / (lastS.time - first.time) : 0;
    const sign = -1;
    const from = Math.round(p.t);
    this.setDragging(false);
    this.suppressUntil = performance.now() + 60;
    if (this.mode === 'classic') {
      // phones: one swipe moves one look
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) this.moveTo(from + sign * (dx > 0 ? 1 : -1));
      else this.moveTo(from);
      return;
    }
    let i = Math.round(this.target + (sign * vx * 160) / this.unit);
    if (i === from && Math.abs(vx) > 0.3) i = from + sign * Math.sign(vx);
    this.moveTo(clamp(i, from - 2, from + 2));
  };

  private onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (performance.now() < this.wheelLock) return;
    this.wheelAcc += e.deltaX;
    if (Math.abs(this.wheelAcc) > 45) {
      if (this.wheelAcc > 0) this.next();
      else this.prev();
      this.wheelAcc = 0;
      this.wheelLock = performance.now() + 520;
    }
  };

  private moveCursor(e: PointerEvent) {
    const c = this.cursor;
    if (!c) return;
    const r = this.stage.getBoundingClientRect();
    this.ctx = e.clientX - r.left;
    this.cty = e.clientY - r.top;
    const t = e.target as HTMLElement;
    const hit = t.closest?.('[data-rw-go]') as HTMLElement | null;
    const front = Boolean(hit?.closest('.is-front'));
    c.classList.toggle('is-view', front && !this.dragging);
    c.classList.toggle('is-link', Boolean(hit) && !front && !this.dragging);
    if (!this.cOn) {
      this.cOn = true;
      this.cx = this.ctx;
      this.cy = this.cty;
      c.classList.add('is-on');
    }
    if (!this.craf) this.craf = requestAnimationFrame(this.cursorFrame);
  }

  private cursorFrame = () => {
    const f = this.opts.reduced ? 1 : 0.18;
    this.cx += (this.ctx - this.cx) * f;
    this.cy += (this.cty - this.cy) * f;
    if (this.cursor) this.cursor.style.transform = `translate3d(${this.cx.toFixed(1)}px, ${this.cy.toFixed(1)}px, 0)`;
    if (Math.hypot(this.ctx - this.cx, this.cty - this.cy) > 0.2) this.craf = requestAnimationFrame(this.cursorFrame);
    else this.craf = 0;
  };

  destroy() {
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.craf);
    clearTimeout(this.resizeTimer);
    this.ro?.disconnect();
    this.io?.disconnect();
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
  }
}
