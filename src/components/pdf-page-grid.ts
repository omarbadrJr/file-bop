import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PdfPageRotation } from '../operations/pdf/pdf-math.ts';
import {
  destroyPdfJsDocument,
  openPdfJsDocument,
  renderPdfPageThumbnailUrl,
} from '../operations/pdf/pdfjs-client.ts';

export interface PdfPageItem {
  id: string;
  sourcePageNumber: number;
  rotationDelta: PdfPageRotation;
}

export interface PdfPageGridOptions {
  pdfBytes: Uint8Array;
  items: readonly PdfPageItem[];
  selectedIds: ReadonlySet<string>;
  reorderable: boolean;
  onSelectChange: (nextSelectedIds: Set<string>) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  onLoadError?: (message: string) => void;
}

export interface PdfPageGridHandle {
  element: HTMLDivElement;
  update: (items: readonly PdfPageItem[], selectedIds: ReadonlySet<string>) => void;
  dispose: () => void;
}

export function mountPdfPageGrid(
  container: HTMLElement,
  options: PdfPageGridOptions
): PdfPageGridHandle {
  let currentItems = [...options.items];
  let currentSelected = new Set(options.selectedIds);
  let lastAnchorIndex: number | null = null;
  let dragFromIndex: number | null = null;
  let pendingFocusIndex: number | null = null;
  let disposed = false;

  let pdfDoc: PDFDocumentProxy | null = null;
  const thumbnailUrls = new Map<number, string>();
  const thumbImages = new Map<number, HTMLImageElement>();

  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col gap-3';

  const grid = document.createElement('div');
  grid.setAttribute('data-pdf-page-grid', '');
  grid.className = 'grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-4';

  const liveRegion = document.createElement('span');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('role', 'status');

  const getColumnCount = (): number => {
    const children = Array.from(grid.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement
    );
    const first = children[0];
    if (!first) return 1;
    const firstTop = first.getBoundingClientRect().top;
    let count = 0;
    for (const child of children) {
      if (Math.abs(child.getBoundingClientRect().top - firstTop) <= 4) {
        count += 1;
      } else {
        break;
      }
    }
    return Math.max(1, count);
  };

  const toggleSelect = (index: number, shiftKey: boolean): void => {
    const item = currentItems[index];
    if (!item) return;

    const next = new Set(currentSelected);
    if (shiftKey && lastAnchorIndex !== null && lastAnchorIndex < currentItems.length) {
      const start = Math.min(lastAnchorIndex, index);
      const end = Math.max(lastAnchorIndex, index);
      for (let i = start; i <= end; i += 1) {
        const rangeItem = currentItems[i];
        if (rangeItem) next.add(rangeItem.id);
      }
    } else {
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      lastAnchorIndex = index;
    }

    currentSelected = next;
    options.onSelectChange(new Set(next));
  };

  const triggerReorder = (fromIndex: number, toIndex: number): void => {
    if (!options.reorderable || !options.onReorder) return;
    if (toIndex < 0 || toIndex >= currentItems.length || fromIndex === toIndex) return;
    const moved = currentItems[fromIndex];
    pendingFocusIndex = toIndex;
    options.onReorder(fromIndex, toIndex);
    if (moved) {
      liveRegion.textContent = `Page ${moved.sourcePageNumber} moved to position ${toIndex + 1}.`;
    }
  };

  const renderCards = (): void => {
    grid.textContent = '';
    thumbImages.clear();

    currentItems.forEach((item, index) => {
      const isSelected = currentSelected.has(item.id);

      const card = document.createElement('div');
      card.setAttribute('data-pdf-page-card', '');
      card.setAttribute('data-page-number', String(item.sourcePageNumber));
      card.setAttribute('data-page-index', String(index));
      card.setAttribute('role', 'button');
      card.setAttribute('aria-pressed', String(isSelected));
      card.setAttribute(
        'aria-label',
        options.reorderable
          ? `Page ${item.sourcePageNumber}, position ${index + 1} of ${currentItems.length}. Space to select, Alt plus arrow keys to move.`
          : `Page ${item.sourcePageNumber}. Press Space to select.`
      );
      card.tabIndex = 0;
      card.draggable = options.reorderable;
      card.className = isSelected
        ? 'group flex cursor-pointer flex-col overflow-hidden rounded-[10px] border-2 border-brand bg-surface transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2'
        : 'group flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-borderSubtle bg-surface transition-colors hover:border-borderStrong focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2';

      const thumbWell = document.createElement('div');
      thumbWell.className =
        'flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-surface p-2';

      const thumbUrl = thumbnailUrls.get(item.sourcePageNumber);
      const img = document.createElement('img');
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      img.className = 'max-h-full max-w-full object-contain transition-transform duration-150';
      if (item.rotationDelta !== 0) {
        img.style.transform = `rotate(${item.rotationDelta}deg)`;
      }
      if (thumbUrl) {
        img.src = thumbUrl;
      } else {
        img.hidden = true;
      }
      thumbImages.set(item.sourcePageNumber, img);

      const placeholder = document.createElement('span');
      placeholder.className = 'font-mono text-xs tabular-nums text-muted';
      placeholder.textContent = `Page ${item.sourcePageNumber}`;
      placeholder.hidden = Boolean(thumbUrl);

      thumbWell.append(img, placeholder);

      const caption = document.createElement('div');
      caption.className = isSelected
        ? 'flex items-center justify-between border-t border-borderSubtle bg-brandSoft px-2.5 py-1.5 font-mono text-[0.8125rem] font-semibold tabular-nums text-brand'
        : 'flex items-center justify-between border-t border-borderSubtle bg-surface px-2.5 py-1.5 font-mono text-[0.8125rem] tabular-nums text-muted';

      const numSpan = document.createElement('span');
      numSpan.textContent = String(index + 1);
      caption.appendChild(numSpan);

      if (item.sourcePageNumber !== index + 1 || item.rotationDelta !== 0) {
        const badge = document.createElement('span');
        badge.className = 'text-xs';
        badge.textContent =
          item.rotationDelta !== 0 ? `${item.rotationDelta}°` : `orig ${item.sourcePageNumber}`;
        caption.appendChild(badge);
      }

      card.append(thumbWell, caption);

      card.addEventListener('click', (event) => {
        toggleSelect(index, event.shiftKey);
      });

      card.addEventListener('keydown', (event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          toggleSelect(index, event.shiftKey);
          return;
        }
        if (options.reorderable && event.altKey) {
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            triggerReorder(index, index - 1);
          } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            triggerReorder(index, index + 1);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            const cols = getColumnCount();
            triggerReorder(index, index - cols);
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            const cols = getColumnCount();
            triggerReorder(index, index + cols);
          }
        }
      });

      if (options.reorderable) {
        card.addEventListener('dragstart', (event) => {
          dragFromIndex = index;
          card.style.boxShadow = 'var(--shadow-float)';
          grid.classList.add('select-none');
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
          }
        });

        card.addEventListener('dragend', () => {
          dragFromIndex = null;
          card.style.boxShadow = '';
          grid.classList.remove('select-none');
        });

        card.addEventListener('dragover', (event) => {
          if (dragFromIndex === null) return;
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
        });

        card.addEventListener('drop', (event) => {
          if (dragFromIndex === null) return;
          event.preventDefault();
          event.stopPropagation();
          const from = dragFromIndex;
          dragFromIndex = null;
          card.style.boxShadow = '';
          grid.classList.remove('select-none');
          triggerReorder(from, index);
        });
      }

      grid.appendChild(card);
    });

    if (pendingFocusIndex !== null) {
      const target = grid.children.item(pendingFocusIndex);
      pendingFocusIndex = null;
      if (target instanceof HTMLElement) {
        target.focus();
      }
    }
  };

  const renderThumbnailsAsync = async (): Promise<void> => {
    try {
      const opened = await openPdfJsDocument(options.pdfBytes);
      if (disposed) {
        await destroyPdfJsDocument(opened);
        return;
      }
      pdfDoc = opened;

      const uniquePages = Array.from(
        new Set(currentItems.map((item) => item.sourcePageNumber))
      ).sort((a, b) => a - b);

      for (const pageNum of uniquePages) {
        if (disposed) break;
        if (thumbnailUrls.has(pageNum)) continue;

        const thumb = await renderPdfPageThumbnailUrl(opened, pageNum, 280);
        if (disposed) {
          URL.revokeObjectURL(thumb.url);
          break;
        }

        thumbnailUrls.set(pageNum, thumb.url);
        const img = thumbImages.get(pageNum);
        if (img) {
          img.src = thumb.url;
          img.hidden = false;
          const placeholder = img.nextElementSibling;
          if (placeholder instanceof HTMLElement) {
            placeholder.hidden = true;
          }
        }
      }
    } catch (error: unknown) {
      if (disposed) return;
      const msg =
        error instanceof Error && error.message
          ? error.message
          : 'Could not render PDF page previews.';
      options.onLoadError?.(msg);
    }
  };

  renderCards();
  wrapper.append(grid, liveRegion);
  container.appendChild(wrapper);
  void renderThumbnailsAsync();

  return {
    element: wrapper,
    update(items, selectedIds): void {
      currentItems = [...items];
      currentSelected = new Set(selectedIds);
      renderCards();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (pdfDoc) {
        const docToDestroy = pdfDoc;
        pdfDoc = null;
        void destroyPdfJsDocument(docToDestroy);
      }
      for (const url of thumbnailUrls.values()) {
        URL.revokeObjectURL(url);
      }
      thumbnailUrls.clear();
      thumbImages.clear();
      wrapper.remove();
    },
  };
}
