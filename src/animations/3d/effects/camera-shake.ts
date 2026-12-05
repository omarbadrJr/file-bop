import * as THREE from 'three';

export class CameraShake {
  private readonly basePosition: THREE.Vector3;
  private readonly lookAtTarget: THREE.Vector3;
  private trauma = 0;
  private elapsed = 0;

  constructor(basePosition: THREE.Vector3, lookAtTarget = new THREE.Vector3(0, 0, 0)) {
    this.basePosition = basePosition.clone();
    this.lookAtTarget = lookAtTarget.clone();
  }

  trigger(intensity = 0.7): void {
    this.trauma = Math.min(1, Math.max(this.trauma, intensity));
  }

  update(deltaSeconds: number, camera: THREE.PerspectiveCamera): void {
    if (this.trauma <= 0.001) {
      camera.position.copy(this.basePosition);
      camera.lookAt(this.lookAtTarget);
      this.trauma = 0;
      return;
    }

    this.elapsed += deltaSeconds * 42;
    const shake = this.trauma * this.trauma * 0.22;

    camera.position.set(
      this.basePosition.x + Math.sin(this.elapsed * 1.7) * shake,
      this.basePosition.y + Math.cos(this.elapsed * 2.3) * shake * 0.85,
      this.basePosition.z + Math.sin(this.elapsed * 1.1) * shake * 0.35
    );
    camera.lookAt(this.lookAtTarget);

    this.trauma = Math.max(0, this.trauma - deltaSeconds * 2.8);
  }

  reset(camera: THREE.PerspectiveCamera): void {
    this.trauma = 0;
    camera.position.copy(this.basePosition);
    camera.lookAt(this.lookAtTarget);
  }
}
