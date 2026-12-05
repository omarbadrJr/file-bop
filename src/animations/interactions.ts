import { animate, spring } from 'animejs';
import { isDesktopViewport, prefersReducedMotion } from './animation-config.ts';

export function initInteractions(): () => void {
  if (prefersReducedMotion() || !isDesktopViewport()) {
    return () => {};
  }

  const dropzoneSection = document.querySelector<HTMLElement>('[data-anim="hero-dropzone"]');
  if (!dropzoneSection) {
    return () => {};
  }

  const maxOffset = 10;

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') return;
    const cta = dropzoneSection.querySelector<HTMLElement>('[data-magnetic]');
    if (!cta) return;

    const rect = cta.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = event.clientX - centerX;
    const dy = event.clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist < 140) {
      const pull = (1 - dist / 140) * maxOffset;
      const angle = Math.atan2(dy, dx);
      animate(cta, {
        translateX: Math.cos(angle) * pull,
        translateY: Math.sin(angle) * pull,
        duration: 220,
        ease: 'outQuad',
      });
    } else {
      animate(cta, {
        translateX: 0,
        translateY: 0,
        duration: 320,
        ease: 'outQuad',
      });
    }
  };

  const onPointerLeave = (): void => {
    const cta = dropzoneSection.querySelector<HTMLElement>('[data-magnetic]');
    if (!cta) return;
    animate(cta, {
      translateX: 0,
      translateY: 0,
      ease: spring({ bounce: 0.25, duration: 420 }),
    });
  };

  dropzoneSection.addEventListener('pointermove', onPointerMove);
  dropzoneSection.addEventListener('pointerleave', onPointerLeave);

  return () => {
    dropzoneSection.removeEventListener('pointermove', onPointerMove);
    dropzoneSection.removeEventListener('pointerleave', onPointerLeave);
  };
}
