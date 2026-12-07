import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { lexMarkdownTokens } from '../../src/operations/markdown/markdown-engine.ts';
import {
  markdownTokensToPdfBlocks,
  renderPdfBlocksToPdf,
} from '../../src/operations/markdown/markdown-to-pdf.ts';
import type { OperationContext } from '../../src/operations/shared/operation-types.ts';

const FIXTURES_DIR = path.resolve(import.meta.dirname, '../fixtures');

function createTestContext(): OperationContext {
  return {
    signal: new AbortController().signal,
    reportProgress() {},
  };
}

test('markdownTokensToPdfBlocks + renderPdfBlocksToPdf produces valid selectable PDF without network fetches', async () => {
  const md = fs.readFileSync(path.join(FIXTURES_DIR, 'sample-notes.md'), 'utf8');
  const tokens = await lexMarkdownTokens(md);
  const blocks = markdownTokensToPdfBlocks(tokens);

  assert.ok(blocks.some((b) => b.kind === 'heading'));
  assert.ok(blocks.some((b) => b.kind === 'code'));
  assert.ok(blocks.some((b) => b.kind === 'table'));
  assert.ok(blocks.some((b) => b.kind === 'list'));

  const result = await renderPdfBlocksToPdf(
    blocks,
    {
      pageSize: 'a4',
      margins: 'normal',
      fontScale: 'standard',
      includePageNumbers: true,
    },
    createTestContext(),
    'Release Notes',
    'sample-notes.md',
    Buffer.byteLength(md)
  );

  assert.equal(result.filename, 'sample-notes.pdf');
  assert.equal(result.blob.type, 'application/pdf');
  assert.ok(result.pageCount >= 1);

  const parsed = await PDFDocument.load(new Uint8Array(await result.blob.arrayBuffer()));
  assert.equal(parsed.getPageCount(), result.pageCount);
  assert.equal(Math.round(parsed.getPage(0).getWidth()), 595);
});

test('renderPdfBlocksToPdf paginates long documents across Letter pages cleanly and skips unsafe HTML/external images', async () => {
  const repeatedParagraphs = Array.from(
    { length: 65 },
    (_, i) => `Paragraph ${i + 1}: **Bold item** with *italic text* and unicode arrow → test.`
  ).join('\n\n');

  const md = [
    '# Long Report',
    '<script>window.__xss = 1;</script>',
    '![Remote Photo](https://tracking.example.com/img.png)',
    repeatedParagraphs,
  ].join('\n\n');

  const tokens = await lexMarkdownTokens(md);
  const blocks = markdownTokensToPdfBlocks(tokens);
  const result = await renderPdfBlocksToPdf(
    blocks,
    {
      pageSize: 'letter',
      margins: 'wide',
      fontScale: 'large',
      includePageNumbers: true,
    },
    createTestContext(),
    'Long Report',
    'long.md',
    Buffer.byteLength(md)
  );

  assert.ok(result.pageCount >= 2, `Expected multi-page output, got ${result.pageCount}`);
  assert.ok(result.substitutedGlyphCount >= 65);
  assert.equal(result.skippedExternalImageCount, 1);

  const parsed = await PDFDocument.load(new Uint8Array(await result.blob.arrayBuffer()));
  assert.equal(parsed.getPageCount(), result.pageCount);
  assert.equal(Math.round(parsed.getPage(0).getWidth()), 612);
});
