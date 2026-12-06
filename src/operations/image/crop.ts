import { checkCanvasPixelLimit, validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import {
  buildImageOutputFilename,
  calculateSavingsPercent,
  clampCropRect,
  getTransformedDimensions,
  type CropRect,
  type ImageFormat,
  type TransformState,
} from './image-math.ts';
import {
  ALLOWED_IMAGE_EXTS,
  ALLOWED_IMAGE_MIMES,
  assertNotAborted,
  canvasToVerifiedBlob,
  decodeImageBitmap,
  drawTransformedImage,
} from './shared.ts';

export interface CropImageInput {
  file: File;
  crop: CropRect;
  transform: TransformState;
  outputFormat: ImageFormat;
  quality: number;
  backgroundColor?: string;
}

export interface CropImageResult {
  blob: Blob;
  mimeType: ImageFormat;
  filename: string;
  originalBytes: number;
  outputBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  savingsPercent: number;
}

export async function cropAndTransformImage(
  input: CropImageInput,
  ctx: OperationContext
): Promise<CropImageResult> {
  assertNotAborted(ctx.signal);

  const typeCheck = validateFileType(input.file, ALLOWED_IMAGE_MIMES, ALLOWED_IMAGE_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  ctx.reportProgress({
    ratio: null,
    label: 'Cropping…',
  });

  const bgColor = input.backgroundColor?.trim() || '#FFFFFF';

  let bitmap: ImageBitmap | null = null;
  const canvas = document.createElement('canvas');

  try {
    bitmap = await decodeImageBitmap(input.file);
    assertNotAborted(ctx.signal);

    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const srcPixelCheck = checkCanvasPixelLimit(srcW, srcH);
    if (!srcPixelCheck.ok) {
      throw new Error(srcPixelCheck.message);
    }

    const bounds = getTransformedDimensions(srcW, srcH, input.transform.rotation);
    const clampedCrop = clampCropRect(input.crop, bounds.width, bounds.height, 1);

    const outPixelCheck = checkCanvasPixelLimit(clampedCrop.width, clampedCrop.height);
    if (!outPixelCheck.ok) {
      throw new Error(outPixelCheck.message);
    }

    canvas.width = clampedCrop.width;
    canvas.height = clampedCrop.height;

    const context2d = canvas.getContext('2d');
    if (!context2d) {
      throw new Error('Could not initialize image canvas in this browser.');
    }

    if (input.outputFormat === 'image/jpeg') {
      context2d.fillStyle = bgColor;
      context2d.fillRect(0, 0, clampedCrop.width, clampedCrop.height);
    }

    drawTransformedImage(
      context2d,
      bitmap,
      srcW,
      srcH,
      input.transform,
      clampedCrop.x,
      clampedCrop.y,
      1
    );
    assertNotAborted(ctx.signal);

    const blob = await canvasToVerifiedBlob(canvas, input.outputFormat, input.quality);
    assertNotAborted(ctx.signal);

    const originalBytes = input.file.size;
    const outputBytes = blob.size;

    return {
      blob,
      mimeType: input.outputFormat,
      filename: buildImageOutputFilename(input.file.name, 'cropped', input.outputFormat),
      originalBytes,
      outputBytes,
      originalWidth: bounds.width,
      originalHeight: bounds.height,
      width: clampedCrop.width,
      height: clampedCrop.height,
      savingsPercent: calculateSavingsPercent(originalBytes, outputBytes),
    };
  } finally {
    if (bitmap) {
      bitmap.close();
    }
    canvas.width = 0;
    canvas.height = 0;
  }
}
