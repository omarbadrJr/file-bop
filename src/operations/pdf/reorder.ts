import { assertNotAborted } from '../image/shared.ts';
import { validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import {
  createEmptyPdfDocument,
  loadPdfLibDocument,
  savePdfLibDocumentToBlob,
} from './pdf-lib-client.ts';
import {
  ALLOWED_PDF_EXTS,
  ALLOWED_PDF_MIMES,
  buildPdfOutputFilename,
  normalizeRotation,
  type PdfPageRotation,
} from './pdf-math.ts';

export interface ReorderPageSpec {
  sourcePageNumber: number;
  rotationDelta: PdfPageRotation;
}

export interface ReorderPdfInput {
  file: File;
  pages: readonly ReorderPageSpec[];
  filenameSuffix?: string;
}

export interface ReorderPdfResult {
  blob: Blob;
  filename: string;
  originalPageCount: number;
  outputPageCount: number;
  originalBytes: number;
  outputBytes: number;
}

export async function buildReorderedPdf(
  input: ReorderPdfInput,
  ctx: OperationContext
): Promise<ReorderPdfResult> {
  assertNotAborted(ctx.signal);

  const typeCheck = validateFileType(input.file, ALLOWED_PDF_MIMES, ALLOWED_PDF_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  if (input.pages.length < 1) {
    throw new Error('A PDF must keep at least one page.');
  }

  const { degrees } = await import('pdf-lib');
  const srcBytes = new Uint8Array(await input.file.arrayBuffer());
  assertNotAborted(ctx.signal);

  const srcDoc = await loadPdfLibDocument(srcBytes);
  const originalPageCount = srcDoc.getPageCount();
  const outDoc = await createEmptyPdfDocument();

  for (let i = 0; i < input.pages.length; i += 1) {
    assertNotAborted(ctx.signal);
    const spec = input.pages[i];
    if (!spec) continue;

    if (spec.sourcePageNumber < 1 || spec.sourcePageNumber > originalPageCount) {
      throw new Error(
        `Page ${spec.sourcePageNumber} is outside this ${originalPageCount}-page PDF.`
      );
    }

    ctx.reportProgress({
      ratio: i / input.pages.length,
      label: `Saving page ${i + 1} of ${input.pages.length}…`,
    });

    const [copied] = await outDoc.copyPages(srcDoc, [spec.sourcePageNumber - 1]);
    if (!copied) continue;

    if (spec.rotationDelta !== 0) {
      const currentAngle = copied.getRotation().angle;
      copied.setRotation(degrees(normalizeRotation(currentAngle, spec.rotationDelta)));
    }
    outDoc.addPage(copied);
  }

  assertNotAborted(ctx.signal);
  const blob = await savePdfLibDocumentToBlob(outDoc);

  return {
    blob,
    filename: buildPdfOutputFilename(
      input.file.name,
      input.filenameSuffix ?? 'updated',
      'pdf'
    ),
    originalPageCount,
    outputPageCount: input.pages.length,
    originalBytes: input.file.size,
    outputBytes: blob.size,
  };
}

export async function extractSelectedPagesPdf(
  input: ReorderPdfInput,
  ctx: OperationContext
): Promise<ReorderPdfResult> {
  return buildReorderedPdf({ ...input, filenameSuffix: 'extracted' }, ctx);
}
