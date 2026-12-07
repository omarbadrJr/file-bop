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
import { convertHtmlToMarkdown } from '../operations/markdown/html-to-markdown.ts';
import { sanitizeHtmlToFragment } from '../operations/markdown/markdown-engine.ts';
import type {
  HtmlBulletMarker,
  HtmlCodeBlockStyle,
  HtmlHeadingStyle,
  HtmlToMarkdownInput,
  HtmlToMarkdownResult,
} from '../operations/markdown/markdown-types.ts';
import {
  computeTextStats,
  readTextFileSafely,
} from '../operations/markdown/markdown-utils.ts';
import { triggerBlobDownload } from '../operations/shared/download.ts';
import { OperationController } from '../operations/shared/operation-controller.ts';
import { consumeFileFromHandoff } from '../utils/file-handoff.ts';
import { formatFileSize } from '../utils/format-size.ts';

type HtmlToMdTab = 'html' | 'preview' | 'markdown';

const HEADING_OPTIONS: ReadonlyArray<{ value: HtmlHeadingStyle; label: string }> = [
  { value: 'atx', label: 'ATX (#)' },
  { value: 'setext', label: 'Setext' },
];

const BULLET_OPTIONS: ReadonlyArray<{ value: HtmlBulletMarker; label: string }> = [
  { value: '-', label: 'Hyphen (-)' },
  { value: '*', label: 'Asterisk (*)' },
];

const CODE_OPTIONS: ReadonlyArray<{ value: HtmlCodeBlockStyle; label: string }> = [
  { value: 'fenced', label: 'Fenced' },
  { value: 'indented', label: 'Indented' },
];

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}
mountSiteFooter();

const appRoot = document.querySelector<HTMLElement>('[data-html-to-markdown-app]');
if (appRoot) {
  mountHtmlToMarkdownApp(appRoot);
}

function mountHtmlToMarkdownApp(root: HTMLElement): void {
  const controller = new OperationController<HtmlToMarkdownInput, HtmlToMarkdownResult>();

  let loadToken = 0;
  let previewToken = 0;
  let sourceName: string | undefined;
  let htmlText = '';
  let activeTab: HtmlToMdTab = 'html';
  let headingStyle: HtmlHeadingStyle = 'atx';
  let bulletListMarker: HtmlBulletMarker = '-';
  let codeBlockStyle: HtmlCodeBlockStyle = 'fenced';
  let preserveLinks = true;
  let latestResult: HtmlToMarkdownResult | null = null;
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
    htmlText = '';
    latestResult = null;
    controller.reset();
    root.textContent = '';

    const dropzone = createMarkdownDropzone({
      heading: 'Drop an HTML file here',
      ctaLabel: 'Choose an HTML file',
      formatsText: 'HTML (.html, .htm) up to 5 MB',
      accept: '.html,.htm,text/html',
      pasteButtonLabel: 'Paste or type HTML',
      errorMessage,
      onFile(file) {
        void acceptHtmlFile(file);
      },
      onPasteMode() {
        sourceName = 'page.html';
        htmlText = '<h1>Sample heading</h1>\n<p>Paste HTML here, then choose <strong>Convert to Markdown</strong>.</p>';
        activeTab = 'html';
        latestResult = null;
        controller.reset();
        renderWorkbench(true);
      },
    });
    dropzoneHandle = dropzone;
    root.appendChild(dropzone.element);
  };

  const acceptHtmlFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const token = ++loadToken;
    try {
      const content = await readTextFileSafely(file, 'HTML');
      if (token !== loadToken) return;
      cleanupWorkbench();
      sourceName = file.name;
      htmlText = content;
      activeTab = 'preview';
      latestResult = null;
      controller.reset();
      renderWorkbench(false);
    } catch (error: unknown) {
      if (token !== loadToken) return;
      const msg =
        error instanceof Error && error.message
          ? error.message
          : "This file couldn't be read. It may be damaged or not really an HTML file. Try exporting it again.";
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
    fileLabel.textContent = sourceName ?? 'page.html';
    fileLabel.title = sourceName ?? 'page.html';

    const statsLine = document.createElement('p');
    statsLine.className = 'm-0 font-mono text-[0.8125rem] tabular-nums text-muted';

    const updateStats = (): void => {
      const stats = computeTextStats(htmlText);
      const nf = new Intl.NumberFormat('en-US');
      statsLine.textContent = `${nf.format(stats.lines)} lines, ${formatFileSize(stats.bytes)}`;
    };
    updateStats();

    fileMeta.append(fileLabel, statsLine);

    const viewSwitch = createSegmentedControl<HtmlToMdTab>({
      legend: 'View mode',
      name: 'html-md-view',
      options: [
        { value: 'html', label: 'HTML' },
        { value: 'preview', label: 'Preview' },
        { value: 'markdown', label: 'Markdown' },
      ],
      value: activeTab,
      onChange(next) {
        activeTab = next;
        syncTabs();
      },
    });
    const legendEl = viewSwitch.element.querySelector('legend');
    if (legendEl) {
      legendEl.className = 'sr-only';
    }
    viewSwitch.element.className = 'w-64 shrink-0 border-0 p-0 m-0';

    matHeader.append(fileMeta, viewSwitch.element);

    const sourceArea = document.createElement('textarea');
    sourceArea.setAttribute('data-html-md-source', '');
    sourceArea.setAttribute('aria-label', 'HTML source text');
    sourceArea.spellcheck = false;
    sourceArea.value = htmlText;
    sourceArea.placeholder = 'Paste HTML markup here…';
    sourceArea.className =
      'min-h-[50vh] w-full flex-1 resize-y rounded-[10px] border border-borderStrong bg-surface p-4 font-mono text-[0.875rem] leading-[1.6] text-ink';

    const previewPane = document.createElement('div');
    previewPane.setAttribute('data-html-md-preview', '');
    previewPane.className =
      'md-prose min-h-[50vh] w-full flex-1 rounded-[10px] border border-borderSubtle bg-surface p-5 sm:p-6';

    const mdPre = document.createElement('pre');
    mdPre.className =
      'min-h-[50vh] w-full flex-1 overflow-x-auto rounded-[10px] border border-borderSubtle bg-surface p-4 font-mono text-[0.8125rem] leading-[1.6] text-ink';
    const mdCode = document.createElement('code');
    mdCode.setAttribute('data-html-md-output-code', '');
    mdPre.appendChild(mdCode);

    const refreshTabContent = async (): Promise<void> => {
      const token = ++previewToken;
      if (activeTab === 'preview') {
        const frag = await sanitizeHtmlToFragment(htmlText, 'preview');
        if (token !== previewToken) return;
        previewPane.replaceChildren(frag);
      } else if (activeTab === 'markdown') {
        if (latestResult) {
          mdCode.textContent = latestResult.markdown;
        } else {
          const tempRes = await convertHtmlToMarkdown(
            {
              html: htmlText,
              sourceName,
              options: {
                headingStyle,
                bulletListMarker,
                codeBlockStyle,
                preserveLinks,
              },
            },
            {
              signal: new AbortController().signal,
              reportProgress() {},
            }
          );
          if (token !== previewToken) return;
          mdCode.textContent = tempRes.markdown;
        }
      }
    };

    const syncTabs = (): void => {
      sourceArea.hidden = activeTab !== 'html';
      previewPane.hidden = activeTab !== 'preview';
      mdPre.hidden = activeTab !== 'markdown';
      if (activeTab !== 'html') {
        void refreshTabContent();
      }
    };

    mat.append(matHeader, sourceArea, previewPane, mdPre);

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
    const settingsBody = document.createElement('div');
    settingsBody.className = 'flex flex-col gap-5';

    const resultSlot = document.createElement('div');
    resultSlot.setAttribute('data-html-md-result', '');
    resultSlot.className = 'flex flex-col gap-3';
    resultSlot.hidden = true;

    const statusAnnouncement = document.createElement('p');
    statusAnnouncement.className = 'sr-only';
    statusAnnouncement.setAttribute('aria-live', 'polite');

    const headingControl = createSegmentedControl<HtmlHeadingStyle>({
      legend: 'Heading style',
      name: 'html-md-heading',
      options: HEADING_OPTIONS,
      value: headingStyle,
      onChange(next) {
        headingStyle = next;
      },
    });

    const bulletControl = createSegmentedControl<HtmlBulletMarker>({
      legend: 'Bullet marker',
      name: 'html-md-bullet',
      options: BULLET_OPTIONS,
      value: bulletListMarker,
      onChange(next) {
        bulletListMarker = next;
      },
    });

    const codeControl = createSegmentedControl<HtmlCodeBlockStyle>({
      legend: 'Code blocks',
      name: 'html-md-code',
      options: CODE_OPTIONS,
      value: codeBlockStyle,
      onChange(next) {
        codeBlockStyle = next;
      },
    });

    const linksWrap = document.createElement('label');
    linksWrap.className =
      'flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink';
    const linksCheck = document.createElement('input');
    linksCheck.type = 'checkbox';
    linksCheck.setAttribute('data-html-md-preserve-links', '');
    linksCheck.checked = preserveLinks;
    linksCheck.className = 'h-4 w-4 accent-brand';
    linksCheck.addEventListener('change', () => {
      preserveLinks = linksCheck.checked;
    });
    linksWrap.append(
      linksCheck,
      document.createTextNode('Keep safe hyperlinks')
    );

    const emptyHint = document.createElement('p');
    emptyHint.className = 'm-0 text-sm text-muted';
    emptyHint.textContent = 'Enter HTML markup before converting to Markdown.';

    const actionBar = createPanelActionBar();
    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.setAttribute('data-html-md-submit', '');
    submitBtn.className =
      'h-10 w-full cursor-pointer rounded-[10px] bg-brand px-4 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
    submitBtn.textContent = 'Convert to Markdown';

    const syncSubmitAvailability = (): void => {
      const hasContent = htmlText.trim().length > 0;
      submitBtn.disabled = !hasContent;
      emptyHint.hidden = hasContent;
    };

    sourceArea.addEventListener('input', () => {
      htmlText = sourceArea.value;
      latestResult = null;
      updateStats();
      syncSubmitAvailability();
    });

    submitBtn.addEventListener('click', () => {
      if (!htmlText.trim()) return;
      errorSlot.textContent = '';
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.textContent = 'Converting…';

      void controller
        .run(
          {
            html: htmlText,
            sourceName,
            options: {
              headingStyle,
              bulletListMarker,
              codeBlockStyle,
              preserveLinks,
            },
          },
          convertHtmlToMarkdown
        )
        .then((res) => {
          submitBtn.removeAttribute('aria-busy');
          submitBtn.textContent = 'Convert to Markdown';
          syncSubmitAvailability();

          const snap = controller.getSnapshot();
          if (snap.state === 'error' && snap.error) {
            errorSlot.appendChild(createInlineAlert(snap.error, 'error'));
            return;
          }
          if (!res) return;

          latestResult = res;
          mdCode.textContent = res.markdown;
          const outputFile = new File([res.blob], res.filename, {
            type: 'text/markdown',
          });
          const nf = new Intl.NumberFormat('en-US');

          resultSlot.textContent = '';
          resultSlot.appendChild(
            createMarkdownResultCard({
              title: 'Converted to Markdown',
              summaryText: `${nf.format(res.lineCount)} ${res.lineCount === 1 ? 'line' : 'lines'}`,
              sizeComparison: `${formatFileSize(res.inputBytes)} → ${formatFileSize(res.outputBytes)}`,
              downloadLabel: 'Download .md',
              outputFile,
              currentToolId: 'html-to-markdown',
              handoffToolIds: [
                'markdown-editor',
                'markdown-to-pdf',
                'markdown-to-html',
              ],
              copyConfig: {
                label: 'Copy Markdown',
                text: res.markdown,
                toastMessage: 'Copied Markdown to clipboard',
              },
              onDownload() {
                triggerBlobDownload(res.blob, res.filename);
              },
              onEditAgain() {
                latestResult = null;
                resultSlot.hidden = true;
                settingsBody.hidden = false;
                activeTab = 'html';
                viewSwitch.setValue('html');
                syncTabs();
                sourceArea.focus();
              },
              onStartOver() {
                renderEmptyState();
              },
            })
          );

          settingsBody.hidden = true;
          resultSlot.hidden = false;
          activeTab = 'markdown';
          viewSwitch.setValue('markdown');
          syncTabs();
          statusAnnouncement.textContent = `Converted ${res.filename}.`;
          resultSlot.querySelector<HTMLButtonElement>('[data-result-download]')?.focus();
        });
    });

    actionBar.append(emptyHint, submitBtn);
    settingsBody.append(
      headingControl.element,
      bulletControl.element,
      codeControl.element,
      linksWrap,
      actionBar
    );
    panel.append(errorSlot, settingsBody, resultSlot, statusAnnouncement);
    grid.append(leftCol, panel);
    root.appendChild(grid);

    syncTabs();
    syncSubmitAvailability();
    if (focusTextarea) {
      sourceArea.focus();
    }
  };

  mountGlobalFileDrop({
    label: 'Drop an HTML file to convert',
    onDragChange(active) {
      dropzoneHandle?.setDragActive(active);
    },
    onDropFiles(files) {
      const picked = selectSingleDroppedFile(files, 'HTML to Markdown', 'HTML file');
      if (picked) {
        void acceptHtmlFile(picked);
      }
    },
  });

  renderEmptyState();
  void consumeFileFromHandoff().then((handoffFile) => {
    if (handoffFile) {
      void acceptHtmlFile(handoffFile);
    }
  });
}
