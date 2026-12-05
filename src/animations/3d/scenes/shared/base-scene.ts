import * as THREE from 'three';
import type { StageTheme } from '../../types.ts';
import { disposeObject3D } from '../../utils/model-utils.ts';
import { createStageCamera, updateCameraAspect } from './camera-setup.ts';
import { createStudioLighting } from './lighting.ts';

export abstract class BaseScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly lighting: THREE.Group;
  protected disposed = false;

  constructor(aspect = 1, theme: StageTheme = 'light') {
    this.camera = createStageCamera(aspect);
    this.lighting = createStudioLighting(theme);
    this.scene.add(this.lighting);
  }

  abstract init(width: number, height: number): Promise<void>;

  resize(width: number, height: number): void {
    updateCameraAspect(this.camera, width, height);
  }

  update(_deltaSeconds: number): void {
    // Subclasses can override for per-frame updates.
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeObject3D(this.scene);
    this.scene.clear();
  }
}
