import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import '../styles/tokens.css';

import { mountGlobalFileDrop, selectSingleDroppedFile } from '../components/global-drop.ts';
import {
  createInlineAlert,
  createPanelActionBar,
  createSegmentedControl,
} from '../components/image-workbench.ts';
import {
  createMarkdownDropzone,
  createMarkdownResultCard,
  type MarkdownDropzoneHandle,
} from '../components/markdown-workbench.ts';
import {
  mountOperationAnimation,
  type OperationAnimationHandle,
} from '../components/operation-animation.ts';
import { mountSiteFooter } from '../components/site-footer.ts';
import { mountThemeSwitch } from '../components/theme-switch.ts';
import { renderMarkdownPreview } from '../operations/markdown/markdown-engine.ts';
import { convertMarkdownToPdf } from '../operations/markdown/markdown-to-pdf.ts';
import type {
  MarkdownToPdfInput,
  MarkdownToPdfOptions,
  MarkdownToPdfResult,
  PdfFontScale,
  PdfMarginPreset,
  PdfPageSize,
} from '../operations/markdown/markdown-types.ts';
import {
  computeTextStats,
  readTextFileSafely,
} from '../operations/markdown/markdown-utils.ts';
import { triggerBlobDownload } from '../operations/shared/download.ts';
import { OperationController } from '../operations/shared/operation-controller.ts';
import { consumeFileFromHandoff } from '../utils/file-handoff.ts';
import { formatFileSize } from '../utils/format-size.ts';

type ViewMode = 'edit' | 'preview';

const PAGE_SIZE_OPTIONS: ReadonlyArray<{ value: PdfPageSize; label: string }> = [
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'Letter' },
];

const MARGIN_OPTIONS: ReadonlyArray<{ value: PdfMarginPreset; label: string }> = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'Wide' },
];

const SCALE_OPTIONS: ReadonlyArray<{ value: PdfFontScale; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
];

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}
mountSiteFooter();

const appRoot = document.querySelector<HTMLElement>('[data-markdown-to-pdf-app]');
if (appRoot) {
  mountMarkdownToPdfApp(appRoot);
}

function mountMarkdownToPdfApp(root: HTMLElement): void {
  const controller = new OperationController<MarkdownToPdfInput, MarkdownToPdfResult>();

  let loadToken = 0;
  let previewToken = 0;
  let sourceName: string | undefined;
  let markdownText = '';
  let viewMode: ViewMode = 'preview';
  let pageSize: PdfPageSize = 'a4';
  let margins: PdfMarginPreset = 'normal';
  let fontScale: PdfFontScale = 'standard';
  let includePageNumbers = true;
  let customTitle = '';
  let latestResult: MarkdownToPdfResult | null = null;
  let animHandle: OperationAnimationHandle | null = null;
  let dropzoneHandle: MarkdownDropzoneHandle | null = null;

  const cleanupWorkbench = (): void => {
    if (animHandle) {
      animHandle.dispose();
      animHandle = null;
    }
  };

  const renderEmptyState = (errorMessage?: string): void => {
    cleanupWorkbench();
    sourceName = undefined;
    markdownText = '';
    customTitle = '';
    latestResult = null;
    controller.reset();
    root.textContent = '';

    const dropzone = createMarkdownDropzone({
      heading: 'Drop a Markdown file here',
      ctaLabel: 'Choose a .md file',
      formatsText: 'Markdown (.md, .markdown) up to 5 MB',
      accept: '.md,.markdown,text/markdown,text/x-markdown',
      pasteButtonLabel: 'Paste or type Markdown',
      errorMessage,
      onFile(file) {
        void acceptMarkdownFile(file);
      },
      onPasteMode() {
        sourceName = 'document.md';
        markdownText = '# Notes\n\nWrite or paste Markdown here, then choose **Convert to PDF**.';
        viewMode = 'edit';
        latestResult = null;
        controller.reset();
        renderWorkbench(true);
      },
    });
    dropzoneHandle = dropzone;
    root.appendChild(dropzone.element);
  };

  const acceptMarkdownFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const token = ++loadToken;
    try {
      const content = await readTextFileSafely(file, 'Markdown');
      if (token !== loadToken) return;
      cleanupWorkbench();
      sourceName = file.name;
      markdownText = content;
      viewMode = 'preview';
      latestResult = null;
      controller.reset();
      renderWorkbench(false);
    } catch (error: unknown) {
      if (token !== loadToken) return;
      const msg =
        error instanceof Error && error.message
          ? error.message
          : "This file couldn't be read. It may be damaged or not really a Markdown file. Try exporting it again.";
      renderEmptyState(msg);
    }
  };

  const renderWorkbench = (focusTextarea: boolean): void => {
    dropzoneHandle = null;
    cleanupWorkbench();
    root.textContent = '';

    const grid = document.createElement('div');
    grid.className = 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]';

    const leftCol = document.createElement('div');
    leftCol.className = 'flex min-w-0 flex-col gap-4';

    const mat = document.createElement('section');
    mat.className =
      'flex min-h-[60vh] flex-col rounded-[14px] border border-borderSubtle bg-recessed p-4 sm:p-5';

    const matHeader = document.createElement('div');
    matHeader.className = 'mb-3 flex flex-wrap items-center justify-between gap-3';

    const fileMeta = document.createElement('div');
    fileMeta.className = 'min-w-0';

    const fileLabel = document.createElement('p');
    fileLabel.className = 'm-0 truncate text-sm font-semibold text-ink';
    fileLabel.textContent = sourceName ?? 'document.md';
    fileLabel.title = sourceName ?? 'document.md';

    const statsLine = document.createElement('p');
    statsLine.className = 'm-0 font-mono text-[0.8125rem] tabular-nums text-muted';

    const updateStatsLine = (): void => {
      const stats = computeTextStats(markdownText);
      const nf = new Intl.NumberFormat('en-US');
      statsLine.textContent = `${nf.format(stats.words)} words, ${formatFileSize(stats.bytes)}`;
    };
    updateStatsLine();

    fileMeta.append(fileLabel, statsLine);

    const viewSwitch = createSegmentedControl<ViewMode>({
      legend: 'View mode',
      name: 'md-pdf-view',
      options: [
        { value: 'edit', label: 'Markdown' },
        { value: 'preview', label: 'Preview' },
      ],
      value: viewMode,
      onChange(next) {
        viewMode = next;
        syncPaneVisibility();
      },
    });
    const legendEl = viewSwitch.element.querySelector('legend');
    if (legendEl) {
      legendEl.className = 'sr-only';
    }
    viewSwitch.element.className = 'w-44 shrink-0 border-0 p-0 m-0';

    matHeader.append(fileMeta, viewSwitch.element);

    const sourceArea = document.createElement('textarea');
    sourceArea.setAttribute('data-md-pdf-source', '');
    sourceArea.setAttribute('aria-label', 'Markdown source text');
    sourceArea.spellcheck = false;
    sourceArea.value = markdownText;
    sourceArea.placeholder = 'Write or paste Markdown here…';
    sourceArea.className =
      'min-h-[50vh] w-full flex-1 resize-y rounded-[10px] border border-borderStrong bg-surface p-4 font-mono text-[0.875rem] leading-[1.6] text-ink';

    const previewPane = document.createElement('div');
    previewPane.setAttribute('data-md-pdf-preview', '');
    previewPane.className =
      'md-prose min-h-[50vh] w-full flex-1 rounded-[10px] border border-borderSubtle bg-surface p-5 sm:p-6';

    const refreshPreview = async (): Promise<void> => {
      const token = ++previewToken;
      if (!markdownText.trim()) {
        previewPane.textContent = '';
        const emptyHint = document.createElement('p');
        emptyHint.className = 'text-sm text-muted';
        emptyHint.textContent = 'Switch to the Markdown tab to write or paste content.';
        previewPane.appendChild(emptyHint);
        return;
      }
      await renderMarkdownPreview(markdownText, previewPane);
      if (token !== previewToken) return;
    };

    const syncPaneVisibility = (): void => {
      const showEdit = viewMode === 'edit';
      sourceArea.hidden = !showEdit;
      previewPane.hidden = showEdit;
      if (!showEdit) {
        void refreshPreview();
      }
    };

    mat.append(matHeader, sourceArea, previewPane);

    const stageHost = document.createElement('div');
    animHandle = mountOperationAnimation(stageHost, {
      controller,
      force2D: true,
      hideWhenIdle: true,
    });

    leftCol.append(mat, stageHost);

    const panel = document.createElement('aside');
    panel.className =
      'flex flex-col gap-5 rounded-[10px] border border-borderSubtle bg-surface p-5';

    const errorSlot = document.createElement('div');
    errorSlot.setAttribute('data-md-pdf-error', '');

    const settingsBody = document.createElement('div');
    settingsBody.className = 'flex flex-col gap-5';

    const resultSlot = document.createElement('div');
    resultSlot.setAttribute('data-md-pdf-result', '');
    resultSlot.className = 'flex flex-col gap-3';
    resultSlot.hidden = true;

    const statusAnnouncement = document.createElement('p');
    statusAnnouncement.className = 'sr-only';
    statusAnnouncement.setAttribute('aria-live', 'polite');

    const titleFieldWrap = document.createElement('div');
    titleFieldWrap.className = 'flex flex-col gap-1.5';
    const titleLabel = document.createElement('label');
    titleLabel.htmlFor = 'md-pdf-title';
    titleLabel.className = 'text-sm font-medium text-ink';
    titleLabel.textContent = 'PDF title (optional)';
    const titleInput = document.createElement('input');
    titleInput.id = 'md-pdf-title';
    titleInput.type = 'text';
    titleInput.setAttribute('data-md-pdf-title-input', '');
    titleInput.placeholder = 'Detected from # heading or filename';
    titleInput.value = customTitle;
    titleInput.className =
      'h-10 rounded-[6px] border border-borderStrong bg-ground px-3 text-sm text-ink';
    titleInput.addEventListener('input', () => {
      customTitle = titleInput.value;
    });
    titleFieldWrap.append(titleLabel, titleInput);

    const pageSizeControl = createSegmentedControl<PdfPageSize>({
      legend: 'Page size',
      name: 'md-pdf-page-size',
      options: PAGE_SIZE_OPTIONS,
      value: pageSize,
      onChange(next) {
        pageSize = next;
      },
    });

    const marginControl = createSegmentedControl<PdfMarginPreset>({
      legend: 'Margins',
      name: 'md-pdf-margins',
      options: MARGIN_OPTIONS,
      value: margins,
      onChange(next) {
        margins = next;
      },
    });

    const scaleControl = createSegmentedControl<PdfFontScale>({
      legend: 'Text size',
      name: 'md-pdf-scale',
      options: SCALE_OPTIONS,
      value: fontScale,
      onChange(next) {
        fontScale = next;
      },
    });

    const pageNumbersWrap = document.createElement('label');
    pageNumbersWrap.className =
      'flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink';
    const pageNumbersCheck = document.createElement('input');
    pageNumbersCheck.type = 'checkbox';
    pageNumbersCheck.setAttribute('data-md-pdf-page-numbers', '');
    pageNumbersCheck.checked = includePageNumbers;
    pageNumbersCheck.className = 'h-4 w-4 accent-brand';
    pageNumbersCheck.addEventListener('change', () => {
      includePageNumbers = pageNumbersCheck.checked;
    });
    pageNumbersWrap.append(
      pageNumbersCheck,
      document.createTextNode('Show page numbers in footer')
    );

    const emptyHint = document.createElement('p');
    emptyHint.className = 'm-0 text-sm text-muted';
    emptyHint.textContent = 'Enter Markdown text before creating a PDF.';

    const actionBar = createPanelActionBar();
    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.setAttribute('data-md-pdf-submit', '');
    submitBtn.className =
      'h-10 w-full cursor-pointer rounded-[10px] bg-brand px-4 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
    submitBtn.textContent = 'Convert to PDF';

    const syncSubmitAvailability = (): void => {
      const hasContent = markdownText.trim().length > 0;
      submitBtn.disabled = !hasContent;
      emptyHint.hidden = hasContent;
    };

    sourceArea.addEventListener('input', () => {
      markdownText = sourceArea.value;
      updateStatsLine();
      syncSubmitAvailability();
    });

    const runConversion = async (): Promise<void> => {
      if (!markdownText.trim()) return;
      errorSlot.textContent = '';
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.textContent = 'Building PDF…';

      const options: MarkdownToPdfOptions = {
        pageSize,
        margins,
        fontScale,
        includePageNumbers,
        title: customTitle.trim() || undefined,
      };

      const res = await controller.run(
        {
          markdown: markdownText,
          sourceName,
          options,
        },
        convertMarkdownToPdf
      );

      submitBtn.removeAttribute('aria-busy');
      submitBtn.textContent = 'Convert to PDF';
      syncSubmitAvailability();

      const snap = controller.getSnapshot();
      if (snap.state === 'error' && snap.error) {
        errorSlot.appendChild(createInlineAlert(snap.error, 'error'));
        return;
      }

      if (!res) return;

      latestResult = res;
      const warnings: string[] = [];
      if (res.substitutedGlyphCount > 0) {
        warnings.push(
          'PDF export uses built-in standard Latin fonts; characters outside Latin-1 were replaced so the document builds cleanly.'
        );
      }
      if (res.skippedExternalImageCount > 0) {
        warnings.push(
          'External image links were replaced with placeholders so PDF generation stays offline.'
        );
      }

      const outputFile = new File([res.blob], res.filename, {
        type: 'application/pdf',
      });
      const nf = new Intl.NumberFormat('en-US');

      resultSlot.textContent = '';
      resultSlot.appendChild(
        createMarkdownResultCard({
          title: 'Converted to PDF',
          summaryText: `${nf.format(res.pageCount)} ${res.pageCount === 1 ? 'page' : 'pages'}`,
          sizeComparison: `${formatFileSize(res.inputBytes)} → ${formatFileSize(res.outputBytes)}`,
          downloadLabel: 'Download PDF',
          outputFile,
          currentToolId: 'markdown-to-pdf',
          handoffToolIds: [
            'merge-pdf',
            'split-pdf',
            'reorder-pdf',
            'pdf-to-images',
          ],
          warningNote: warnings.length > 0 ? warnings.join(' ') : undefined,
          onDownload() {
            triggerBlobDownload(res.blob, res.filename);
          },
          onEditAgain() {
            latestResult = null;
            resultSlot.hidden = true;
            settingsBody.hidden = false;
            viewMode = 'edit';
            viewSwitch.setValue('edit');
            syncPaneVisibility();
            sourceArea.focus();
          },
          onStartOver() {
            renderEmptyState();
          },
        })
      );

      settingsBody.hidden = true;
      resultSlot.hidden = false;
      statusAnnouncement.textContent = `Converted ${res.filename} with ${res.pageCount} pages.`;
      resultSlot.querySelector<HTMLButtonElement>('[data-result-download]')?.focus();
    };

    submitBtn.addEventListener('click', () => {
      void runConversion();
    });

    actionBar.append(emptyHint, submitBtn);
    settingsBody.append(
      pageSizeControl.element,
      marginControl.element,
      scaleControl.element,
      titleFieldWrap,
      pageNumbersWrap,
      actionBar
    );

    panel.append(errorSlot, settingsBody, resultSlot, statusAnnouncement);
    grid.append(leftCol, panel);
    root.appendChild(grid);

    syncPaneVisibility();
    syncSubmitAvailability();
    if (latestResult) {
      settingsBody.hidden = true;
      resultSlot.hidden = false;
    }
    if (focusTextarea) {
      sourceArea.focus();
    }
  };

  mountGlobalFileDrop({
    label: 'Drop a Markdown file to convert',
    onDragChange(active) {
      dropzoneHandle?.setDragActive(active);
    },
    onDropFiles(files) {
      const picked = selectSingleDroppedFile(files, 'Markdown to PDF', 'Markdown file');
      if (picked) {
        void acceptMarkdownFile(picked);
      }
    },
  });

  renderEmptyState();
  void consumeFileFromHandoff().then((handoffFile) => {
    if (handoffFile) {
      void acceptMarkdownFile(handoffFile);
    }
  });
}
