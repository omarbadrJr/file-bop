import { formatFileSize } from '../../utils/format-size.ts';

export type FileValidationResult =
  | { ok: true }
  | { ok: false; message: string };

export function validateFileType(
  file: File,
  allowedMimeTypes: readonly string[],
  allowedExtensions: readonly string[]
): FileValidationResult {
  const mime = file.type.toLowerCase();
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] ? `.${extMatch[1]}` : '';

  const mimeAllowed = mime !== '' && allowedMimeTypes.includes(mime);
  const extAllowed = ext !== '' && allowedExtensions.includes(ext);

  if (mimeAllowed || extAllowed) {
    return { ok: true };
  }

  return {
    ok: false,
    message: `Unsupported file type. Choose ${allowedExtensions.join(', ')}.`,
  };
}

export function validateFileSize(file: File, maxBytes: number): FileValidationResult {
  if (file.size <= maxBytes) {
    return { ok: true };
  }

  return {
    ok: false,
    message: `File is too large (${formatFileSize(file.size)}). Maximum allowed is ${formatFileSize(maxBytes)}.`,
  };
}

export function checkCanvasPixelLimit(
  width: number,
  height: number,
  maxPixels = 16_700_000
): FileValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      ok: false,
      message: 'Image dimensions are invalid.',
    };
  }

  const totalPixels = width * height;
  if (Number.isFinite(totalPixels) && totalPixels <= maxPixels) {
    return { ok: true };
  }

  const mp = (totalPixels / 1_000_000).toFixed(1);
  const limitMp = (maxPixels / 1_000_000).toFixed(1);

  return {
    ok: false,
    message: `This image is ${Math.round(width)} × ${Math.round(height)} (about ${mp} MP), which is more than your browser can process safely. Resize it below ${limitMp} MP, then try again.`,
  };
}
