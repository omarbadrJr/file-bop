import { createZipBlob, type ZipEntry } from '../../utils/zip.ts';
import { assertNotAborted } from '../image/shared.ts';
import { validateFileType } from '../shared/file-validation.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import { createEmptyPdfDocument, loadPdfLibDocument } from './pdf-lib-client.ts';
import {
  ALLOWED_PDF_EXTS,
  ALLOWED_PDF_MIMES,
  buildPdfOutputFilename,
  formatPageRanges,
  parsePageRanges,
} from './pdf-math.ts';

export type SplitPdfMode = 'single' | 'separate-ranges' | 'every-page';

export interface SplitPdfInput {
  file: File;
  mode: SplitPdfMode;
  rangeExpression: string;
}

export interface SplitPdfResult {
  blob: Blob;
  filename: string;
  isZip: boolean;
  outputCount: number;
  totalExtractedPages: number;
  originalBytes: number;
  outputBytes: number;
}

async function copyPagesToBytes(
  srcDoc: Awaited<ReturnType<typeof loadPdfLibDocument>>,
  oneBasedPages: readonly number[]
): Promise<Uint8Array> {
  const subDoc = await createEmptyPdfDocument();
  const indices = oneBasedPages.map((p) => p - 1);
  const copied = await subDoc.copyPages(srcDoc, indices);
  for (const page of copied) {
    subDoc.addPage(page);
  }
  const saved = await subDoc.save();
  const copy = new Uint8Array(saved.byteLength);
  copy.set(saved);
  return copy;
}

export async function splitPdf(
  input: SplitPdfInput,
  ctx: OperationContext
): Promise<SplitPdfResult> {
  assertNotAborted(ctx.signal);

  const typeCheck = validateFileType(input.file, ALLOWED_PDF_MIMES, ALLOWED_PDF_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  ctx.reportProgress({
    ratio: null,
    label: 'Splitting…',
  });

  const srcBytes = new Uint8Array(await input.file.arrayBuffer());
  assertNotAborted(ctx.signal);

  const srcDoc = await loadPdfLibDocument(srcBytes);
  const totalPages = srcDoc.getPageCount();

  let groups: number[][];
  let flatPages: number[];

  if (input.mode === 'every-page') {
    groups = Array.from({ length: totalPages }, (_, index) => [index + 1]);
    flatPages = groups.map((g) => g[0] ?? 1);
  } else {
    const parsed = parsePageRanges(input.rangeExpression, totalPages);
    if (!parsed.ok) {
      throw new Error(parsed.message);
    }
    groups = parsed.groups;
    flatPages = parsed.flatPages;
  }

  if (input.mode === 'single' || groups.length === 1) {
    const targetPages = input.mode === 'single' ? flatPages : (groups[0] ?? flatPages);
    const pdfBytes = await copyPagesToBytes(srcDoc, targetPages);
    assertNotAborted(ctx.signal);
    const safeBytes = new Uint8Array(pdfBytes.byteLength);
    safeBytes.set(pdfBytes);
    const blob = new Blob([safeBytes], { type: 'application/pdf' });
    const suffix = input.mode === 'single' ? 'extracted' : `pages-${formatPageRanges(targetPages).replace(/,\s*/g, '_')}`;

    return {
      blob,
      filename: buildPdfOutputFilename(input.file.name, suffix, 'pdf'),
      isZip: false,
      outputCount: 1,
      totalExtractedPages: targetPages.length,
      originalBytes: input.file.size,
      outputBytes: blob.size,
    };
  }

  const entries: ZipEntry[] = [];
  const digits = String(totalPages).length;

  for (let i = 0; i < groups.length; i += 1) {
    assertNotAborted(ctx.signal);
    const group = groups[i];
    if (!group || group.length === 0) continue;

    ctx.reportProgress({
      ratio: i / groups.length,
      label: `Splitting part ${i + 1} of ${groups.length}…`,
    });

    const pdfBytes = await copyPagesToBytes(srcDoc, group);
    const first = group[0] ?? 1;
    const last = group[group.length - 1] ?? first;
    const label =
      first === last
        ? `page-${String(first).padStart(digits, '0')}`
        : `pages-${String(first).padStart(digits, '0')}-${String(last).padStart(digits, '0')}`;

    entries.push({
      name: buildPdfOutputFilename(input.file.name, label, 'pdf'),
      data: pdfBytes,
    });
  }

  assertNotAborted(ctx.signal);
  ctx.reportProgress({
    ratio: 0.95,
    label: 'Creating ZIP…',
  });

  const zipBlob = await createZipBlob(entries, { level: 1 });

  return {
    blob: zipBlob,
    filename: buildPdfOutputFilename(input.file.name, 'split', 'zip'),
    isZip: true,
    outputCount: entries.length,
    totalExtractedPages: flatPages.length,
    originalBytes: input.file.size,
    outputBytes: zipBlob.size,
  };
}
