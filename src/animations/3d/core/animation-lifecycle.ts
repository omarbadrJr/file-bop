import type { JSAnimation, Timeline } from 'animejs';

export type TrackableAnimation = JSAnimation | Timeline;

export class AnimationLifecycle {
  private readonly animations = new Set<TrackableAnimation>();

  track<T extends TrackableAnimation>(animation: T): T {
    this.animations.add(animation);
    return animation;
  }

  stopAll(): void {
    for (const anim of this.animations) {
      try {
        anim.pause();
        anim.revert();
      } catch {
        // Ignore already-reverted animations during teardown.
      }
    }
    this.animations.clear();
  }

  clear(): void {
    this.animations.clear();
  }
}
