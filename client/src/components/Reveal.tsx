import { useEffect, useRef, useState, type ReactNode } from 'react';
import { classNames } from '@/lib/format';

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/** Fades + lifts children into view on scroll. */
export default function Reveal({ children, className, delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={classNames(
        'motion-safe:transition-[transform,opacity] motion-safe:duration-300 ease-out',
        !shown && 'motion-safe:translate-y-2 motion-safe:opacity-0',
        className
      )}
    >
      {children}
    </div>
  );
}
