import {
  animate,
  createTimeline,
  cubicBezier,
  onScroll,
  stagger,
  svg,
  utils,
  type JSAnimation,
  type Timeline,
} from 'animejs';
import {
  EASE_OUT_EXPO,
  MOTION,
  isDesktopViewport,
  prefersReducedMotion,
} from './animation-config.ts';

let initialized = false;
const KINETIC_EASE = cubicBezier(0.16, 1, 0.3, 1);

function splitMaskedLines(heading: HTMLElement): HTMLElement[] {
  const fullText = (heading.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (fullText) {
    heading.setAttribute('aria-label', fullText);
  }

  const lines = Array.from(heading.querySelectorAll<HTMLElement>('[data-anim="hero-line"]'));
  const targets = lines.length ? lines : [heading];
  const wordInners: HTMLElement[] = [];

  for (const line of targets) {
    const raw = (line.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    line.textContent = '';

    const words = raw.split(' ');
    words.forEach((word, index) => {
      const mask = document.createElement('span');
      mask.setAttribute('aria-hidden', 'true');
      mask.className = 'kinetic-line-mask';

      const inner = document.createElement('span');
      inner.setAttribute('data-anim-word', '');
      inner.className = 'inline-block';
      inner.textContent = word;

      mask.appendChild(inner);
      line.appendChild(mask);
      wordInners.push(inner);

      if (index < words.length - 1) {
        line.appendChild(document.createTextNode(' '));
      }
    });
  }

  return wordInners;
}

export function initHeroEntrance(): () => void {
  if (initialized || prefersReducedMotion()) {
    return () => {};
  }
  initialized = true;

  const desktop = isDesktopViewport();
  const amp = desktop ? 1 : 0.55;
  const heroSection = document.querySelector<HTMLElement>('[data-anim="hero-section"]');
  const navLogo = document.querySelector<HTMLElement>('[data-anim="nav-logo"]');
  const navItems = Array.from(document.querySelectorAll<HTMLElement>('[data-anim="nav-item"]'));
  const heroTitle = document.querySelector<HTMLElement>('[data-anim="hero-title"]');
  const heroLine0 = document.querySelector<HTMLElement>('[data-anim-line="0"]');
  const heroLine1 = document.querySelector<HTMLElement>('[data-anim-line="1"]');
  const heroLine2 = document.querySelector<HTMLElement>('[data-anim-line="2"]');
  const underlinePaths = Array.from(
    document.querySelectorAll<SVGPathElement>('[data-anim="hero-underline"]'),
  );
  const heroSubcopy = document.querySelector<HTMLElement>('[data-anim="hero-subcopy"]');
  const heroDropzone = document.querySelector<HTMLElement>('[data-anim="hero-dropzone"]');
  const heroCta = document.querySelector<HTMLElement>('[data-anim="hero-cta"]');
  const heroChips = Array.from(document.querySelectorAll<HTMLElement>('[data-anim="hero-chip"]'));
  const guidePaths = Array.from(
    document.querySelectorAll<SVGPathElement>('[data-anim="hero-guide-path"]'),
  );
  const floatAccents = Array.from(
    document.querySelectorAll<HTMLElement>('[data-anim="float-accent"]'),
  );
  const floatParallaxWrappers = Array.from(
    document.querySelectorAll<HTMLElement>('[data-anim="float-parallax"]'),
  );

  const wordSpans = heroTitle ? splitMaskedLines(heroTitle) : [];

  if (navLogo) utils.set(navLogo, { opacity: 0, scale: 0.92 });
  if (navItems.length) utils.set(navItems, { opacity: 0, translateY: -8 });
  if (wordSpans.length) {
    utils.set(wordSpans, {
      opacity: 0,
      translateY: '115%',
      rotate: desktop ? 4 : 0,
    });
  }
  if (heroSubcopy) {
    utils.set(heroSubcopy, {
      opacity: 0,
      translateY: desktop ? 22 : 12,
      ...(desktop ? { filter: 'blur(4px)' } : {}),
    });
  }
  if (heroDropzone) {
    utils.set(heroDropzone, {
      opacity: 0,
      translateY: desktop ? 32 : 18,
      scale: 0.95,
    });
  }
  if (heroCta) utils.set(heroCta, { opacity: 0, translateY: 12, scale: 0.94 });
  if (heroChips.length) utils.set(heroChips, { opacity: 0, translateY: 10, scale: 0.94 });
  if (floatAccents.length) utils.set(floatAccents, { opacity: 0, scale: 0.65, rotate: -10 });

  const floatLoops: JSAnimation[] = [];
  const scrollAnims: JSAnimation[] = [];

  const timeline: Timeline = createTimeline({
    defaults: {
      ease: EASE_OUT_EXPO,
    },
  });

  if (navLogo) {
    timeline.add(
      navLogo,
      {
        opacity: [0, 1],
        scale: [0.92, 1],
        duration: MOTION.duration.nav,
      },
      0,
    );
  }

  if (navItems.length) {
    timeline.add(
      navItems,
      {
        opacity: [0, 1],
        translateY: [-8, 0],
        duration: MOTION.duration.nav,
        delay: stagger(MOTION.stagger.nav),
      },
      70,
    );
  }

  if (wordSpans.length) {
    timeline.add(
      wordSpans,
      {
        opacity: [0, 1],
        translateY: ['115%', '0%'],
        rotate: [desktop ? 4 : 0, 0],
        duration: 780,
        ease: KINETIC_EASE,
        delay: stagger(38),
      },
      120,
    );
  }

  if (underlinePaths.length) {
    timeline.add(
      svg.createDrawable(underlinePaths),
      {
        draw: ['0 0', '0 1'],
        duration: 650,
        ease: KINETIC_EASE,
      },
      480,
    );
  }

  if (guidePaths.length) {
    timeline.add(
      svg.createDrawable(guidePaths),
      {
        draw: ['0 0', '0 1'],
        duration: 950,
        delay: stagger(140),
      },
      440,
    );
  }

  if (heroSubcopy) {
    timeline.add(
      heroSubcopy,
      {
        opacity: [0, 1],
        translateY: [desktop ? 22 : 12, 0],
        ...(desktop ? { filter: ['blur(4px)', 'blur(0px)'] } : {}),
        duration: MOTION.duration.subcopy,
      },
      460,
    );
  }

  if (heroDropzone) {
    timeline.add(
      heroDropzone,
      {
        opacity: [0, 1],
        translateY: [desktop ? 32 : 18, 0],
        scale: [0.95, 1],
        duration: MOTION.duration.dropzone,
      },
      620,
    );
  }

  if (heroCta) {
    timeline.add(
      heroCta,
      {
        opacity: [0, 1],
        translateY: [12, 0],
        scale: [0.94, 1],
        duration: MOTION.duration.cta,
      },
      840,
    );
  }

  if (heroChips.length) {
    timeline.add(
      heroChips,
      {
        opacity: [0, 1],
        translateY: [10, 0],
        scale: [0.94, 1],
        duration: MOTION.duration.chips,
        delay: stagger(MOTION.stagger.chips),
      },
      940,
    );
  }

  if (floatAccents.length) {
    timeline.add(
      floatAccents,
      {
        opacity: [0, 1],
        scale: [0.65, 1],
        rotate: [-10, 0],
        duration: 760,
        delay: stagger(100),
      },
      780,
    );

    timeline.call(() => {
      const floatConfigs = [
        {
          x: [0, 14 * amp, -8 * amp, 0],
          y: [0, -22 * amp, -8 * amp, 0],
          rotate: [0, -7, 4, 0],
          scale: [1, 1.03, 0.98, 1],
          duration: 3600,
        },
        {
          x: [0, -14 * amp, 10 * amp, 0],
          y: [0, 20 * amp, -10 * amp, 0],
          rotate: [0, 8, -5, 0],
          scale: [1, 0.98, 1.03, 1],
          duration: 4100,
        },
        {
          x: [0, -16 * amp, 8 * amp, 0],
          y: [0, -24 * amp, -6 * amp, 0],
          rotate: [0, 7, -4, 0],
          scale: [1, 1.03, 0.98, 1],
          duration: 3400,
        },
        {
          x: [0, 14 * amp, -10 * amp, 0],
          y: [0, 18 * amp, -12 * amp, 0],
          rotate: [0, -8, 5, 0],
          scale: [1, 0.98, 1.03, 1],
          duration: 4300,
        },
      ];

      floatAccents.forEach((el, idx) => {
        const cfg = floatConfigs[idx % floatConfigs.length];
        if (!cfg) return;
        floatLoops.push(
          animate(el, {
            translateX: cfg.x,
            translateY: cfg.y,
            rotate: cfg.rotate,
            scale: cfg.scale,
            duration: cfg.duration,
            ease: 'inOutSine',
            alternate: true,
            loop: true,
          }),
        );
      });
    }, 1550);
  }

  // Scroll choreography across all screen sizes (scaled amplitudes on mobile/tablet)
  if (heroSection) {
    const heroScrollCfg = onScroll({
      target: heroSection,
      enter: 'top top',
      leave: 'bottom top',
      sync: 0.45,
    });

    if (heroLine0) {
      scrollAnims.push(
        animate(heroLine0, {
          translateX: [0, -56 * amp],
          ease: 'linear',
          autoplay: heroScrollCfg,
        }),
      );
    }

    if (heroLine1) {
      scrollAnims.push(
        animate(heroLine1, {
          scale: [1, 1 + 0.035 * amp],
          ease: 'linear',
          autoplay: heroScrollCfg,
        }),
      );
    }

    if (heroLine2) {
      scrollAnims.push(
        animate(heroLine2, {
          translateX: [0, 56 * amp],
          ease: 'linear',
          autoplay: heroScrollCfg,
        }),
      );
    }

    const dropzoneStage = heroSection.querySelector<HTMLElement>('.dropzone-stage');
    if (dropzoneStage) {
      scrollAnims.push(
        animate(dropzoneStage, {
          '--fan': [0, 1],
          ease: 'linear',
          autoplay: heroScrollCfg,
        }),
      );
    }

    const depths = [-85 * amp, 65 * amp, -105 * amp, 75 * amp];
    floatParallaxWrappers.forEach((wrapper, idx) => {
      const yShift = depths[idx % depths.length] ?? -60 * amp;
      scrollAnims.push(
        animate(wrapper, {
          translateY: [0, yShift],
          ease: 'linear',
          autoplay: onScroll({
            target: heroSection,
            enter: 'top top',
            leave: 'bottom top',
            sync: 0.4,
          }),
        }),
      );
    });
  }

  // Mouse pointer parallax (±12px desktop / ±6.6px smaller viewports) on outer float-parallax wrappers
  let pointerRaf = 0;
  let lastClientX = 0;
  let lastClientY = 0;

  const updatePointerParallax = (): void => {
    pointerRaf = 0;
    if (!heroSection) return;
    const rect = heroSection.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = ((lastClientX - rect.left) / rect.width - 0.5) * 2;
    const normY = ((lastClientY - rect.top) / rect.height - 0.5) * 2;
    const clampedX = Math.max(-1, Math.min(1, normX));
    const clampedY = Math.max(-1, Math.min(1, normY));

    const factors = [12 * amp, -9 * amp, -12 * amp, 10 * amp];
    floatParallaxWrappers.forEach((wrapper, idx) => {
      const factor = factors[idx % factors.length] ?? 8 * amp;
      wrapper.style.marginLeft = `${(clampedX * factor).toFixed(1)}px`;
      wrapper.style.marginTop = `${(clampedY * factor).toFixed(1)}px`;
    });
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') return;
    lastClientX = event.clientX;
    lastClientY = event.clientY;
    if (!pointerRaf) {
      pointerRaf = window.requestAnimationFrame(updatePointerParallax);
    }
  };

  if (heroSection && floatParallaxWrappers.length) {
    heroSection.addEventListener('pointermove', onPointerMove);
  }

  return () => {
    timeline.pause();
    for (const loopAnim of floatLoops) {
      loopAnim.pause();
    }
    for (const sAnim of scrollAnims) {
      sAnim.pause();
    }
    if (pointerRaf) {
      window.cancelAnimationFrame(pointerRaf);
    }
    if (heroSection) {
      heroSection.removeEventListener('pointermove', onPointerMove);
    }
  };
}
