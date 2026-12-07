import * as THREE from 'three';
import type { StageTheme } from '../../types.ts';

export function createStudioLighting(theme: StageTheme): THREE.Group {
  const group = new THREE.Group();
  group.name = 'studio-lighting';

  const isDark = theme === 'dark';

  // Canonical docs/BRAND.md palette accents:
  // Paper #FBFBF9 / #F4F1EA, Cobalt #2248E6 / #669AFF, Mint #4AD4A3 / #4FD6A8
  const hemi = new THREE.HemisphereLight(
    isDark ? 0x669aff : 0xfbfbf9,
    isDark ? 0x1c1a17 : 0xe3e4ea,
    isDark ? 1.15 : 1.35
  );
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    isDark ? 0xf4f1ea : 0xfbfbf9,
    isDark ? 1.85 : 2.1
  );
  keyLight.position.set(3.2, 4.5, 4.2);
  group.add(keyLight);

  const brandRim = new THREE.DirectionalLight(
    isDark ? 0x669aff : 0x2248e6,
    isDark ? 1.25 : 0.85
  );
  brandRim.position.set(-3.5, 2.0, -2.5);
  group.add(brandRim);

  const mintFill = new THREE.DirectionalLight(
    isDark ? 0x4fd6a8 : 0x4ad4a3,
    isDark ? 0.55 : 0.4
  );
  mintFill.position.set(2.5, -1.8, -2.0);
  group.add(mintFill);

  return group;
}
