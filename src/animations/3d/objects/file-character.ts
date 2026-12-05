import * as THREE from 'three';

export type CharacterExpression = 'idle' | 'brace' | 'impact' | 'celebrate' | 'error';

export interface FileCharacterOptions {
  accentColor?: number;
  baseScale?: number;
  showFace?: boolean;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  return shape;
}

export class FileCharacter {
  readonly group = new THREE.Group();
  readonly bodyGroup = new THREE.Group();

  private readonly leftEye: THREE.Group;
  private readonly rightEye: THREE.Group;
  private readonly leftBrow: THREE.Mesh;
  private readonly rightBrow: THREE.Mesh;
  private readonly mouth: THREE.Mesh;
  private readonly faceGroup = new THREE.Group();

  constructor(options: FileCharacterOptions = {}) {
    const accentColor = options.accentColor ?? 0x2248e6; // Canonical BRAND Cobalt
    const baseScale = options.baseScale ?? 1;
    const showFace = options.showFace ?? true;

    this.group.name = 'file-character';
    this.bodyGroup.name = 'file-character-body';
    this.group.add(this.bodyGroup);

    const width = 1.24;
    const height = 1.56;
    const depth = 0.14;
    const radius = 0.16;

    // Extruded rounded paper sheet body
    const bodyShape = createRoundedRectShape(width, height, radius);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 16,
    });
    bodyGeo.center();

    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xfbfbf9, // BRAND Paper
      roughness: 0.42,
      metalness: 0.04,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, paperMat);
    this.bodyGroup.add(bodyMesh);

    // Subtle colored top header strip (brand identity)
    const headerShape = createRoundedRectShape(width * 0.78, 0.16, 0.05);
    const headerGeo = new THREE.ExtrudeGeometry(headerShape, {
      depth: 0.02,
      bevelEnabled: false,
      curveSegments: 8,
    });
    headerGeo.center();
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.35,
      metalness: 0.08,
    });
    const headerMesh = new THREE.Mesh(headerGeo, accentMat);
    headerMesh.position.set(0, 0.54, depth / 2 + 0.042);
    this.bodyGroup.add(headerMesh);

    // Folded corner badge accent (Mint #4AD4A3)
    const cornerGeo = new THREE.BoxGeometry(0.22, 0.22, 0.035);
    const cornerMat = new THREE.MeshStandardMaterial({
      color: 0x4ad4a3,
      roughness: 0.38,
      metalness: 0.05,
    });
    const cornerMesh = new THREE.Mesh(cornerGeo, cornerMat);
    cornerMesh.position.set(width / 2 - 0.16, height / 2 - 0.16, depth / 2 + 0.04);
    cornerMesh.rotation.z = Math.PI / 4;
    this.bodyGroup.add(cornerMesh);

    // Subtle document content lines below the face
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xd5d8e2,
      roughness: 0.55,
      metalness: 0.02,
    });
    const lineConfigs: ReadonlyArray<{ w: number; x: number; y: number }> = [
      { w: 0.78, x: -0.05, y: -0.34 },
      { w: 0.64, x: -0.12, y: -0.47 },
      { w: 0.48, x: -0.2, y: -0.6 },
    ];
    for (const cfg of lineConfigs) {
      const lineGeo = new THREE.BoxGeometry(cfg.w, 0.055, 0.018);
      const lineMesh = new THREE.Mesh(lineGeo, lineMat.clone());
      lineMesh.position.set(cfg.x, cfg.y, depth / 2 + 0.04);
      this.bodyGroup.add(lineMesh);
    }
    lineMat.dispose();

    // Expressive face group
    const inkMat = new THREE.MeshStandardMaterial({
      color: 0x16171f,
      roughness: 0.3,
      metalness: 0.1,
    });
    const glintMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.0,
      emissive: 0xffffff,
      emissiveIntensity: 0.35,
    });

    const buildEye = (x: number): THREE.Group => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(x, 0.14, depth / 2 + 0.048);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 16), inkMat.clone());
      pupil.scale.set(0.95, 1.15, 0.55);
      eyeGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), glintMat.clone());
      glint.position.set(0.028, 0.036, 0.045);
      eyeGroup.add(glint);

      return eyeGroup;
    };

    this.leftEye = buildEye(-0.22);
    this.rightEye = buildEye(0.22);

    const browGeo = new THREE.BoxGeometry(0.18, 0.038, 0.03);
    this.leftBrow = new THREE.Mesh(browGeo, inkMat.clone());
    this.leftBrow.position.set(-0.22, 0.29, depth / 2 + 0.052);

    this.rightBrow = new THREE.Mesh(browGeo.clone(), inkMat.clone());
    this.rightBrow.position.set(0.22, 0.29, depth / 2 + 0.052);

    const mouthGeo = new THREE.TorusGeometry(0.1, 0.024, 10, 20, Math.PI);
    this.mouth = new THREE.Mesh(mouthGeo, inkMat.clone());
    this.mouth.position.set(0, -0.04, depth / 2 + 0.05);
    this.mouth.rotation.z = Math.PI; // Smile by default

    inkMat.dispose();
    glintMat.dispose();

    this.faceGroup.add(
      this.leftEye,
      this.rightEye,
      this.leftBrow,
      this.rightBrow,
      this.mouth
    );
    this.faceGroup.visible = showFace;
    this.bodyGroup.add(this.faceGroup);

    this.group.scale.setScalar(baseScale);
    this.setExpression('idle');
  }

  setExpression(expression: CharacterExpression): void {
    switch (expression) {
      case 'idle': {
        this.leftEye.scale.set(1, 1, 1);
        this.rightEye.scale.set(1, 1, 1);
        this.leftBrow.rotation.z = 0.08;
        this.rightBrow.rotation.z = -0.08;
        this.leftBrow.position.y = 0.29;
        this.rightBrow.position.y = 0.29;
        this.mouth.rotation.z = Math.PI;
        this.mouth.scale.set(1, 0.85, 1);
        this.mouth.position.y = -0.04;
        break;
      }
      case 'brace': {
        this.leftEye.scale.set(1.15, 1.25, 1);
        this.rightEye.scale.set(1.15, 1.25, 1);
        this.leftBrow.rotation.z = 0.32;
        this.rightBrow.rotation.z = -0.32;
        this.leftBrow.position.y = 0.32;
        this.rightBrow.position.y = 0.32;
        this.mouth.rotation.z = 0;
        this.mouth.scale.set(0.7, 0.9, 1);
        this.mouth.position.y = -0.1;
        break;
      }
      case 'impact': {
        // Wince squint on punch contact
        this.leftEye.scale.set(1.25, 0.25, 1);
        this.rightEye.scale.set(1.25, 0.25, 1);
        this.leftBrow.rotation.z = -0.35;
        this.rightBrow.rotation.z = 0.35;
        this.leftBrow.position.y = 0.24;
        this.rightBrow.position.y = 0.24;
        this.mouth.rotation.z = 0;
        this.mouth.scale.set(1.15, 1.2, 1);
        this.mouth.position.y = -0.11;
        break;
      }
      case 'celebrate': {
        this.leftEye.scale.set(1.1, 1.15, 1);
        this.rightEye.scale.set(1.1, 1.15, 1);
        this.leftBrow.rotation.z = 0.2;
        this.rightBrow.rotation.z = -0.2;
        this.leftBrow.position.y = 0.33;
        this.rightBrow.position.y = 0.33;
        this.mouth.rotation.z = Math.PI;
        this.mouth.scale.set(1.35, 1.2, 1);
        this.mouth.position.y = -0.02;
        break;
      }
      case 'error': {
        this.leftEye.scale.set(0.95, 0.55, 1);
        this.rightEye.scale.set(0.95, 0.55, 1);
        this.leftBrow.rotation.z = -0.38;
        this.rightBrow.rotation.z = 0.38;
        this.leftBrow.position.y = 0.25;
        this.rightBrow.position.y = 0.25;
        this.mouth.rotation.z = 0;
        this.mouth.scale.set(1.1, 0.9, 1);
        this.mouth.position.y = -0.12;
        break;
      }
    }
  }
}
