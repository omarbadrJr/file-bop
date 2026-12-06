import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { mergePdfs } from '../../src/operations/pdf/merge.ts';
import {
  ENCRYPTED_PDF_MESSAGE,
  UNREADABLE_PDF_MESSAGE,
} from '../../src/operations/pdf/pdf-errors.ts';
import { inspectPdfMetadata } from '../../src/operations/pdf/pdf-lib-client.ts';
import { buildReorderedPdf } from '../../src/operations/pdf/reorder.ts';
import { splitPdf } from '../../src/operations/pdf/split.ts';
import type { OperationContext } from '../../src/operations/shared/operation-types.ts';

const FIXTURES_DIR = path.resolve(import.meta.dirname, '../fixtures');

function loadPdfFixture(name: string): File {
  const bytes = fs.readFileSync(path.join(FIXTURES_DIR, name));
  return new File([bytes], name, { type: 'application/pdf' });
}

function createTestContext(): {
  ctx: OperationContext;
  progressLabels: string[];
} {
  const ac = new AbortController();
  const progressLabels: string[] = [];
  return {
    progressLabels,
    ctx: {
      signal: ac.signal,
      reportProgress(progress) {
        progressLabels.push(progress.label);
      },
    },
  };
}

test('mergePdfs combines pages in order and reports real progress', async () => {
  const f3 = loadPdfFixture('sample-3page.pdf');
  const f2 = loadPdfFixture('sample-2page.pdf');
  const { ctx, progressLabels } = createTestContext();

  const result = await mergePdfs({ files: [f3, f2] }, ctx);
  assert.equal(result.fileCount, 2);
  assert.equal(result.totalPages, 5);
  assert.equal(result.blob.type, 'application/pdf');
  assert.ok(progressLabels.some((label) => label.includes('Merging file 1 of 2')));
  assert.ok(progressLabels.some((label) => label.includes('Merging file 2 of 2')));

  const parsed = await PDFDocument.load(new Uint8Array(await result.blob.arrayBuffer()));
  assert.equal(parsed.getPageCount(), 5);
  // First 3 pages come from sample-3page (300x420, 420x300, 300x420); last 2 from sample-2page (320x400)
  assert.equal(Math.round(parsed.getPage(0).getWidth()), 300);
  assert.equal(Math.round(parsed.getPage(1).getWidth()), 420);
  assert.equal(Math.round(parsed.getPage(3).getWidth()), 320);
});

test('splitPdf extracts single PDF range and multi-part ZIP archive', async () => {
  const f3 = loadPdfFixture('sample-3page.pdf');
  const { ctx: singleCtx } = createTestContext();

  const singleResult = await splitPdf(
    { file: f3, mode: 'single', rangeExpression: '1, 3' },
    singleCtx
  );
  assert.equal(singleResult.isZip, false);
  assert.equal(singleResult.totalExtractedPages, 2);
  const singleDoc = await PDFDocument.load(
    new Uint8Array(await singleResult.blob.arrayBuffer())
  );
  assert.equal(singleDoc.getPageCount(), 2);

  const f20 = loadPdfFixture('sample-20page.pdf');
  const { ctx: zipCtx } = createTestContext();
  const splitZipResult = await splitPdf(
    { file: f20, mode: 'separate-ranges', rangeExpression: '1-5, 10-12' },
    zipCtx
  );
  assert.equal(splitZipResult.isZip, true);
  assert.equal(splitZipResult.outputCount, 2);
  assert.equal(splitZipResult.blob.type, 'application/zip');

  const entries = unzipSync(new Uint8Array(await splitZipResult.blob.arrayBuffer()));
  const names = Object.keys(entries).sort();
  assert.equal(names.length, 2);
  const part1 = await PDFDocument.load(entries[names[0] ?? ''] ?? new Uint8Array());
  const part2 = await PDFDocument.load(entries[names[1] ?? ''] ?? new Uint8Array());
  assert.equal(part1.getPageCount(), 5);
  assert.equal(part2.getPageCount(), 3);
});

test('buildReorderedPdf reorders, deletes, and rotates pages accurately', async () => {
  const f3 = loadPdfFixture('sample-3page.pdf');
  const { ctx } = createTestContext();

  const result = await buildReorderedPdf(
    {
      file: f3,
      pages: [
        { sourcePageNumber: 3, rotationDelta: 90 },
        { sourcePageNumber: 1, rotationDelta: 180 },
      ],
    },
    ctx
  );

  assert.equal(result.originalPageCount, 3);
  assert.equal(result.outputPageCount, 2);

  const outDoc = await PDFDocument.load(new Uint8Array(await result.blob.arrayBuffer()));
  assert.equal(outDoc.getPageCount(), 2);
  assert.equal(outDoc.getPage(0).getRotation().angle, 90);
  assert.equal(outDoc.getPage(1).getRotation().angle, 180);
});

test('encrypted and malformed PDFs fail gracefully with approved error messages', async () => {
  const encrypted = loadPdfFixture('sample-encrypted.pdf');
  const corrupt = loadPdfFixture('corrupt-document.pdf');
  const valid = loadPdfFixture('sample-2page.pdf');

  await assert.rejects(() => inspectPdfMetadata(encrypted), {
    message: ENCRYPTED_PDF_MESSAGE,
  });

  await assert.rejects(() => inspectPdfMetadata(corrupt), {
    message: UNREADABLE_PDF_MESSAGE,
  });

  const { ctx } = createTestContext();
  await assert.rejects(() => mergePdfs({ files: [valid, encrypted] }, ctx), {
    message: ENCRYPTED_PDF_MESSAGE,
  });
});
