import { assertNotAborted } from '../image/shared.ts';
import type { OperationContext } from '../shared/operation-types.ts';
import { parseMarkdownToSanitizedHtml } from './markdown-engine.ts';
import type {
  MarkdownToHtmlInput,
  MarkdownToHtmlResult,
} from './markdown-types.ts';
import {
  buildMarkdownOutputFilename,
  buildStandaloneHtmlDocument,
  computeTextStats,
  extractDocumentTitle,
} from './markdown-utils.ts';

export async function convertMarkdownToHtml(
  input: MarkdownToHtmlInput,
  ctx: OperationContext
): Promise<MarkdownToHtmlResult> {
  assertNotAborted(ctx.signal);

  const stats = computeTextStats(input.markdown);
  ctx.reportProgress({
    ratio: 0.2,
    label: 'Parsing and sanitizing Markdown…',
  });

  const sanitizedBody = await parseMarkdownToSanitizedHtml(input.markdown, 'export');
  assertNotAborted(ctx.signal);

  ctx.reportProgress({
    ratio: 0.75,
    label: 'Building HTML output…',
  });

  const resolvedTitle =
    input.options.title?.trim() ||
    extractDocumentTitle(input.markdown, input.sourceName);

  const html =
    input.options.mode === 'standalone'
      ? buildStandaloneHtmlDocument(
          sanitizedBody,
          resolvedTitle,
          input.options.includeStyles
        )
      : sanitizedBody;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const filename = buildMarkdownOutputFilename(
    input.sourceName,
    'document',
    'html'
  );

  ctx.reportProgress({
    ratio: 1,
    label: 'Ready',
  });

  return {
    blob,
    filename,
    html,
    inputBytes: stats.bytes,
    outputBytes: blob.size,
    wordCount: stats.words,
  };
}
