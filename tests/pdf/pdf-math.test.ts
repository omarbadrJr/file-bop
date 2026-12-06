import assert from 'node:assert/strict';
import test from 'node:test';
import { unzipSync } from 'fflate';
import {
  ENCRYPTED_PDF_MESSAGE,
  UNREADABLE_PDF_MESSAGE,
  classifyPdfError,
} from '../../src/operations/pdf/pdf-errors.ts';
import {
  buildPdfOutputFilename,
  computeImagePlacementOnPage,
  formatPageRanges,
  normalizeRotation,
  parsePageRanges,
  reorderItems,
} from '../../src/operations/pdf/pdf-math.ts';
import { createZipBlob, deduplicateZipNames } from '../../src/utils/zip.ts';

test('parsePageRanges parses single pages, ranges, and rejects invalid inputs', () => {
  const valid = parsePageRanges('1-3, 5, 7-8', 10);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.groups, [[1, 2, 3], [5], [7, 8]]);
    assert.deepEqual(valid.flatPages, [1, 2, 3, 5, 7, 8]);
  }

  assert.equal(parsePageRanges('', 5).ok, false);
  assert.equal(parsePageRanges('0-2', 5).ok, false);
  assert.equal(parsePageRanges('1-6', 5).ok, false);
  assert.equal(parsePageRanges('4-2', 5).ok, false);
  assert.equal(parsePageRanges('abc', 5).ok, false);
  assert.equal(parsePageRanges('1,,3', 5).ok, false);
});

test('formatPageRanges collapses sorted contiguous page numbers', () => {
  assert.equal(formatPageRanges([]), '');
  assert.equal(formatPageRanges([5, 1, 2, 3, 7, 8, 2]), '1-3, 5, 7-8');
});

test('reorderItems moves elements immutably and clamps bounds', () => {
  assert.deepEqual(reorderItems(['a', 'b', 'c', 'd'], 2, 0), ['c', 'a', 'b', 'd']);
  assert.deepEqual(reorderItems(['a', 'b', 'c'], 0, 99), ['b', 'c', 'a']);
  assert.deepEqual(reorderItems(['only'], 0, 0), ['only']);
});

test('normalizeRotation wraps 90-degree increments cleanly', () => {
  assert.equal(normalizeRotation(0, 90), 90);
  assert.equal(normalizeRotation(270, 90), 0);
  assert.equal(normalizeRotation(0, -90), 270);
  assert.equal(normalizeRotation(90, -180), 270);
});

test('deduplicateZipNames and buildPdfOutputFilename produce clean unique names', () => {
  assert.deepEqual(
    deduplicateZipNames(['page.png', 'page.png', 'PAGE.PNG', 'other.pdf']),
    ['page.png', 'page (2).png', 'PAGE (3).PNG', 'other.pdf']
  );

  assert.equal(buildPdfOutputFilename('lecture.notes.pdf', 'merged', 'pdf'), 'lecture.notes-merged.pdf');
  assert.equal(buildPdfOutputFilename('slides.pdf', 'images', 'zip'), 'slides-images.zip');
});

test('computeImagePlacementOnPage handles fit, portrait/landscape auto-orientation, and margins', () => {
  const fit = computeImagePlacementOnPage(80, 120, 'fit', 24);
  assert.deepEqual(fit, {
    pageWidth: 80,
    pageHeight: 120,
    drawX: 0,
    drawY: 0,
    drawWidth: 80,
    drawHeight: 120,
  });

  const a4Landscape = computeImagePlacementOnPage(1600, 900, 'a4', 24);
  assert.ok(a4Landscape.pageWidth > a4Landscape.pageHeight);
  assert.ok(Math.abs(a4Landscape.drawWidth / a4Landscape.drawHeight - 1600 / 900) < 0.01);
  assert.ok(a4Landscape.drawX >= 24 && a4Landscape.drawY >= 24);

  const letterPortrait = computeImagePlacementOnPage(600, 1000, 'letter', 48);
  assert.ok(letterPortrait.pageHeight > letterPortrait.pageWidth);
  assert.ok(letterPortrait.drawX >= 48 && letterPortrait.drawY >= 48);
});

test('classifyPdfError maps encrypted, malformed, and abort errors accurately', () => {
  const abort = new DOMException('Aborted', 'AbortError');
  assert.equal(classifyPdfError(abort), abort);

  const encErr = classifyPdfError(new Error('Input document to PDFDocument.load is encrypted'));
  assert.equal(encErr.message, ENCRYPTED_PDF_MESSAGE);

  const badHeader = classifyPdfError(new Error('Failed to parse PDF document: No PDF header found'));
  assert.equal(badHeader.message, UNREADABLE_PDF_MESSAGE);
});

test('createZipBlob builds valid ZIP archive readable by fflate unzipSync', async () => {
  const zipBlob = await createZipBlob(
    [
      { name: 'note.txt', data: new TextEncoder().encode('hello') },
      { name: 'note.txt', data: new TextEncoder().encode('world') },
    ],
    { level: 1 }
  );

  assert.equal(zipBlob.type, 'application/zip');
  const unzipped = unzipSync(new Uint8Array(await zipBlob.arrayBuffer()));
  assert.deepEqual(Object.keys(unzipped).sort(), ['note (2).txt', 'note.txt']);
  assert.equal(new TextDecoder().decode(unzipped['note.txt']), 'hello');
  assert.equal(new TextDecoder().decode(unzipped['note (2).txt']), 'world');
});
