import { useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LogoSvg } from '@/components/Logo';

const SEEN_KEY = 'levush.intro.seen';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const openedOnHomepage = window.location.pathname === '/';
const initialLocationKey = window.history.state?.key ?? 'default';
let played = false;

function shouldShow(locationKey: string, preview: boolean) {
  if (window.matchMedia(REDUCED_MOTION).matches) return false;
  if (preview) return true;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  if (!openedOnHomepage || locationKey !== initialLocationKey || played) return false;
  try {
    return !sessionStorage.getItem(SEEN_KEY);
  } catch {
    return true;
  }
}

export default function CinematicIntro({ onPlayingChange }: { onPlayingChange: (playing: boolean) => void }) {
  const { key, search } = useLocation();
  const preview = new URLSearchParams(search).get('intro') === '1';
  const [visible, setVisible] = useState(() => shouldShow(key, preview));

  useLayoutEffect(() => {
    if (!visible) return;
    onPlayingChange(true);

    if (!preview) {
      played = true;
      try {
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch {
        // Keep the in-memory guard when storage is unavailable.
      }
    }

    const dismiss = () => setVisible(false);
    const events = ['keydown', 'pointerdown', 'touchstart', 'click', 'wheel', 'scroll'];
    const motion = window.matchMedia(REDUCED_MOTION);
    for (const event of events) {
      window.addEventListener(event, dismiss, { capture: true, passive: true });
    }
    motion.addEventListener('change', dismiss);
    const timeout = window.setTimeout(dismiss, 6900);

    return () => {
      for (const event of events) window.removeEventListener(event, dismiss, true);
      motion.removeEventListener('change', dismiss);
      window.clearTimeout(timeout);
      onPlayingChange(false);
    };
  }, [onPlayingChange, preview, visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="opening-splash pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-[#181618] text-[#faf7f2]"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
    >
      <div className="opening-portraits">
        <img className="opening-shot" src="/assets/models/IMG_2765-640.webp" alt="" />
        <img className="opening-shot" src="/assets/models/IMG_2757-640.webp" alt="" fetchPriority="low" />
        <img className="opening-shot" src="/assets/models/IMG_2772-640.webp" alt="" fetchPriority="low" />
        <img className="opening-shot" src="/assets/models/IMG_2756-640.webp" alt="" fetchPriority="low" />
      </div>
      <span className="opening-word">LEVUSH</span>
      <div className="opening-mark">
        <LogoSvg className="h-[min(32svh,48vw,14rem)] w-auto" />
      </div>
    </div>
  );
}
