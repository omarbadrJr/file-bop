import * as THREE from 'three';

export function createStageCamera(aspect: number): THREE.PerspectiveCamera {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const camera = new THREE.PerspectiveCamera(38, safeAspect, 0.1, 100);
  camera.position.set(0, 0.35, 4.6);
  camera.lookAt(0, 0, 0);
  return camera;
}

export function updateCameraAspect(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number
): void {
  if (width <= 0 || height <= 0) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
