import * as THREE from 'three';

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
] as const;

export function disposeMaterial(material: THREE.Material): void {
  const record = material as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const value = record[slot];
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  }
  material.dispose();
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      obj.geometry.dispose();
      const { material } = obj;
      if (Array.isArray(material)) {
        for (const mat of material) {
          disposeMaterial(mat);
        }
      } else if (material instanceof THREE.Material) {
        disposeMaterial(material);
      }
    }
  });
}

export interface NormalizeModelOptions {
  targetSize?: number;
  groundY?: boolean;
}

export function normalizeModel(
  object: THREE.Object3D,
  options?: NormalizeModelOptions
): void {
  const targetSize = options?.targetSize ?? 2.0;
  const groundY = options?.groundY ?? false;

  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z);
  const scale = maxDim > 0 ? targetSize / maxDim : 1;

  object.scale.multiplyScalar(scale);
  object.position.sub(center.multiplyScalar(scale));

  if (groundY) {
    object.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(object);
    object.position.y -= scaledBox.min.y;
  }
}
