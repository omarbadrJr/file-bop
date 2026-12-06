import { assertNotAborted } from '../image/shared.ts';
import { validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import {
  createEmptyPdfDocument,
  loadPdfLibDocument,
  savePdfLibDocumentToBlob,
} from './pdf-lib-client.ts';
import { ALLOWED_PDF_EXTS, ALLOWED_PDF_MIMES, buildPdfOutputFilename } from './pdf-math.ts';

export interface MergePdfInput {
  files: readonly File[];
  outputName?: string;
}

export interface MergePdfResult {
  blob: Blob;
  filename: string;
  totalPages: number;
  fileCount: number;
  totalInputBytes: number;
  outputBytes: number;
}

export async function mergePdfs(
  input: MergePdfInput,
  ctx: OperationContext
): Promise<MergePdfResult> {
  assertNotAborted(ctx.signal);

  if (input.files.length < 2) {
    throw new Error('Choose at least 2 PDF files to merge.');
  }

  for (const file of input.files) {
    const typeCheck = validateFileType(file, ALLOWED_PDF_MIMES, ALLOWED_PDF_EXTS);
    if (!typeCheck.ok) {
      throw new Error(typeCheck.message);
    }
  }

  const outDoc = await createEmptyPdfDocument();
  let totalPages = 0;
  let totalInputBytes = 0;

  for (let i = 0; i < input.files.length; i += 1) {
    assertNotAborted(ctx.signal);
    const file = input.files[i];
    if (!file) continue;

    ctx.reportProgress({
      ratio: i / input.files.length,
      label: `Merging file ${i + 1} of ${input.files.length}…`,
    });

    totalInputBytes += file.size;
    const bytes = new Uint8Array(await file.arrayBuffer());
    assertNotAborted(ctx.signal);

    const srcDoc = await loadPdfLibDocument(bytes);
    const indices = srcDoc.getPageIndices();
    const copiedPages = await outDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      outDoc.addPage(page);
      totalPages += 1;
    }

    ctx.reportProgress({
      ratio: (i + 1) / input.files.length,
      label: `Merging file ${i + 1} of ${input.files.length}…`,
    });
  }

  assertNotAborted(ctx.signal);
  const blob = await savePdfLibDocumentToBlob(outDoc);
  const firstFile = input.files[0];
  const defaultName = buildPdfOutputFilename(firstFile?.name ?? 'merged.pdf', 'merged', 'pdf');

  return {
    blob,
    filename: input.outputName?.trim() || defaultName,
    totalPages,
    fileCount: input.files.length,
    totalInputBytes,
    outputBytes: blob.size,
  };
}
