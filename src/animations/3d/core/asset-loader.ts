import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODEL_PATHS, type ModelId } from '../types.ts';
import { disposeObject3D } from '../utils/model-utils.ts';

const loader = new GLTFLoader();
loader.register((parser) => {
  // TextureLoader decodes embedded GLB blob: textures via <img> (img-src 'self' blob: data:)
  // instead of ImageBitmapLoader's fetch(blob:) which violates strict connect-src 'self'.
  const textureLoader = new THREE.TextureLoader(parser.options.manager);
  textureLoader.setPriority(parser.options.priority);
  textureLoader.setCache(parser.options.cache);
  textureLoader.setCrossOrigin(parser.options.crossOrigin);
  textureLoader.setWithCredentials(parser.options.withCredentials);
  textureLoader.setRequestHeader(parser.options.requestHeader);
  parser.textureLoader = textureLoader;
  return { name: 'VITE_FILE_CSP_SAFE_TEXTURE_LOADER' };
});
const modelCache = new Map<ModelId, Promise<THREE.Group>>();

function cloneWithIsolatedMaterials(template: THREE.Group): THREE.Group {
  const clone = template.clone(true);
  clone.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      const { material } = obj;
      if (Array.isArray(material)) {
        obj.material = material.map((mat) => mat.clone());
      } else if (material instanceof THREE.Material) {
        obj.material = material.clone();
      }
    }
  });
  return clone;
}

export async function loadModel(id: ModelId): Promise<THREE.Group> {
  let pending = modelCache.get(id);
  if (!pending) {
    const path = MODEL_PATHS[id];
    pending = loader
      .loadAsync(path)
      .then((gltf) => gltf.scene)
      .catch((error: unknown) => {
        modelCache.delete(id);
        throw error;
      });
    modelCache.set(id, pending);
  }

  const template = await pending;
  return cloneWithIsolatedMaterials(template);
}

export async function clearModelCache(): Promise<void> {
  const entries = Array.from(modelCache.values());
  modelCache.clear();
  const resolved = await Promise.allSettled(entries);
  for (const result of resolved) {
    if (result.status === 'fulfilled') {
      disposeObject3D(result.value);
    }
  }
}
