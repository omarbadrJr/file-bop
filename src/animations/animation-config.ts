import { cubicBezier } from 'animejs';

export const EASE_OUT_EXPO = cubicBezier(0.22, 1, 0.36, 1);

export const MOTION = {
  duration: {
    nav: 420,
    headline: 820,
    subcopy: 640,
    dropzone: 740,
    cta: 520,
    chips: 460,
    floatIn: 700,
    reveal: 560,
    filter: 340,
    stateSwap: 280,
  },
  stagger: {
    nav: 55,
    words: 52,
    chips: 60,
    tools: 45,
  },
} as const;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isDesktopViewport(): boolean {
  return window.matchMedia('(min-width: 1024px)').matches;
}
