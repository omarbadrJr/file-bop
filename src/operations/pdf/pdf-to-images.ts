import { createZipBlob, type ZipEntry } from '../../utils/zip.ts';
import { assertNotAborted, canvasToVerifiedBlob } from '../image/shared.ts';
import { validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import {
  ALLOWED_PDF_EXTS,
  ALLOWED_PDF_MIMES,
  buildPdfOutputFilename,
  parsePageRanges,
} from './pdf-math.ts';
import {
  destroyPdfJsDocument,
  openPdfJsDocument,
  renderPdfPageToCanvas,
} from './pdfjs-client.ts';

export type PdfImageExportFormat = 'image/png' | 'image/jpeg';

export interface PdfToImagesInput {
  file: File;
  format: PdfImageExportFormat;
  quality: number;
  scale: number;
  rangeExpression?: string;
}

export interface PdfToImagesResult {
  blob: Blob;
  filename: string;
  isZip: boolean;
  pageCount: number;
  format: PdfImageExportFormat;
  originalBytes: number;
  outputBytes: number;
}

export async function renderPdfToImages(
  input: PdfToImagesInput,
  ctx: OperationContext
): Promise<PdfToImagesResult> {
  assertNotAborted(ctx.signal);

  const typeCheck = validateFileType(input.file, ALLOWED_PDF_MIMES, ALLOWED_PDF_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  ctx.reportProgress({
    ratio: null,
    label: 'Rendering pages…',
  });

  const srcBytes = new Uint8Array(await input.file.arrayBuffer());
  assertNotAborted(ctx.signal);

  const pdfDoc = await openPdfJsDocument(srcBytes);

  try {
    const totalPages = pdfDoc.numPages;
    let targetPages: number[];

    const rawRange = input.rangeExpression?.trim() ?? '';
    if (rawRange) {
      const parsed = parsePageRanges(rawRange, totalPages);
      if (!parsed.ok) {
        throw new Error(parsed.message);
      }
      targetPages = Array.from(new Set(parsed.flatPages));
    } else {
      targetPages = Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const ext = input.format === 'image/jpeg' ? 'jpg' : 'png';
    const baseName = input.file.name.replace(/\.[^.]+$/, '') || 'document';
    const digits = String(totalPages).length;

    if (targetPages.length === 1) {
      const pageNum = targetPages[0] ?? 1;
      ctx.reportProgress({
        ratio: 0.25,
        label: `Rendering page ${pageNum} of ${totalPages}…`,
      });

      const rendered = await renderPdfPageToCanvas(pdfDoc, pageNum, {
        scale: input.scale,
        backgroundColor: '#FFFFFF',
      });

      try {
        assertNotAborted(ctx.signal);
        const blob = await canvasToVerifiedBlob(rendered.canvas, input.format, input.quality);
        return {
          blob,
          filename: `${baseName}-page-${String(pageNum).padStart(digits, '0')}.${ext}`,
          isZip: false,
          pageCount: 1,
          format: input.format,
          originalBytes: input.file.size,
          outputBytes: blob.size,
        };
      } finally {
        rendered.canvas.width = 0;
        rendered.canvas.height = 0;
      }
    }

    const entries: ZipEntry[] = [];

    for (let i = 0; i < targetPages.length; i += 1) {
      assertNotAborted(ctx.signal);
      const pageNum = targetPages[i];
      if (pageNum === undefined) continue;

      ctx.reportProgress({
        ratio: i / targetPages.length,
        label: `Rendering page ${i + 1} of ${targetPages.length}…`,
      });

      const rendered = await renderPdfPageToCanvas(pdfDoc, pageNum, {
        scale: input.scale,
        backgroundColor: '#FFFFFF',
      });

      try {
        assertNotAborted(ctx.signal);
        const blob = await canvasToVerifiedBlob(rendered.canvas, input.format, input.quality);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        entries.push({
          name: `${baseName}-page-${String(pageNum).padStart(digits, '0')}.${ext}`,
          data: bytes,
        });
      } finally {
        rendered.canvas.width = 0;
        rendered.canvas.height = 0;
      }
    }

    assertNotAborted(ctx.signal);
    ctx.reportProgress({
      ratio: 0.95,
      label: 'Creating ZIP…',
    });

    const zipBlob = await createZipBlob(entries, { level: 0 });

    return {
      blob: zipBlob,
      filename: buildPdfOutputFilename(input.file.name, 'images', 'zip'),
      isZip: true,
      pageCount: entries.length,
      format: input.format,
      originalBytes: input.file.size,
      outputBytes: zipBlob.size,
    };
  } finally {
    await destroyPdfJsDocument(pdfDoc);
  }
}
