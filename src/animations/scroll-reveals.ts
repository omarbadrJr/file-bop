import { animate, stagger, utils } from 'animejs';
import { EASE_OUT_EXPO, MOTION, prefersReducedMotion } from './animation-config.ts';

export function initScrollReveals(): () => void {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const directoryBar = document.querySelector<HTMLElement>('[data-anim="directory-bar"]');
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-category-section]'));
  const revealed = new WeakSet<Element>();

  if (directoryBar) {
    utils.set(directoryBar, { opacity: 0, translateY: 14 });
  }

  for (const section of sections) {
    const bar = section.querySelector<HTMLElement>('[data-anim="section-bar"]');
    const header = section.querySelector<HTMLElement>('[data-anim="section-header"]');
    const rows = Array.from(section.querySelectorAll<HTMLElement>('[data-anim="tool-row"]'));
    if (bar) utils.set(bar, { scaleX: 0, transformOrigin: 'left center' });
    if (header) utils.set(header, { opacity: 0, translateY: 16 });
    if (rows.length) utils.set(rows, { opacity: 0, translateY: 26, rotateX: 8 });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || revealed.has(entry.target)) continue;
        revealed.add(entry.target);
        observer.unobserve(entry.target);

        if (entry.target === directoryBar) {
          animate(directoryBar, {
            opacity: [0, 1],
            translateY: [14, 0],
            duration: MOTION.duration.reveal,
            ease: EASE_OUT_EXPO,
          });
          continue;
        }

        const bar = entry.target.querySelector<HTMLElement>('[data-anim="section-bar"]');
        const header = entry.target.querySelector<HTMLElement>('[data-anim="section-header"]');
        const rows = Array.from(
          entry.target.querySelectorAll<HTMLElement>('[data-anim="tool-row"]'),
        );

        if (bar) {
          animate(bar, {
            scaleX: [0, 1],
            duration: 480,
            ease: EASE_OUT_EXPO,
          });
        }

        if (header) {
          animate(header, {
            opacity: [0, 1],
            translateY: [14, 0],
            duration: MOTION.duration.reveal,
            ease: EASE_OUT_EXPO,
          });
        }

        if (rows.length) {
          animate(rows, {
            opacity: [0, 1],
            translateY: [26, 0],
            rotateX: [8, 0],
            duration: MOTION.duration.reveal,
            delay: stagger(40, { start: 80 }),
            ease: EASE_OUT_EXPO,
          });
        }
      }
    },
    {
      threshold: 0.08,
      rootMargin: '0px 0px -30px 0px',
    },
  );

  if (directoryBar) observer.observe(directoryBar);
  for (const section of sections) {
    observer.observe(section);
  }

  return () => {
    observer.disconnect();
  };
}

export function animateFilterTransition(visibleSections: HTMLElement[]): void {
  if (prefersReducedMotion()) return;

  const targets: HTMLElement[] = [];
  for (const section of visibleSections) {
    const header = section.querySelector<HTMLElement>('[data-anim="section-header"]');
    const rows = Array.from(section.querySelectorAll<HTMLElement>('[data-anim="tool-row"]'));
    if (header) targets.push(header);
    targets.push(...rows);
  }

  if (!targets.length) return;

  animate(targets, {
    opacity: [0, 1],
    translateY: [12, 0],
    duration: MOTION.duration.filter,
    delay: stagger(32),
    ease: EASE_OUT_EXPO,
  });
}

export function animateDropzoneTransition(panel: HTMLElement): void {
  if (prefersReducedMotion()) return;

  animate(panel, {
    opacity: [0, 1],
    translateY: [10, 0],
    scale: [0.985, 1],
    duration: MOTION.duration.stateSwap,
    ease: EASE_OUT_EXPO,
  });
}
