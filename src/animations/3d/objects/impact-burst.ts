import * as THREE from 'three';

export class ImpactBurst {
  readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly spikesGroup = new THREE.Group();
  private readonly spikeMat: THREE.MeshBasicMaterial;
  private readonly spikeGeo: THREE.ConeGeometry;
  private readonly ringGeo: THREE.TorusGeometry;

  private active = false;
  private age = 0;
  private readonly duration = 0.42;

  constructor() {
    this.group.name = 'impact-burst';
    this.group.visible = false;

    this.ringGeo = new THREE.TorusGeometry(0.45, 0.045, 10, 32);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xf7b93e, // BRAND Marigold
      transparent: true,
      opacity: 0.95,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.group.add(this.ringMesh);

    this.spikeGeo = new THREE.ConeGeometry(0.065, 0.34, 6);
    this.spikeMat = new THREE.MeshBasicMaterial({
      color: 0x2248e6, // BRAND Cobalt
      transparent: true,
      opacity: 0.95,
    });

    const spikeCount = 8;
    for (let i = 0; i < spikeCount; i++) {
      const angle = (i / spikeCount) * Math.PI * 2;
      const spike = new THREE.Mesh(this.spikeGeo, this.spikeMat);
      spike.position.set(Math.cos(angle) * 0.48, Math.sin(angle) * 0.48, 0);
      spike.rotation.z = angle - Math.PI / 2;
      this.spikesGroup.add(spike);
    }
    this.group.add(this.spikesGroup);
  }

  trigger(origin: THREE.Vector3): void {
    this.group.position.copy(origin);
    this.group.visible = true;
    this.active = true;
    this.age = 0;
    this.ringMesh.scale.setScalar(0.25);
    this.spikesGroup.scale.setScalar(0.35);
    this.spikesGroup.rotation.z = Math.random() * Math.PI;
    this.ringMat.opacity = 0.95;
    this.spikeMat.opacity = 0.95;
  }

  update(deltaSeconds: number): void {
    if (!this.active) return;

    this.age += deltaSeconds;
    const t = Math.min(1, this.age / this.duration);
    if (t >= 1) {
      this.active = false;
      this.group.visible = false;
      return;
    }

    const eased = 1 - Math.pow(1 - t, 3);
    const ringScale = 0.25 + eased * 2.4;
    this.ringMesh.scale.setScalar(ringScale);
    this.ringMat.opacity = (1 - t) * 0.92;

    const spikeScale = 0.35 + eased * 1.95;
    this.spikesGroup.scale.setScalar(spikeScale);
    this.spikeMat.opacity = (1 - t) * 0.95;
  }

  clear(): void {
    this.active = false;
    this.group.visible = false;
  }

  dispose(): void {
    this.clear();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.spikeGeo.dispose();
    this.spikeMat.dispose();
    this.group.clear();
  }
}
