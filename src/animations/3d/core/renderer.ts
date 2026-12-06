import * as THREE from 'three';

type ContextCallback = () => void;

export class SharedRendererManager {
  private static instance: SharedRendererManager | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private contextLost = false;
  private activeContainer: HTMLElement | null = null;
  private readonly contextLostListeners = new Set<ContextCallback>();
  private readonly contextRestoredListeners = new Set<ContextCallback>();

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    for (const cb of this.contextLostListeners) {
      cb();
    }
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    for (const cb of this.contextRestoredListeners) {
      cb();
    }
  };

  private constructor() {}

  static getInstance(): SharedRendererManager {
    if (!SharedRendererManager.instance) {
      SharedRendererManager.instance = new SharedRendererManager();
    }
    return SharedRendererManager.instance;
  }

  acquire(container: HTMLElement): THREE.WebGLRenderer | null {
    if (!this.renderer) {
      try {
        const probeCanvas = document.createElement('canvas');
        const contextOptions: WebGLContextAttributes = {
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        };
        const gl =
          probeCanvas.getContext('webgl2', contextOptions) ??
          probeCanvas.getContext('webgl', contextOptions);
        if (!gl) {
          this.renderer = null;
          return null;
        }

        const renderer = new THREE.WebGLRenderer({
          canvas: probeCanvas,
          ...contextOptions,
        });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

        this.renderer = renderer;
        this.contextLost = false;
      } catch {
        this.renderer = null;
        return null;
      }
    }

    if (this.contextLost) {
      return null;
    }

    const canvas = this.renderer.domElement;
    if (canvas.parentElement !== container) {
      container.appendChild(canvas);
    }
    this.activeContainer = container;

    const rect = container.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    this.resize(width, height);

    return this.renderer;
  }

  resize(width: number, height: number): void {
    if (!this.renderer || this.contextLost) return;
    const safeWidth = Math.max(1, Math.floor(width));
    const safeHeight = Math.max(1, Math.floor(height));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(safeWidth, safeHeight, false);
  }

  release(container: HTMLElement): void {
    if (this.activeContainer === container) {
      this.activeContainer = null;
    }
    const canvas = this.renderer?.domElement;
    if (canvas && canvas.parentElement === container) {
      container.removeChild(canvas);
    }
  }

  onContextLost(cb: ContextCallback): () => void {
    this.contextLostListeners.add(cb);
    return () => {
      this.contextLostListeners.delete(cb);
    };
  }

  onContextRestored(cb: ContextCallback): () => void {
    this.contextRestoredListeners.add(cb);
    return () => {
      this.contextRestoredListeners.delete(cb);
    };
  }

  isContextLost(): boolean {
    return this.contextLost;
  }

  disposeAll(): void {
    if (!this.renderer) return;
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    if (canvas.parentElement) {
      canvas.parentElement.removeChild(canvas);
    }
    this.renderer.dispose();
    this.renderer = null;
    this.activeContainer = null;
    this.contextLost = false;
    this.contextLostListeners.clear();
    this.contextRestoredListeners.clear();
  }
}
