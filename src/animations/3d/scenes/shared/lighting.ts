import * as THREE from 'three';
import type { StageTheme } from '../../types.ts';

export function createStudioLighting(theme: StageTheme): THREE.Group {
  const group = new THREE.Group();
  group.name = 'studio-lighting';

  const isDark = theme === 'dark';

  // Canonical docs/BRAND.md palette accents:
  // Paper #FBFBF9, Cobalt #2248E6 / #7896FF, Mint #4AD4A3
  const hemi = new THREE.HemisphereLight(
    isDark ? 0x7896ff : 0xfbfbf9,
    isDark ? 0x16171f : 0xe3e4ea,
    isDark ? 1.15 : 1.35
  );
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfbfbf9, isDark ? 1.85 : 2.1);
  keyLight.position.set(3.2, 4.5, 4.2);
  group.add(keyLight);

  const brandRim = new THREE.DirectionalLight(
    isDark ? 0x7896ff : 0x2248e6,
    isDark ? 1.25 : 0.85
  );
  brandRim.position.set(-3.5, 2.0, -2.5);
  group.add(brandRim);

  const mintFill = new THREE.DirectionalLight(0x4ad4a3, isDark ? 0.55 : 0.4);
  mintFill.position.set(2.5, -1.8, -2.0);
  group.add(mintFill);

  return group;
}
