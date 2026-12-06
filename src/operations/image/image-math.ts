export type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type AspectPreset = 'free' | '1:1' | '4:3' | '16:9' | '3:2';
export type RotationDegrees = 0 | 90 | 180 | 270;

export interface TransformState {
  rotation: RotationDegrees;
  flipHorizontal: boolean;
  flipVertical: boolean;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
export type TransformOp = 'cw' | 'ccw' | 'flipH' | 'flipV';

export const IDENTITY_TRANSFORM: TransformState = {
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function applyRotateClockwise(t: TransformState): TransformState {
  return {
    rotation: ((t.rotation + 90) % 360) as RotationDegrees,
    flipHorizontal: t.flipVertical,
    flipVertical: t.flipHorizontal,
  };
}

export function applyRotateCounterClockwise(t: TransformState): TransformState {
  return {
    rotation: ((t.rotation + 270) % 360) as RotationDegrees,
    flipHorizontal: t.flipVertical,
    flipVertical: t.flipHorizontal,
  };
}

export function applyFlipHorizontal(t: TransformState): TransformState {
  return {
    rotation: t.rotation,
    flipHorizontal: !t.flipHorizontal,
    flipVertical: t.flipVertical,
  };
}

export function applyFlipVertical(t: TransformState): TransformState {
  return {
    rotation: t.rotation,
    flipHorizontal: t.flipHorizontal,
    flipVertical: !t.flipVertical,
  };
}

export function getTransformedDimensions(
  srcW: number,
  srcH: number,
  rotation: RotationDegrees
): { width: number; height: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: srcH, height: srcW };
  }
  return { width: srcW, height: srcH };
}

export function transformCropRect(
  rect: CropRect,
  boundsW: number,
  boundsH: number,
  op: TransformOp
): CropRect {
  switch (op) {
    case 'cw':
      return {
        x: boundsH - rect.y - rect.height,
        y: rect.x,
        width: rect.height,
        height: rect.width,
      };
    case 'ccw':
      return {
        x: rect.y,
        y: boundsW - rect.x - rect.width,
        width: rect.height,
        height: rect.width,
      };
    case 'flipH':
      return {
        x: boundsW - rect.x - rect.width,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      };
    case 'flipV':
      return {
        x: rect.x,
        y: boundsH - rect.y - rect.height,
        width: rect.width,
        height: rect.height,
      };
  }
}

export function getAspectRatioValue(preset: AspectPreset): number | null {
  switch (preset) {
    case 'free':
      return null;
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
      return 16 / 9;
    case '3:2':
      return 3 / 2;
  }
}

export function clampCropRect(
  rect: CropRect,
  boundsW: number,
  boundsH: number,
  minSize = 1
): CropRect {
  const safeW = Math.max(1, Math.floor(boundsW));
  const safeH = Math.max(1, Math.floor(boundsH));
  const effMinW = Math.min(safeW, Math.max(1, Math.floor(minSize)));
  const effMinH = Math.min(safeH, Math.max(1, Math.floor(minSize)));

  const x = Math.round(clampNumber(rect.x, 0, safeW - effMinW));
  const y = Math.round(clampNumber(rect.y, 0, safeH - effMinH));
  const width = Math.round(clampNumber(rect.width, effMinW, safeW - x));
  const height = Math.round(clampNumber(rect.height, effMinH, safeH - y));

  return { x, y, width, height };
}

export function fitCropRectToAspect(
  boundsW: number,
  boundsH: number,
  preset: AspectPreset,
  anchor?: CropRect
): CropRect {
  const safeW = Math.max(1, Math.floor(boundsW));
  const safeH = Math.max(1, Math.floor(boundsH));
  const base = anchor
    ? clampCropRect(anchor, safeW, safeH)
    : { x: 0, y: 0, width: safeW, height: safeH };

  const ratio = getAspectRatioValue(preset);
  if (ratio === null) {
    return base;
  }

  let width: number;
  let height: number;
  if (base.width / base.height > ratio) {
    height = base.height;
    width = Math.max(1, Math.round(height * ratio));
  } else {
    width = base.width;
    height = Math.max(1, Math.round(width / ratio));
  }

  width = Math.min(width, safeW);
  height = Math.min(height, safeH);

  const cx = base.x + base.width / 2;
  const cy = base.y + base.height / 2;
  const x = Math.round(clampNumber(cx - width / 2, 0, safeW - width));
  const y = Math.round(clampNumber(cy - height / 2, 0, safeH - height));

  return { x, y, width, height };
}

function fitLockedDimensions(
  targetW: number,
  maxW: number,
  maxH: number,
  aspect: number,
  minSize: number
): { width: number; height: number } {
  const maxAllowedW = Math.max(1, Math.min(maxW, Math.floor(maxH * aspect)));
  const minAllowedW = Math.min(
    maxAllowedW,
    Math.max(1, minSize, Math.ceil(minSize * aspect))
  );

  let width = Math.round(clampNumber(targetW, minAllowedW, maxAllowedW));
  let height = Math.max(1, Math.round(width / aspect));

  if (height > maxH) {
    height = Math.max(1, maxH);
    width = Math.max(1, Math.min(maxW, Math.round(height * aspect)));
  }
  if (width > maxW) {
    width = Math.max(1, maxW);
    height = Math.max(1, Math.min(maxH, Math.round(width / aspect)));
  }

  return { width, height };
}

export function adjustCropRectByHandle(
  rect: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  boundsW: number,
  boundsH: number,
  aspect: number | null,
  minSize = 16
): CropRect {
  const safeW = Math.max(1, Math.floor(boundsW));
  const safeH = Math.max(1, Math.floor(boundsH));
  const effMin = Math.max(1, Math.min(Math.floor(minSize), safeW, safeH));

  if (handle === 'move') {
    const width = Math.round(clampNumber(rect.width, effMin, safeW));
    const height = Math.round(clampNumber(rect.height, effMin, safeH));
    const x = Math.round(clampNumber(rect.x + dx, 0, safeW - width));
    const y = Math.round(clampNumber(rect.y + dy, 0, safeH - height));
    return { x, y, width, height };
  }

  if (aspect === null) {
    let left = Math.round(clampNumber(rect.x, 0, safeW - effMin));
    let top = Math.round(clampNumber(rect.y, 0, safeH - effMin));
    let right = Math.round(clampNumber(rect.x + rect.width, left + effMin, safeW));
    let bottom = Math.round(clampNumber(rect.y + rect.height, top + effMin, safeH));

    if (handle.includes('w')) {
      left = Math.round(clampNumber(rect.x + dx, 0, right - effMin));
    }
    if (handle.includes('e')) {
      right = Math.round(clampNumber(rect.x + rect.width + dx, left + effMin, safeW));
    }
    if (handle.includes('n')) {
      top = Math.round(clampNumber(rect.y + dy, 0, bottom - effMin));
    }
    if (handle.includes('s')) {
      bottom = Math.round(clampNumber(rect.y + rect.height + dy, top + effMin, safeH));
    }

    return {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  }

  if (handle === 'e' || handle === 'w') {
    const cy = rect.y + rect.height / 2;
    const isWest = handle === 'w';
    const anchorX = isWest ? rect.x + rect.width : rect.x;
    const maxW = isWest ? anchorX : safeW - anchorX;
    const rawW = isWest ? rect.width - dx : rect.width + dx;
    const { width, height } = fitLockedDimensions(rawW, maxW, safeH, aspect, effMin);
    const x = Math.round(clampNumber(isWest ? anchorX - width : anchorX, 0, safeW - width));
    const y = Math.round(clampNumber(cy - height / 2, 0, safeH - height));
    return { x, y, width, height };
  }

  if (handle === 'n' || handle === 's') {
    const cx = rect.x + rect.width / 2;
    const isNorth = handle === 'n';
    const anchorY = isNorth ? rect.y + rect.height : rect.y;
    const maxH = isNorth ? anchorY : safeH - anchorY;
    const rawH = isNorth ? rect.height - dy : rect.height + dy;
    const { width, height } = fitLockedDimensions(rawH * aspect, safeW, maxH, aspect, effMin);
    const y = Math.round(clampNumber(isNorth ? anchorY - height : anchorY, 0, safeH - height));
    const x = Math.round(clampNumber(cx - width / 2, 0, safeW - width));
    return { x, y, width, height };
  }

  // Corner handles ('nw' | 'ne' | 'sw' | 'se')
  const anchorLeft = handle === 'ne' || handle === 'se';
  const anchorTop = handle === 'sw' || handle === 'se';
  const anchorX = anchorLeft ? rect.x : rect.x + rect.width;
  const anchorY = anchorTop ? rect.y : rect.y + rect.height;
  const maxW = anchorLeft ? safeW - anchorX : anchorX;
  const maxH = anchorTop ? safeH - anchorY : anchorY;

  const rawW = anchorLeft ? rect.width + dx : rect.width - dx;
  const rawH = anchorTop ? rect.height + dy : rect.height - dy;
  const targetW =
    Math.abs(dx) >= Math.abs(dy * aspect) ? rawW : rawH * aspect;

  const { width, height } = fitLockedDimensions(targetW, maxW, maxH, aspect, effMin);
  const x = Math.round(clampNumber(anchorLeft ? anchorX : anchorX - width, 0, safeW - width));
  const y = Math.round(clampNumber(anchorTop ? anchorY : anchorY - height, 0, safeH - height));

  return { x, y, width, height };
}

export type ResizeDimParams =
  | {
      mode: 'pixels';
      width: number;
      height: number;
      changedAxis: 'width' | 'height';
      keepAspectRatio: boolean;
    }
  | {
      mode: 'percent';
      percent: number;
    };

export function calculateResizeDimensions(
  srcW: number,
  srcH: number,
  params: ResizeDimParams
): { width: number; height: number } {
  const safeSrcW = Math.max(1, Math.round(srcW));
  const safeSrcH = Math.max(1, Math.round(srcH));

  if (params.mode === 'percent') {
    const scale = Math.max(0.01, params.percent / 100);
    return {
      width: Math.max(1, Math.round(safeSrcW * scale)),
      height: Math.max(1, Math.round(safeSrcH * scale)),
    };
  }

  const ratio = safeSrcW / safeSrcH;
  const widthIn = Number.isFinite(params.width) && params.width > 0 ? Math.round(params.width) : 1;
  const heightIn =
    Number.isFinite(params.height) && params.height > 0 ? Math.round(params.height) : 1;

  if (!params.keepAspectRatio) {
    return { width: widthIn, height: heightIn };
  }

  if (params.changedAxis === 'width') {
    return {
      width: widthIn,
      height: Math.max(1, Math.round(widthIn / ratio)),
    };
  }

  return {
    width: Math.max(1, Math.round(heightIn * ratio)),
    height: heightIn,
  };
}

export function detectImageFormat(mime: string, filename: string): ImageFormat {
  const normalizedMime = mime.toLowerCase().trim();
  if (normalizedMime === 'image/png') return 'image/png';
  if (normalizedMime === 'image/webp') return 'image/webp';
  if (normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg') return 'image/jpeg';

  const extMatch = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] ?? '';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export function getDefaultConvertFormat(sourceFormat: ImageFormat): ImageFormat {
  if (sourceFormat === 'image/png') return 'image/jpeg';
  if (sourceFormat === 'image/jpeg') return 'image/webp';
  return 'image/png';
}

export function getFormatDisplayLabel(format: ImageFormat): 'JPG' | 'PNG' | 'WebP' {
  if (format === 'image/png') return 'PNG';
  if (format === 'image/webp') return 'WebP';
  return 'JPG';
}

export function buildImageOutputFilename(
  inputName: string,
  suffix: string,
  format: ImageFormat
): string {
  const base = inputName.replace(/\.[^.]+$/, '') || 'image';
  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  return suffix ? `${base}-${suffix}.${ext}` : `${base}.${ext}`;
}

export function calculateSavingsPercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  return Math.round(((originalBytes - outputBytes) / originalBytes) * 100);
}

function defaultClone<T>(value: T): T {
  return structuredClone(value);
}

export class HistoryStack<T> {
  private entries: T[];
  private index: number;
  private readonly clone: (value: T) => T;
  private readonly maxEntries: number;

  constructor(initial: T, clone: (value: T) => T = defaultClone, maxEntries = 40) {
    this.clone = clone;
    this.maxEntries = Math.max(2, maxEntries);
    this.entries = [this.clone(initial)];
    this.index = 0;
  }

  get current(): T {
    const entry = this.entries[this.index];
    if (entry === undefined) {
      throw new Error('History stack is empty.');
    }
    return this.clone(entry);
  }

  get initial(): T {
    const entry = this.entries[0];
    if (entry === undefined) {
      throw new Error('History stack has no initial state.');
    }
    return this.clone(entry);
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index < this.entries.length - 1;
  }

  get canRevert(): boolean {
    return this.index > 0;
  }

  push(next: T): void {
    const sliced = this.entries.slice(0, this.index + 1);
    sliced.push(this.clone(next));

    while (sliced.length > this.maxEntries) {
      // Preserve entry 0 (initial state) when trimming older intermediate steps.
      sliced.splice(1, 1);
    }

    this.entries = sliced;
    this.index = sliced.length - 1;
  }

  undo(): T | null {
    if (!this.canUndo) return null;
    this.index -= 1;
    return this.current;
  }

  redo(): T | null {
    if (!this.canRedo) return null;
    this.index += 1;
    return this.current;
  }

  revert(): T | null {
    if (!this.canRevert) return null;
    const base = this.initial;
    this.push(base);
    return base;
  }

  reset(initial: T): void {
    this.entries = [this.clone(initial)];
    this.index = 0;
  }
}

export interface RelativePreviewLayout {
  originalWidth: number;
  originalHeight: number;
  targetWidth: number;
  targetHeight: number;
  stageWidth: number;
  stageHeight: number;
  widthPercent: number;
  heightPercent: number;
  isStretched: boolean;
}

export function computeRelativePreviewLayout(
  sourceW: number,
  sourceH: number,
  targetW: number,
  targetH: number,
  availW: number,
  availH: number
): RelativePreviewLayout {
  const safeSrcW = Math.max(1, Math.round(sourceW));
  const safeSrcH = Math.max(1, Math.round(sourceH));
  const safeTgtW = Math.max(1, Math.round(targetW));
  const safeTgtH = Math.max(1, Math.round(targetH));
  const safeAvailW = Math.max(40, availW);
  const safeAvailH = Math.max(40, availH);

  const maxDimW = Math.max(safeSrcW, safeTgtW);
  const maxDimH = Math.max(safeSrcH, safeTgtH);
  const scale = Math.min(safeAvailW / maxDimW, safeAvailH / maxDimH);

  const originalWidth = Math.max(2, Math.round(safeSrcW * scale));
  const originalHeight = Math.max(2, Math.round(safeSrcH * scale));
  const targetWidth = Math.max(2, Math.round(safeTgtW * scale));
  const targetHeight = Math.max(2, Math.round(safeTgtH * scale));

  const widthPercent = Math.max(1, Math.round((safeTgtW / safeSrcW) * 100));
  const heightPercent = Math.max(1, Math.round((safeTgtH / safeSrcH) * 100));

  const srcRatio = safeSrcW / safeSrcH;
  const tgtRatio = safeTgtW / safeTgtH;
  const isStretched = Math.abs(tgtRatio - srcRatio) / srcRatio > 0.02;

  return {
    originalWidth,
    originalHeight,
    targetWidth,
    targetHeight,
    stageWidth: Math.max(originalWidth, targetWidth),
    stageHeight: Math.max(originalHeight, targetHeight),
    widthPercent,
    heightPercent,
    isStretched,
  };
}
