import type { PDFDocument } from 'pdf-lib';
import { validateFileType } from '../shared/file-validation.ts';
import { UNREADABLE_PDF_MESSAGE, classifyPdfError } from './pdf-errors.ts';
import { ALLOWED_PDF_EXTS, ALLOWED_PDF_MIMES } from './pdf-math.ts';

export interface InspectedPdf {
  pageCount: number;
  bytes: Uint8Array;
}

export async function loadPdfLibDocument(bytes: Uint8Array): Promise<PDFDocument> {
  const { PDFDocument: PdfLibDocument } = await import('pdf-lib');
  try {
    return await PdfLibDocument.load(bytes);
  } catch (error: unknown) {
    throw classifyPdfError(error);
  }
}

export async function createEmptyPdfDocument(): Promise<PDFDocument> {
  const { PDFDocument: PdfLibDocument } = await import('pdf-lib');
  return PdfLibDocument.create();
}

export async function savePdfLibDocumentToBlob(doc: PDFDocument): Promise<Blob> {
  const savedBytes = await doc.save();
  const copy = new Uint8Array(savedBytes.byteLength);
  copy.set(savedBytes);
  return new Blob([copy], { type: 'application/pdf' });
}

export async function inspectPdfMetadata(file: File): Promise<InspectedPdf> {
  const typeCheck = validateFileType(file, ALLOWED_PDF_MIMES, ALLOWED_PDF_EXTS);
  if (!typeCheck.ok) {
    throw new Error(typeCheck.message);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const doc = await loadPdfLibDocument(bytes);
  const pageCount = doc.getPageCount();
  if (pageCount < 1) {
    throw new Error(UNREADABLE_PDF_MESSAGE);
  }

  return { pageCount, bytes };
}
