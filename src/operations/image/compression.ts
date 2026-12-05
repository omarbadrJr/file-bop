import { checkCanvasPixelLimit, validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';

export type CompressImageFormat = 'image/jpeg' | 'image/webp';

export interface CompressImageInput {
  file: File;
  format: CompressImageFormat;
  quality: number;
  backgroundColor?: string;
}

export interface CompressImageResult {
  blob: Blob;
  mimeType: CompressImageFormat;
  filename: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  savingsPercent: number;
}

const ALLOWED_INPUT_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_INPUT_EXTS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

function buildOutputFilename(inputName: string, format: CompressImageFormat): string {
  const base = inputName.replace(/\.[^.]+$/, '') || 'image';
  const ext = format === 'image/webp' ? 'webp' : 'jpg';
  return `${base}-compressed.${ext}`;
}

function assertNotAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Operation cancelled.', 'AbortError');
  }
}

async function decodeBitmapWithOrientation(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return await createImageBitmap(file);
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: CompressImageFormat,
  quality: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Your browser could not encode this image. Try a different format.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export async function compressImage(
  input: CompressImageInput,
  ctx: OperationContext
): Promise<CompressImageResult> {
  assertNotAborted(ctx.signal);

  const typeCheck = validateFileType(input.file, ALLOWED_INPUT_MIMES, ALLOWED_INPUT_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  ctx.reportProgress({
    ratio: null,
    label: 'Compressing image…',
  });

  const clampedQuality = Math.min(0.95, Math.max(0.1, input.quality));
  const bgColor = input.backgroundColor?.trim() || '#FFFFFF';

  let bitmap: ImageBitmap | null = null;
  const canvas = document.createElement('canvas');

  try {
    bitmap = await decodeBitmapWithOrientation(input.file);
    assertNotAborted(ctx.signal);

    const { width, height } = bitmap;
    const pixelCheck = checkCanvasPixelLimit(width, height);
    if (!pixelCheck.ok) {
      throw new Error(pixelCheck.message);
    }

    canvas.width = width;
    canvas.height = height;

    const context2d = canvas.getContext('2d');
    if (!context2d) {
      throw new Error('Could not initialize image canvas in this browser.');
    }

    if (input.format === 'image/jpeg') {
      context2d.fillStyle = bgColor;
      context2d.fillRect(0, 0, width, height);
    }

    context2d.drawImage(bitmap, 0, 0, width, height);
    assertNotAborted(ctx.signal);

    const blob = await canvasToBlob(canvas, input.format, clampedQuality);
    assertNotAborted(ctx.signal);

    if (blob.type !== input.format) {
      const requestedLabel = input.format === 'image/webp' ? 'WebP' : 'JPEG';
      throw new Error(
        `This browser does not support exporting ${requestedLabel} here. Choose JPEG or try another browser.`
      );
    }

    const originalBytes = input.file.size;
    const compressedBytes = blob.size;
    const savingsPercent =
      originalBytes > 0 ? Math.round(((originalBytes - compressedBytes) / originalBytes) * 100) : 0;

    return {
      blob,
      mimeType: input.format,
      filename: buildOutputFilename(input.file.name, input.format),
      originalBytes,
      compressedBytes,
      width,
      height,
      savingsPercent,
    };
  } finally {
    if (bitmap) {
      bitmap.close();
    }
    canvas.width = 0;
    canvas.height = 0;
  }
}
