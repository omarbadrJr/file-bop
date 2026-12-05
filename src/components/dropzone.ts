import { prefersReducedMotion } from '../animations/animation-config.ts';
import { animateDropzoneTransition } from '../animations/scroll-reveals.ts';
import { clearFileHandoff, stageFileForToolHandoff } from '../utils/file-handoff.ts';
import { formatFileSize } from '../utils/format-size.ts';
import { mountGlobalFileDrop } from './global-drop.ts';
import {
  createAlertIcon,
  createDropzoneIcon,
  createFileImageIcon,
  createFileMarkdownIcon,
  createFilePdfIcon,
} from './icons.ts';
import { getToolsForFileKind, renderToolRow, type DroppedFileKind } from './tools.ts';

const SUPPORTED_MIME: Readonly<Record<string, DroppedFileKind>> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'application/pdf': 'pdf',
  'text/markdown': 'markdown',
  'text/x-markdown': 'markdown',
  'text/html': 'html',
};

const SUPPORTED_EXT: Readonly<Record<string, DroppedFileKind>> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  pdf: 'pdf',
  md: 'markdown',
  markdown: 'markdown',
  html: 'html',
  htm: 'html',
};

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0 || dot === filename.length - 1) {
    return '';
  }
  return filename.slice(dot + 1).toLowerCase();
}

function detectFileKind(file: File): DroppedFileKind | null {
  const byMime = SUPPORTED_MIME[file.type.toLowerCase()];
  if (byMime) {
    return byMime;
  }
  const ext = getExtension(file.name);
  return SUPPORTED_EXT[ext] ?? null;
}

export function mountHomepageDropzone(container: HTMLElement): () => void {
  container.textContent = '';
  void clearFileHandoff();

  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-4';

  const stack = document.createElement('div');
  stack.className = 'dropzone-stage';

  const statusRegion = document.createElement('p');
  statusRegion.className = 'sr-only';
  statusRegion.setAttribute('aria-live', 'polite');

  const alertSlot = document.createElement('div');

  const privacyNote = document.createElement('p');
  privacyNote.className = 'text-center text-sm text-muted';
  privacyNote.textContent = 'Processed on your device. Never uploaded.';

  let activeLabel: HTMLLabelElement | null = null;
  let hasEmptyError = false;

  function clearAlert(): void {
    alertSlot.textContent = '';
  }

  function showError(message: string): void {
    alertSlot.textContent = '';
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.className = 'flex items-start gap-2.5 rounded-[10px] bg-errorBg p-3 text-sm text-error';

    const icon = createAlertIcon({ size: 20, className: 'mt-0.5 shrink-0' });
    const text = document.createElement('span');
    text.textContent = message;

    box.append(icon, text);
    alertSlot.appendChild(box);
  }

  function renderEmptyState(hasError = false): void {
    stack.textContent = '';
    stack.removeAttribute('data-drag-over');
    stack.removeAttribute('data-dropped');
    hasEmptyError = hasError;

    const label = document.createElement('label');
    activeLabel = label;
    label.className = [
      'dropzone-surface flex min-h-[240px] sm:min-h-[300px] w-full cursor-pointer flex-col items-center justify-center rounded-[18px] border-2 border-dashed bg-surface px-6 py-10 sm:px-10 sm:py-12 text-center',
      hasError ? 'border-error' : 'border-borderStrong hover:border-brand',
    ].join(' ');

    const input = document.createElement('input');
    input.type = 'file';
    input.accept =
      'image/jpeg,image/png,image/webp,application/pdf,text/markdown,text/html,.jpg,.jpeg,.png,.webp,.pdf,.md,.markdown,.html,.htm';
    input.className = 'sr-only';

    const glyph = createDropzoneIcon({ size: 24, className: 'mb-4 text-brand' });

    const title = document.createElement('span');
    title.className = 'font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-ink';
    title.textContent = 'Drop an image, PDF, or Markdown';

    const cta = document.createElement('span');
    cta.setAttribute('data-anim', 'hero-cta');
    cta.setAttribute('data-magnetic', '');
    cta.className =
      'mt-5 inline-flex h-11 items-center justify-center rounded-[10px] bg-brand px-6 font-sans text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover active:translate-y-px';
    cta.textContent = 'Choose a file';

    const formats = document.createElement('div');
    formats.className = 'mt-6 flex flex-wrap items-center justify-center gap-2';

    const formatChips: Array<{ text: string; classes: string }> = [
      {
        text: 'JPG, PNG, WebP',
        classes: 'rounded-full bg-imageBg px-3 py-1 text-xs font-semibold text-image',
      },
      {
        text: 'PDF',
        classes: 'rounded-full bg-pdfBg px-3 py-1 text-xs font-semibold text-pdf',
      },
      {
        text: 'MD, HTML',
        classes: 'rounded-full bg-markdownBg px-3 py-1 text-xs font-semibold text-markdown',
      },
    ];

    for (const chip of formatChips) {
      const span = document.createElement('span');
      span.setAttribute('data-anim', 'hero-chip');
      span.className = chip.classes;
      span.textContent = chip.text;
      formats.appendChild(span);
    }

    input.addEventListener('change', () => {
      const selected = input.files?.[0];
      if (selected) {
        handleFile(selected);
      }
      input.value = '';
    });

    label.append(input, glyph, title, cta, formats);
    stack.appendChild(label);
  }

  function renderMatchedState(file: File, kind: DroppedFileKind): void {
    stack.textContent = '';
    stack.removeAttribute('data-drag-over');
    stack.removeAttribute('data-dropped');
    activeLabel = null;
    clearAlert();

    const panel = document.createElement('div');
    panel.className =
      'dropzone-surface rounded-[18px] border border-borderSubtle bg-surface p-6 text-left';

    const fileHeader = document.createElement('div');
    fileHeader.className = 'flex items-center gap-3 border-b border-borderSubtle pb-3.5';

    const kindBadge = document.createElement('span');
    kindBadge.className =
      kind === 'image'
        ? 'shrink-0 text-image'
        : kind === 'pdf'
          ? 'shrink-0 text-pdf'
          : 'shrink-0 text-markdown';
    kindBadge.appendChild(
      kind === 'image'
        ? createFileImageIcon({ size: 24 })
        : kind === 'pdf'
          ? createFilePdfIcon({ size: 24 })
          : createFileMarkdownIcon({ size: 24 }),
    );

    const fileMeta = document.createElement('div');
    fileMeta.className = 'min-w-0 flex-1';

    const fileName = document.createElement('p');
    fileName.className = 'm-0 truncate text-sm font-semibold text-ink';
    fileName.title = file.name;
    fileName.textContent = file.name;

    const fileDetails = document.createElement('p');
    fileDetails.className = 'm-0 mt-0.5 flex items-center gap-2 text-xs text-muted';

    const kindText = document.createElement('span');
    kindText.textContent =
      kind === 'image' ? 'Image' : kind === 'pdf' ? 'PDF' : kind === 'html' ? 'HTML' : 'Markdown';

    const sizeText = document.createElement('span');
    sizeText.className = 'font-mono tabular-nums';
    sizeText.textContent = formatFileSize(file.size);

    fileDetails.append(kindText, sizeText);
    fileMeta.append(fileName, fileDetails);
    fileHeader.append(kindBadge, fileMeta);

    const toolsHeading = document.createElement('p');
    toolsHeading.className = 'm-0 mt-3.5 text-sm font-medium text-ink';
    toolsHeading.textContent =
      kind === 'image'
        ? 'Matching image tools'
        : kind === 'pdf'
          ? 'Matching PDF tools'
          : 'Matching Markdown tools';

    const list = document.createElement('div');
    list.className = 'mt-2 flex flex-col gap-1';

    const matchingTools = getToolsForFileKind(kind);
    for (const tool of matchingTools) {
      const row = renderToolRow(tool, true);
      if (row instanceof HTMLAnchorElement && tool.href) {
        const targetHref = tool.href;
        row.addEventListener('click', (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
            return;
          }
          event.preventDefault();
          void stageFileForToolHandoff(file).finally(() => {
            window.location.href = targetHref;
          });
        });
      }
      list.appendChild(row);
    }

    const actions = document.createElement('div');
    actions.className = 'mt-4 pt-3 border-t border-borderSubtle';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className =
      'inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-borderStrong bg-surface px-4 font-sans text-sm font-medium text-ink transition-colors hover:bg-recessed active:translate-y-px';
    resetBtn.textContent = 'Choose a different file';
    resetBtn.addEventListener('click', () => {
      void clearFileHandoff();
      renderEmptyState(false);
      statusRegion.textContent = 'File cleared. Ready to choose another file.';
      stack.querySelector<HTMLInputElement>('input[type="file"]')?.focus();
    });

    actions.appendChild(resetBtn);
    panel.append(fileHeader, toolsHeading, list, actions);
    stack.appendChild(panel);
    animateDropzoneTransition(panel);

    statusRegion.textContent = `${file.name} selected. Showing ${matchingTools.length} matching tools.`;
  }

  function handleFile(file: File): void {
    const kind = detectFileKind(file);
    if (!kind) {
      const ext = getExtension(file.name);
      const extLabel = ext ? `.${ext}` : 'these';
      renderEmptyState(true);
      showError(
        `FileBop doesn't open ${extLabel} files yet. Supported formats: JPG, PNG, WebP, PDF, MD and HTML.`,
      );
      return;
    }

    renderMatchedState(file, kind);
  }

  const cleanupGlobalDrop = mountGlobalFileDrop({
    label: 'Drop anywhere to open file',
    onDragChange(active) {
      if (active) {
        stack.setAttribute('data-drag-over', 'true');
        if (activeLabel) {
          activeLabel.classList.remove(
            'border-dashed',
            'border-borderStrong',
            'border-error',
            'bg-surface',
          );
          activeLabel.classList.add('border-solid', 'border-brand', 'bg-brandSoft');
        }
      } else {
        stack.removeAttribute('data-drag-over');
        if (activeLabel) {
          activeLabel.classList.remove('border-solid', 'border-brand', 'bg-brandSoft');
          activeLabel.classList.add(
            'border-dashed',
            hasEmptyError ? 'border-error' : 'border-borderStrong',
            'bg-surface',
          );
        }
      }
    },
    onDrop(dropped) {
      const rect = container.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        container.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'center',
        });
      }

      if (activeLabel) {
        stack.setAttribute('data-dropped', 'true');
        window.setTimeout(() => {
          stack.removeAttribute('data-dropped');
          handleFile(dropped);
        }, 120);
      } else {
        handleFile(dropped);
      }
    },
  });

  renderEmptyState(false);
  wrapper.append(stack, alertSlot, privacyNote, statusRegion);
  container.appendChild(wrapper);

  return cleanupGlobalDrop;
}
