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
  const totalPixels = width * height;
  if (Number.isFinite(totalPixels) && totalPixels > 0 && totalPixels <= maxPixels) {
    return { ok: true };
  }

  return {
    ok: false,
    message: 'Image dimensions exceed browser canvas limits. Try a smaller image.',
  };
}
