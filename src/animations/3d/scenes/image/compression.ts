import * as THREE from 'three';
import type { OperationState } from '../../../../operations/shared/operation-types.ts';
import type { ProgressTarget } from '../../core/progress-bridge.ts';
import { loadModel } from '../../core/asset-loader.ts';
import { CameraShake } from '../../effects/camera-shake.ts';
import { CompressionChoreography } from '../../choreography/compression-timeline.ts';
import { FileCharacter } from '../../objects/file-character.ts';
import { ImpactBurst } from '../../objects/impact-burst.ts';
import { ParticleSystem } from '../../objects/particle-system.ts';
import type { StageTheme } from '../../types.ts';
import { normalizeModel } from '../../utils/model-utils.ts';
import { BaseScene } from '../shared/base-scene.ts';

export class CompressionScene extends BaseScene implements ProgressTarget {
  private readonly character: FileCharacter;
  private readonly particles: ParticleSystem;
  private readonly impactBurst: ImpactBurst;
  private readonly cameraShake: CameraShake;
  private readonly shadowMesh: THREE.Mesh;
  private readonly glovePivot = new THREE.Group();
  private choreography: CompressionChoreography | null = null;
  private pendingState: OperationState | null = null;

  constructor(aspect = 1, theme: StageTheme = 'light') {
    super(aspect, theme);

    this.camera.position.set(0, 0.35, 5.1);
    this.camera.lookAt(0, 0, 0);
    this.cameraShake = new CameraShake(this.camera.position, new THREE.Vector3(0, 0, 0));

    this.character = new FileCharacter({
      accentColor: theme === 'dark' ? 0x7896ff : 0x2248e6,
      baseScale: 1,
      showFace: true,
    });
    this.scene.add(this.character.group);

    // Subtle soft ground shadow disc for depth grounding
    const shadowGeo = new THREE.CircleGeometry(1.15, 32);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? 0x080a10 : 0x16171f,
      transparent: true,
      opacity: theme === 'dark' ? 0.32 : 0.1,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(-0.2, -1.08, 0);
    this.scene.add(this.shadowMesh);

    this.particles = new ParticleSystem(52);
    this.scene.add(this.particles.group);

    this.impactBurst = new ImpactBurst();
    this.scene.add(this.impactBurst.group);

    this.glovePivot.name = 'boxing-glove-pivot';
    this.glovePivot.visible = false;
    this.scene.add(this.glovePivot);
  }

  async init(_width: number, _height: number): Promise<void> {
    const gloveModel = await loadModel('boxing-glove');
    if (this.disposed) return;

    normalizeModel(gloveModel, { targetSize: 1.55 });
    this.glovePivot.add(gloveModel);

    this.choreography = new CompressionChoreography({
      character: this.character,
      glove: this.glovePivot,
      particles: this.particles,
      impactBurst: this.impactBurst,
      cameraShake: this.cameraShake,
    });

    this.choreography.playEntrance();

    if (this.pendingState) {
      const next = this.pendingState;
      this.pendingState = null;
      this.applyState(next);
    }
  }

  private applyState(state: OperationState): void {
    if (!this.choreography) {
      this.pendingState = state;
      return;
    }

    switch (state) {
      case 'idle':
        this.choreography.playEntrance();
        break;
      case 'preparing':
      case 'processing':
      case 'finalizing':
        this.choreography.startProcessing();
        break;
      case 'success':
        this.choreography.playSuccess();
        break;
      case 'error':
        this.choreography.playError();
        break;
      case 'cancelled':
        this.choreography.stopAll();
        this.particles.clear();
        this.impactBurst.clear();
        this.cameraShake.reset(this.camera);
        break;
    }
  }

  onStateChange(state: OperationState): void {
    if (this.disposed) return;
    this.applyState(state);
  }

  onProgress(_ratio: number | null, _label: string): void {
    // Artistic visual compression scale is driven by punch choreography, never fake percentages.
  }

  onFastForwardComplete(): void {
    if (this.disposed) return;
    this.applyState('success');
  }

  override update(deltaSeconds: number): void {
    if (this.disposed) return;
    this.particles.update(deltaSeconds);
    this.impactBurst.update(deltaSeconds);
    this.cameraShake.update(deltaSeconds, this.camera);

    // Track document X smoothly with shadow disc
    this.shadowMesh.position.x = this.character.group.position.x;
    const scaleHint = this.character.bodyGroup.scale.x * this.character.group.scale.x;
    this.shadowMesh.scale.setScalar(Math.max(0.45, Math.min(1.25, scaleHint)));
  }

  override dispose(): void {
    if (this.disposed) return;
    this.choreography?.dispose();
    this.choreography = null;
    this.particles.dispose();
    this.impactBurst.dispose();
    this.cameraShake.reset(this.camera);
    super.dispose();
  }
}
