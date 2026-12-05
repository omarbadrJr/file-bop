import { animate, createTimeline } from 'animejs';
import * as THREE from 'three';
import { SoundManager } from '../audio/sound-manager.ts';
import { AnimationLifecycle } from '../core/animation-lifecycle.ts';
import type { CameraShake } from '../effects/camera-shake.ts';
import {
  animateErrorShake,
  animatePopCelebrate,
  animateSquashImpact,
} from '../effects/squash-stretch.ts';
import type { FileCharacter } from '../objects/file-character.ts';
import type { ImpactBurst } from '../objects/impact-burst.ts';
import type { ParticleSystem } from '../objects/particle-system.ts';

export interface CompressionChoreographyDeps {
  character: FileCharacter;
  glove: THREE.Object3D;
  particles: ParticleSystem;
  impactBurst: ImpactBurst;
  cameraShake: CameraShake;
}

const IMPACT_ORIGIN = new THREE.Vector3(0.05, 0.05, 0.35);
const CELEBRATE_ORIGIN = new THREE.Vector3(-0.2, 0.25, 0.2);

export class CompressionChoreography {
  private readonly deps: CompressionChoreographyDeps;
  private readonly lifecycle = new AnimationLifecycle();
  private readonly idleLifecycle = new AnimationLifecycle();
  private readonly sound = SoundManager.getInstance();

  private punchCount = 0;
  private isProcessing = false;
  private hasSucceeded = false;
  private disposed = false;
  private cycleTimer: number | null = null;
  private visualScale = 1;

  constructor(deps: CompressionChoreographyDeps) {
    this.deps = deps;
    this.resetPoses();
  }

  private resetPoses(): void {
    const { character, glove } = this.deps;
    character.group.position.set(-0.28, 0, 0);
    character.group.rotation.set(0, 0.14, 0);
    character.group.scale.setScalar(1);
    character.bodyGroup.scale.setScalar(1);
    character.bodyGroup.rotation.set(0, 0, 0);
    character.setExpression('idle');

    glove.position.set(4.6, 0.25, 0.35);
    glove.rotation.set(0, -Math.PI * 0.5, 0.18);
    glove.scale.setScalar(1);
    glove.visible = false;
  }

  private clearCycleTimer(): void {
    if (this.cycleTimer !== null) {
      window.clearTimeout(this.cycleTimer);
      this.cycleTimer = null;
    }
  }

  private startIdleFloat(): void {
    this.idleLifecycle.stopAll();
    const { character } = this.deps;

    this.idleLifecycle.track(
      animate(character.group.position, {
        y: [-0.07, 0.09],
        duration: 1900,
        ease: 'inOutSine',
        alternate: true,
        loop: true,
      })
    );

    this.idleLifecycle.track(
      animate(character.group.rotation, {
        z: [-0.045, 0.045],
        duration: 2300,
        ease: 'inOutSine',
        alternate: true,
        loop: true,
      })
    );
  }

  /** Sequence A — Entrance */
  playEntrance(): void {
    if (this.disposed) return;
    this.stopAll();
    this.punchCount = 0;
    this.visualScale = 1;
    this.hasSucceeded = false;
    this.isProcessing = false;

    const { character } = this.deps;
    character.group.position.set(-0.28, -0.9, -0.5);
    character.group.rotation.set(-0.2, -0.45, -0.22);
    character.group.scale.setScalar(0.15);
    character.setExpression('idle');

    const tl = createTimeline({
      defaults: { ease: 'outBack(1.7)' },
      onComplete: () => {
        if (!this.disposed && !this.isProcessing && !this.hasSucceeded) {
          this.startIdleFloat();
        }
      },
    });

    tl.add(character.group.position, { y: 0, z: 0, duration: 480 }, 0)
      .add(character.group.scale, { x: 1, y: 1, z: 1, duration: 500 }, 0)
      .add(character.group.rotation, { x: 0, y: 0.14, z: 0, duration: 520 }, 0);

    this.lifecycle.track(tl);
  }

  /** Sequences B (Anticipation) → C (Punch) → D (Compression Loop) */
  startProcessing(): void {
    if (this.disposed || this.isProcessing) return;
    this.isProcessing = true;
    this.hasSucceeded = false;
    this.punchCount = 0;
    this.visualScale = 1;
    this.idleLifecycle.stopAll();
    this.runPunchCycle();
  }

  private runPunchCycle(): void {
    if (this.disposed || !this.isProcessing) return;
    this.clearCycleTimer();

    const { character, glove, particles, impactBurst, cameraShake } = this.deps;
    glove.visible = true;

    const isFirstPunch = this.punchCount === 0;
    if (isFirstPunch) {
      glove.position.set(4.5, 0.25, 0.35);
      glove.rotation.set(0, -Math.PI * 0.5, 0.18);
    }

    const tl = createTimeline();

    // Sequence B: Anticipation wind-up + document braces away
    tl.add(
      glove.position,
      {
        x: 2.35,
        y: 0.2,
        z: 0.35,
        duration: isFirstPunch ? 240 : 180,
        ease: 'outQuad',
        onBegin: () => {
          character.setExpression('brace');
          this.sound.play('whoosh');
        },
      },
      0
    )
      .add(
        glove.rotation,
        {
          z: -0.22,
          y: -Math.PI * 0.48,
          duration: isFirstPunch ? 240 : 180,
          ease: 'outQuad',
        },
        0
      )
      .add(
        character.group.rotation,
        {
          z: 0.14,
          y: 0.28,
          duration: 210,
          ease: 'outQuad',
        },
        40
      )
      .add(
        character.group.position,
        {
          x: -0.46,
          duration: 210,
          ease: 'outQuad',
        },
        40
      )
      // Sequence C: Explosive punch strike!
      .add(
        glove.position,
        {
          x: 0.42,
          y: 0.05,
          z: 0.35,
          duration: 120,
          ease: 'inExpo',
          onComplete: () => {
            if (this.disposed) return;
            this.punchCount++;
            this.visualScale = Math.max(0.76, 1 - this.punchCount * 0.08);
            character.setExpression('impact');
            animateSquashImpact(character.bodyGroup, this.lifecycle, this.visualScale);
            impactBurst.trigger(IMPACT_ORIGIN);
            particles.emitImpactBurst(IMPACT_ORIGIN, 22);
            cameraShake.trigger(0.85);
            this.sound.play('impact');
          },
        },
        isFirstPunch ? 250 : 190
      )
      .add(
        glove.rotation,
        {
          z: 0.22,
          duration: 120,
          ease: 'inExpo',
        },
        isFirstPunch ? 250 : 190
      )
      // Sequence C/D: Exaggerated recoil + document springs back compressed
      .add(
        glove.position,
        {
          x: 2.05,
          y: 0.32,
          duration: 260,
          ease: 'outBack(1.8)',
        },
        isFirstPunch ? 380 : 320
      )
      .add(
        glove.rotation,
        {
          z: -0.05,
          duration: 260,
          ease: 'outBack(1.5)',
        },
        isFirstPunch ? 380 : 320
      )
      .add(
        character.group.position,
        {
          x: -0.28,
          duration: 300,
          ease: 'outElastic(1, 0.6)',
        },
        isFirstPunch ? 390 : 330
      )
      .add(
        character.group.rotation,
        {
          z: 0,
          y: 0.14,
          duration: 300,
          ease: 'outElastic(1, 0.6)',
          onComplete: () => {
            if (this.disposed) return;
            if (this.isProcessing) {
              character.setExpression('idle');
              this.cycleTimer = window.setTimeout(() => {
                this.runPunchCycle();
              }, 140);
            }
          },
        },
        isFirstPunch ? 390 : 330
      );

    this.lifecycle.track(tl);
  }

  /** Sequence E — Success (triggers only after real compression completes, never delaying downloads) */
  playSuccess(): void {
    if (this.disposed || this.hasSucceeded) return;
    this.isProcessing = false;
    this.hasSucceeded = true;
    this.clearCycleTimer();
    this.lifecycle.stopAll();
    this.idleLifecycle.stopAll();

    const { character, glove, particles, impactBurst, cameraShake } = this.deps;

    const finishCelebration = (): void => {
      if (this.disposed) return;
      character.setExpression('celebrate');
      animatePopCelebrate(character.bodyGroup, this.lifecycle, 0.78);
      particles.emitCelebration(CELEBRATE_ORIGIN, 36);
      this.sound.play('success');

      const settleTl = createTimeline({
        onComplete: () => {
          if (!this.disposed) {
            this.startIdleFloat();
          }
        },
      });
      settleTl
        .add(
          glove.position,
          {
            x: 5.2,
            y: 0.7,
            duration: 320,
            ease: 'inBack(1.6)',
            onComplete: () => {
              glove.visible = false;
            },
          },
          0
        )
        .add(
          character.group.position,
          {
            x: 0,
            y: 0,
            z: 0,
            duration: 420,
            ease: 'outBack(1.5)',
          },
          0
        )
        .add(
          character.group.rotation,
          {
            x: 0,
            y: 0.08,
            z: 0,
            duration: 420,
            ease: 'outBack(1.5)',
          },
          0
        );

      this.lifecycle.track(settleTl);
    };

    // If real compression completed before the first punch landed, deliver one snappy finisher beat
    if (this.punchCount === 0) {
      glove.visible = true;
      glove.position.set(2.8, 0.2, 0.35);
      glove.rotation.set(0, -Math.PI * 0.5, -0.18);
      character.setExpression('brace');
      this.sound.play('whoosh');

      const quickPunch = createTimeline({
        onComplete: () => {
          finishCelebration();
        },
      });

      quickPunch.add(glove.position, {
        x: 0.42,
        y: 0.05,
        duration: 150,
        ease: 'inExpo',
        onComplete: () => {
          if (this.disposed) return;
          this.punchCount = 1;
          character.setExpression('impact');
          animateSquashImpact(character.bodyGroup, this.lifecycle, 0.78);
          impactBurst.trigger(IMPACT_ORIGIN);
          particles.emitImpactBurst(IMPACT_ORIGIN, 24);
          cameraShake.trigger(0.8);
          this.sound.play('impact');
        },
      });

      this.lifecycle.track(quickPunch);
      return;
    }

    finishCelebration();
  }

  playError(): void {
    if (this.disposed) return;
    this.isProcessing = false;
    this.clearCycleTimer();
    this.lifecycle.stopAll();
    this.idleLifecycle.stopAll();

    const { character, glove, cameraShake } = this.deps;
    character.setExpression('error');
    animateErrorShake(character.group, this.lifecycle);
    cameraShake.trigger(0.45);
    this.sound.play('error');

    const retreatTl = createTimeline();
    retreatTl.add(glove.position, {
      x: 5.0,
      y: 0.4,
      duration: 280,
      ease: 'inQuad',
      onComplete: () => {
        glove.visible = false;
      },
    });
    this.lifecycle.track(retreatTl);
  }

  stopAll(): void {
    this.isProcessing = false;
    this.clearCycleTimer();
    this.lifecycle.stopAll();
    this.idleLifecycle.stopAll();
  }

  dispose(): void {
    this.disposed = true;
    this.stopAll();
  }
}
