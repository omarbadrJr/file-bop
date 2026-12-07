import * as THREE from 'three';

interface ParticleSlot {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  age: number;
  lifetime: number;
  active: boolean;
  gravity: number;
}

const BRAND_PARTICLE_COLORS = [
  0x2248e6, // Cobalt
  0x4ad4a3, // Mint
  0xf7b93e, // Marigold
  0x669aff, // Cobalt Azure (Dark)
] as const;

export class ParticleSystem {
  readonly group = new THREE.Group();
  private readonly slots: ParticleSlot[] = [];
  private readonly boxGeo: THREE.BoxGeometry;
  private readonly octaGeo: THREE.OctahedronGeometry;
  private readonly materials: THREE.MeshStandardMaterial[];

  constructor(poolSize = 48) {
    this.group.name = 'particle-system';
    this.boxGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.octaGeo = new THREE.OctahedronGeometry(0.085, 0);

    this.materials = BRAND_PARTICLE_COLORS.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.35,
          metalness: 0.08,
        })
    );

    for (let i = 0; i < poolSize; i++) {
      const mat = this.materials[i % this.materials.length];
      if (!mat) continue;
      const geo = i % 2 === 0 ? this.boxGeo : this.octaGeo;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);

      this.slots.push({
        mesh,
        velocity: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        age: 0,
        lifetime: 1,
        active: false,
        gravity: 4.5,
      });
    }
  }

  emitImpactBurst(origin: THREE.Vector3, count = 20): void {
    let spawned = 0;
    for (const slot of this.slots) {
      if (slot.active) continue;
      if (spawned >= count) break;

      const angle = (spawned / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const speed = 2.6 + Math.random() * 2.8;

      slot.active = true;
      slot.age = 0;
      slot.lifetime = 0.55 + Math.random() * 0.35;
      slot.gravity = 5.2;

      slot.mesh.position.copy(origin);
      slot.mesh.scale.setScalar(0.9 + Math.random() * 0.65);
      slot.mesh.visible = true;

      slot.velocity.set(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 1.1,
        (Math.random() - 0.5) * 2.6
      );
      slot.spin.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      spawned++;
    }
  }

  emitCelebration(origin: THREE.Vector3, count = 34): void {
    let spawned = 0;
    for (const slot of this.slots) {
      if (slot.active) continue;
      if (spawned >= count) break;

      const spreadAngle = Math.random() * Math.PI * 2;
      const radial = 1.4 + Math.random() * 2.4;

      slot.active = true;
      slot.age = 0;
      slot.lifetime = 0.95 + Math.random() * 0.55;
      slot.gravity = 3.6;

      slot.mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.35,
        origin.y + (Math.random() - 0.5) * 0.25,
        origin.z + (Math.random() - 0.5) * 0.25
      );
      slot.mesh.scale.setScalar(0.85 + Math.random() * 0.75);
      slot.mesh.visible = true;

      slot.velocity.set(
        Math.cos(spreadAngle) * radial,
        2.8 + Math.random() * 2.4,
        Math.sin(spreadAngle) * radial * 0.7
      );
      slot.spin.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      spawned++;
    }
  }

  update(deltaSeconds: number): void {
    for (const slot of this.slots) {
      if (!slot.active) continue;
      slot.age += deltaSeconds;
      if (slot.age >= slot.lifetime) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }

      slot.velocity.y -= slot.gravity * deltaSeconds;
      slot.mesh.position.addScaledVector(slot.velocity, deltaSeconds);
      slot.mesh.rotation.x += slot.spin.x * deltaSeconds;
      slot.mesh.rotation.y += slot.spin.y * deltaSeconds;
      slot.mesh.rotation.z += slot.spin.z * deltaSeconds;

      const remaining = 1 - slot.age / slot.lifetime;
      const scale = Math.max(0.001, remaining);
      slot.mesh.scale.setScalar(scale);
    }
  }

  clear(): void {
    for (const slot of this.slots) {
      slot.active = false;
      slot.mesh.visible = false;
    }
  }

  dispose(): void {
    this.clear();
    this.boxGeo.dispose();
    this.octaGeo.dispose();
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.group.clear();
  }
}
