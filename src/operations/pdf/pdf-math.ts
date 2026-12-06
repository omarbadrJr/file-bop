import { deduplicateZipNames } from '../../utils/zip.ts';

export const ALLOWED_PDF_MIMES = ['application/pdf'] as const;
export const ALLOWED_PDF_EXTS = ['.pdf'] as const;

export type PdfPageRotation = 0 | 90 | 180 | 270;
export type ImageToPdfPagePreset = 'fit' | 'a4' | 'letter';

export type PageRangeParseResult =
  | {
      ok: true;
      groups: number[][];
      flatPages: number[];
    }
  | {
      ok: false;
      message: string;
    };

export { deduplicateZipNames };

export function parsePageRanges(expression: string, totalPages: number): PageRangeParseResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, message: 'This PDF has no pages to process.' };
  }

  const trimmed = expression.trim();
  if (!trimmed) {
    return {
      ok: false,
      message: 'Enter at least one page or range (for example, 1-3, 5).',
    };
  }

  const parts = trimmed.split(',');
  const groups: number[][] = [];
  const flatPages: number[] = [];

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) {
      return {
        ok: false,
        message: 'Enter valid page numbers separated by commas (for example, 1-3, 5).',
      };
    }

    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) {
      return {
        ok: false,
        message: `Invalid page range "${part}". Use numbers like 1-3, 5.`,
      };
    }

    const start = Number(match[1]);
    const end = match[2] !== undefined ? Number(match[2]) : start;

    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) {
      return {
        ok: false,
        message: `Page numbers must start at 1 ("${part}").`,
      };
    }

    if (start > totalPages || end > totalPages) {
      return {
        ok: false,
        message: `Page ${Math.max(start, end)} is outside this ${totalPages}-page PDF.`,
      };
    }

    if (start > end) {
      return {
        ok: false,
        message: `Invalid range "${part}": start page must be less than or equal to end page.`,
      };
    }

    const group: number[] = [];
    for (let page = start; page <= end; page += 1) {
      group.push(page);
      flatPages.push(page);
    }
    groups.push(group);
  }

  return { ok: true, groups, flatPages };
}

export function formatPageRanges(pages: readonly number[]): string {
  const uniqueSorted = Array.from(
    new Set(pages.filter((page) => Number.isInteger(page) && page >= 1))
  ).sort((a, b) => a - b);

  if (uniqueSorted.length === 0) return '';

  const segments: string[] = [];
  let rangeStart = uniqueSorted[0] ?? 1;
  let rangeEnd = rangeStart;

  for (let i = 1; i < uniqueSorted.length; i += 1) {
    const current = uniqueSorted[i];
    if (current === undefined) continue;
    if (current === rangeEnd + 1) {
      rangeEnd = current;
    } else {
      segments.push(rangeStart === rangeEnd ? `${rangeStart}` : `${rangeStart}-${rangeEnd}`);
      rangeStart = current;
      rangeEnd = current;
    }
  }

  segments.push(rangeStart === rangeEnd ? `${rangeStart}` : `${rangeStart}-${rangeEnd}`);
  return segments.join(', ');
}

export function reorderItems<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (items.length <= 1) return [...items];
  const safeFrom = Math.max(0, Math.min(items.length - 1, Math.trunc(fromIndex)));
  const safeTo = Math.max(0, Math.min(items.length - 1, Math.trunc(toIndex)));
  if (safeFrom === safeTo) return [...items];

  const next = [...items];
  const [moved] = next.splice(safeFrom, 1);
  if (moved !== undefined) {
    next.splice(safeTo, 0, moved);
  }
  return next;
}

export function normalizeRotation(currentDegrees: number, deltaDegrees: number): PdfPageRotation {
  const raw = Math.round((currentDegrees + deltaDegrees) / 90) * 90;
  const wrapped = ((raw % 360) + 360) % 360;
  if (wrapped === 90) return 90;
  if (wrapped === 180) return 180;
  if (wrapped === 270) return 270;
  return 0;
}

export function buildPdfOutputFilename(
  inputName: string,
  suffix: string,
  ext: 'pdf' | 'zip' = 'pdf'
): string {
  const base = inputName.replace(/\.[^.]+$/, '') || 'document';
  return suffix ? `${base}-${suffix}.${ext}` : `${base}.${ext}`;
}

export interface ImagePagePlacement {
  pageWidth: number;
  pageHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
}

export function computeImagePlacementOnPage(
  imgW: number,
  imgH: number,
  pagePreset: ImageToPdfPagePreset,
  marginPt: number
): ImagePagePlacement {
  const safeW = Math.max(1, imgW);
  const safeH = Math.max(1, imgH);
  const safeMargin = Math.max(0, marginPt);

  if (pagePreset === 'fit') {
    return {
      pageWidth: safeW,
      pageHeight: safeH,
      drawX: 0,
      drawY: 0,
      drawWidth: safeW,
      drawHeight: safeH,
    };
  }

  const shortEdge = pagePreset === 'a4' ? 595.28 : 612;
  const longEdge = pagePreset === 'a4' ? 841.89 : 792;
  const isLandscape = safeW > safeH;

  const pageWidth = isLandscape ? longEdge : shortEdge;
  const pageHeight = isLandscape ? shortEdge : longEdge;
  const usableW = Math.max(10, pageWidth - 2 * safeMargin);
  const usableH = Math.max(10, pageHeight - 2 * safeMargin);

  const scale = Math.min(usableW / safeW, usableH / safeH);
  const drawWidth = safeW * scale;
  const drawHeight = safeH * scale;
  const drawX = (pageWidth - drawWidth) / 2;
  const drawY = (pageHeight - drawHeight) / 2;

  return {
    pageWidth,
    pageHeight,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
  };
}
