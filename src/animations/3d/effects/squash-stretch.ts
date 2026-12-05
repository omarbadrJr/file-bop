import { animate } from 'animejs';
import type * as THREE from 'three';
import type { AnimationLifecycle } from '../core/animation-lifecycle.ts';

export function animateSquashImpact(
  target: THREE.Object3D,
  lifecycle: AnimationLifecycle,
  targetScale = 1
): void {
  lifecycle.track(
    animate(target.scale, {
      x: [targetScale * 0.56, targetScale * 1.18, targetScale * 0.96, targetScale],
      y: [targetScale * 1.32, targetScale * 0.88, targetScale * 1.04, targetScale],
      z: [targetScale * 1.24, targetScale * 0.92, targetScale],
      duration: 460,
      ease: 'outElastic(1, 0.55)',
    })
  );
}

export function animatePopCelebrate(
  target: THREE.Object3D,
  lifecycle: AnimationLifecycle,
  finalScale = 0.78
): void {
  lifecycle.track(
    animate(target.scale, {
      x: [finalScale * 0.75, finalScale * 1.22, finalScale],
      y: [finalScale * 1.25, finalScale * 0.86, finalScale],
      z: [finalScale * 0.9, finalScale * 1.12, finalScale],
      duration: 540,
      ease: 'outElastic(1, 0.6)',
    })
  );
}

export function animateErrorShake(
  target: THREE.Object3D,
  lifecycle: AnimationLifecycle
): void {
  lifecycle.track(
    animate(target.rotation, {
      z: [0, -0.2, 0.18, -0.12, 0.06, 0],
      duration: 460,
      ease: 'outQuad',
    })
  );
}
