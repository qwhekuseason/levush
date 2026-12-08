import { useEffect, useRef, useState } from 'react';

export interface PointerState {
  /** normalized -1..1 across the container */
  x: number;
  y: number;
  /** true while mouse is hovering the container */
  inside: boolean;
}

interface Props {
  src: string;
  depthSrc: string;
  alt: string;
  pointerRef: React.MutableRefObject<PointerState>;
  /** parallax depth strength (0.025–0.04 works best for portraits) */
  strength?: number;
  reduced?: boolean;
  className?: string;
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// 8-step Parallax Occlusion Mapping + subtle normal-derived studio sheen.
const FRAG = `
precision mediump float;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uOffset;
varying vec2 vUv;

void main() {
  // Parallax occlusion march: foreground features (higher depth) occlude deeper layers
  const int STEPS = 8;
  vec2 delta = uOffset / float(STEPS);
  // Start slightly shifted toward foreground so mid-depth (0.55) stays anchored
  vec2 uv = vUv + uOffset * 0.45;
  float layer = 1.0;
  float layerStep = 1.0 / float(STEPS);
  float sampled = texture2D(uDepth, clamp(uv, 0.001, 0.999)).r;

  for (int i = 0; i < STEPS; i++) {
    if (sampled >= layer) break;
    uv -= delta;
    layer -= layerStep;
    sampled = texture2D(uDepth, clamp(uv, 0.001, 0.999)).r;
  }

  // One linear refinement step between the last two layers for silky edges
  vec2 prevUv = uv + delta;
  float prevDepth = texture2D(uDepth, clamp(prevUv, 0.001, 0.999)).r;
  float after = sampled - layer;
  float before = prevDepth - (layer + layerStep);
  float w = clamp(after / max(after - before, 0.0001), 0.0, 1.0);
  vec2 finalUv = mix(uv, prevUv, w);

  if (finalUv.x < 0.0 || finalUv.x > 1.0 || finalUv.y < 0.0 || finalUv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec4 col = texture2D(uColor, finalUv);
  if (col.a < 0.01) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Subtle studio rim-light from depth gradient so the garment catches light as it turns
  vec2 e = vec2(0.004, 0.004);
  float dL = texture2D(uDepth, clamp(finalUv - vec2(e.x, 0.0), 0.001, 0.999)).r;
  float dR = texture2D(uDepth, clamp(finalUv + vec2(e.x, 0.0), 0.001, 0.999)).r;
  float dU = texture2D(uDepth, clamp(finalUv - vec2(0.0, e.y), 0.001, 0.999)).r;
  float dD = texture2D(uDepth, clamp(finalUv + vec2(0.0, e.y), 0.001, 0.999)).r;
  vec3 normal = normalize(vec3((dL - dR) * 2.2, (dU - dD) * 2.2, 0.45));
  vec3 lightDir = normalize(vec3(uOffset.x * 14.0, -uOffset.y * 14.0 + 0.35, 1.0));
  float sheen = clamp(dot(normal, lightDir) - 0.86, 0.0, 1.0) * 0.22;

  vec3 rgb = min(col.rgb + vec3(sheen), vec3(1.0));
  gl_FragColor = vec4(rgb * col.a, col.a);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function uploadTex(gl: WebGLRenderingContext, unit: number, img: HTMLImageElement, existing: WebGLTexture | null) {
  const tex = existing ?? gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return tex;
}

export default function DepthModel({ src, depthSrc, alt, pointerRef, strength = 0.028, reduced = false, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  const glStateRef = useRef<{
    gl: WebGLRenderingContext;
    uOffset: WebGLUniformLocation | null;
    colorTex: WebGLTexture | null;
    depthTex: WebGLTexture | null;
  } | null>(null);

  // Initialize WebGL once per mounted canvas
  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.uniform1i(gl.getUniformLocation(prog, 'uColor'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uDepth'), 1);
    const uOffset = gl.getUniformLocation(prog, 'uOffset');

    glStateRef.current = { gl, uOffset, colorTex: null, depthTex: null };

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    // Only draw while the canvas is on screen and the tab is visible (saves battery).
    let raf = 0;
    let onScreen = true;
    const start = () => {
      if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);

    let cx = 0;
    let cy = 0;
    const draw = (t: number) => {
      const st = glStateRef.current;
      if (st && st.colorTex && st.depthTex) {
        const ptr = pointerRef.current;
        // Gentle idle studio sway when pointer isn't hovering
        const swayX = Math.sin(t * 0.0011) * 0.34;
        const swayY = Math.cos(t * 0.00085) * 0.18;
        const tx = ptr.inside ? ptr.x : swayX;
        const ty = ptr.inside ? ptr.y : swayY;
        cx += (tx - cx) * 0.09;
        cy += (ty - cy) * 0.09;

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(st.uOffset, cx * strength, -cy * strength * 0.72);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      raf = requestAnimationFrame(draw);
    };
    start();

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      const st = glStateRef.current;
      if (st) {
        if (st.colorTex) gl.deleteTexture(st.colorTex);
        if (st.depthTex) gl.deleteTexture(st.depthTex);
      }
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      glStateRef.current = null;
      // A new context is made each time the front look changes; release this one now
      // instead of waiting for GC (browsers cap live WebGL contexts at ~16).
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [pointerRef, strength, reduced]);

  // Upload new textures whenever src / depthSrc changes
  useEffect(() => {
    if (reduced) return;
    let dead = false;
    setReady(false);
    Promise.all([loadImage(src), loadImage(depthSrc)])
      .then(([colImg, depImg]) => {
        if (dead) return;
        const st = glStateRef.current;
        if (!st) return;
        st.colorTex = uploadTex(st.gl, 0, colImg, st.colorTex);
        st.depthTex = uploadTex(st.gl, 1, depImg, st.depthTex);
        setReady(true);
      })
      .catch(() => {
        if (!dead) setReady(false);
      });
    return () => { dead = true; };
  }, [src, depthSrc, reduced]);

  return (
    <span className={`rw__depth-wrap ${ready ? 'is-webgl' : ''} ${className}`}>
      <img src={src} alt={alt} width={1024} height={1536} className="rw__depth-fallback is-decoded" draggable={false} />
      {!reduced && <canvas ref={canvasRef} className="rw__depth-canvas" aria-hidden="true" />}
    </span>
  );
}
