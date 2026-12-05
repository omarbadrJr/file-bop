import { animate, createTimeline, svg, utils, type JSAnimation, type Timeline } from 'animejs';
import { isDesktopViewport, prefersReducedMotion } from './animation-config.ts';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function initWorkflowStory(): () => void {
  const section = document.querySelector<HTMLElement>('[data-anim="workflow-section"]');
  const pathEl = document.querySelector<SVGPathElement>('#workflow-path');
  const packetEl = document.querySelector<SVGGElement>('[data-anim="workflow-packet"]');
  const ringEl = document.querySelector<SVGGElement>('[data-anim="workflow-ring"]');
  const checkEl = document.querySelector<SVGPathElement>('[data-anim="workflow-check"]');
  const marqueeEl = document.querySelector<HTMLElement>('[data-anim="workflow-marquee"]');
  const ribbonTrack = document.querySelector<HTMLElement>('[data-anim="kinetic-ribbon-track"]');
  const ribbonSection = document.querySelector<HTMLElement>('[data-anim="kinetic-ribbon"]');
  const steps = Array.from(document.querySelectorAll<HTMLElement>('[data-story-step]'));
  const nodes = Array.from(document.querySelectorAll<SVGGElement>('[data-story-node]'));

  if (!section || !pathEl || !packetEl) {
    return () => {};
  }

  if (prefersReducedMotion()) {
    utils.set(packetEl, { translateX: 320, translateY: 130 });
    return () => {};
  }

  utils.set(steps, { opacity: 0.25, translateX: 14, scale: 0.97, transformOrigin: 'left center' });
  utils.set(nodes, { scale: 0.9, transformOrigin: 'center center' });
  if (ringEl) utils.set(ringEl, { transformOrigin: '320px 130px' });

  const motionPath = svg.createMotionPath(pathEl);
  const drawablePath = svg.createDrawable(pathEl);

  const timeline: Timeline = createTimeline({
    defaults: {
      ease: 'linear',
    },
    autoplay: false,
  });

  timeline
    .add(
      drawablePath,
      {
        draw: ['0 0', '0 1'],
        duration: 1000,
      },
      0,
    )
    .add(
      packetEl,
      {
        ...motionPath,
        duration: 1000,
      },
      0,
    );

  if (ringEl) {
    timeline.add(
      ringEl,
      {
        rotate: [0, 360],
        duration: 1000,
      },
      0,
    );
  }

  if (marqueeEl) {
    timeline.add(
      marqueeEl,
      {
        translateX: ['8%', '-22%'],
        duration: 1000,
      },
      0,
    );
  }

  if (checkEl) {
    timeline.add(
      svg.createDrawable(checkEl),
      {
        draw: ['0 0', '0 1'],
        duration: 280,
      },
      680,
    );
  }

  const stepOffsets = [0, 340, 680];
  steps.forEach((stepEl, idx) => {
    const offset = stepOffsets[idx] ?? idx * 340;
    timeline.add(
      stepEl,
      {
        opacity: [0.25, 1],
        translateX: [14, 0],
        scale: [0.97, 1],
        duration: 260,
      },
      offset,
    );
  });

  nodes.forEach((nodeEl, idx) => {
    const offset = stepOffsets[idx] ?? idx * 340;
    timeline.add(
      nodeEl,
      {
        scale: [0.9, 1.08, 1],
        duration: 280,
      },
      offset,
    );
  });

  let ribbonAnim: JSAnimation | null = null;
  if (ribbonTrack && ribbonSection) {
    ribbonAnim = animate(ribbonTrack, {
      translateX: ['0%', '-18%'],
      ease: 'linear',
      autoplay: false,
      duration: 1000,
    });
  }

  let rafId = 0;

  const updateScroll = (): void => {
    rafId = 0;
    const vh = window.innerHeight;
    const rect = section.getBoundingClientRect();
    const desktop = isDesktopViewport();

    let progress: number;
    if (desktop) {
      // Start as section enters bottom 78% of viewport; finish 180px BEFORE un-pinning
      const startTop = vh * 0.78;
      const endTop = -(rect.height - vh) + 180;
      const span = Math.max(1, startTop - endTop);
      progress = clamp01((startTop - rect.top) / span);
    } else {
      // On mobile/tablet (un-pinned), finish when section top reaches 160px from top
      const startTop = vh * 0.85;
      const endTop = 160;
      const span = Math.max(1, startTop - endTop);
      progress = clamp01((startTop - rect.top) / span);
    }

    timeline.seek(progress * timeline.duration);

    if (ribbonAnim && ribbonSection) {
      const rRect = ribbonSection.getBoundingClientRect();
      const rSpan = Math.max(1, vh + rRect.height);
      const rProgress = clamp01((vh - rRect.top) / rSpan);
      ribbonAnim.seek(rProgress * ribbonAnim.duration);
    }
  };

  const scheduleUpdate = (): void => {
    if (!rafId) {
      rafId = window.requestAnimationFrame(updateScroll);
    }
  };

  updateScroll();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });

  return () => {
    window.removeEventListener('scroll', scheduleUpdate);
    window.removeEventListener('resize', scheduleUpdate);
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
    timeline.pause();
    ribbonAnim?.pause();
  };
}
