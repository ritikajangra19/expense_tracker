"use client";

import { useEffect, useRef } from "react";

/** Decorative shapes that drift at different speeds as you scroll or move the pointer. */
export function ParallaxShapes() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const layers = [...el.querySelectorAll<HTMLElement>("[data-speed]")];
    let scroll = 0;
    let px = 0;
    let py = 0;
    let frame = 0;

    const paint = () => {
      frame = 0;
      for (const layer of layers) {
        const speed = Number(layer.dataset.speed);
        layer.style.transform = `translate3d(${px * speed * 60}px, ${scroll * speed + py * speed * 60}px, 0)`;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onScroll = () => {
      scroll = window.scrollY;
      schedule();
    };
    const onPointer = (event: PointerEvent) => {
      px = event.clientX / innerWidth - 0.5;
      py = event.clientY / innerHeight - 0.5;
      schedule();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div data-speed="0.25" className="absolute -right-32 -top-40 will-change-transform">
        <div className="float h-[26rem] w-[26rem] rounded-full bg-accent opacity-90" />
      </div>
      <div data-speed="0.45" className="absolute right-[18%] top-[55%] will-change-transform">
        <div className="float h-20 w-20 rounded-full border-2 border-foreground opacity-60" style={{ animationDelay: "-3s" }} />
      </div>
      <div data-speed="0.7" className="absolute left-[8%] top-[35%] will-change-transform">
        <div className="float h-6 w-6 rounded-full bg-foreground opacity-80" style={{ animationDelay: "-6s" }} />
      </div>
      <div data-speed="0.15" className="absolute -left-24 top-[60%] will-change-transform">
        <div className="float h-64 w-64 rounded-full border border-border" style={{ animationDelay: "-2s" }} />
      </div>
    </div>
  );
}
