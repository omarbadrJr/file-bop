import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import '../styles/tokens.css';

import { mountGlobalFileDrop } from '../components/global-drop.ts';
import { createDropzoneIcon } from '../components/icons.ts';
import {
  mountOperationAnimation,
  type OperationAnimationHandle,
} from '../components/operation-animation.ts';
import { mountThemeSwitch } from '../components/theme-switch.ts';
import {
  compressImage,
  type CompressImageFormat,
  type CompressImageInput,
  type CompressImageResult,
} from '../operations/image/compression.ts';
import { triggerBlobDownload } from '../operations/shared/download.ts';
import { validateFileType } from '../operations/shared/file-validation.ts';
import { OperationController } from '../operations/shared/operation-controller.ts';
import { consumeFileFromHandoff } from '../utils/file-handoff.ts';
import { formatFileSize } from '../utils/format-size.ts';

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}

const appRoot = document.querySelector<HTMLElement>('[data-compress-app]');
if (appRoot) {
  mountCompressApp(appRoot);
}

function mountCompressApp(root: HTMLElement): void {
  const controller = new OperationController<CompressImageInput, CompressImageResult>();

  let selectedFile: File | null = null;
  let sourcePreviewUrl: string | null = null;
  let outputPreviewUrl: string | null = null;
  let latestResult: CompressImageResult | null = null;
  let outputFormat: CompressImageFormat = 'image/jpeg';
  let qualityPercent = 80;
  let backgroundColor = '#FFFFFF';
  let animHandle: OperationAnimationHandle | null = null;
  let activeDropLabel: HTMLLabelElement | null = null;

  const revokeSourceUrl = (): void => {
    if (sourcePreviewUrl) {
      URL.revokeObjectURL(sourcePreviewUrl);
      sourcePreviewUrl = null;
    }
  };

  const revokeOutputUrl = (): void => {
    if (outputPreviewUrl) {
      URL.revokeObjectURL(outputPreviewUrl);
      outputPreviewUrl = null;
    }
  };

  const cleanupAnimation = (): void => {
    if (animHandle) {
      animHandle.dispose();
      animHandle = null;
    }
  };

  const acceptImageFile = (file: File | undefined): void => {
    if (!file) return;
    const check = validateFileType(file, ALLOWED_MIMES, ALLOWED_EXTS);
    if (!check.ok) {
      renderEmptyState(check.message);
      return;
    }
    revokeSourceUrl();
    revokeOutputUrl();
    latestResult = null;
    controller.reset();
    selectedFile = file;
    sourcePreviewUrl = URL.createObjectURL(file);
    renderWorkbench();
  };

  const renderEmptyState = (errorMessage?: string): void => {
    cleanupAnimation();
    revokeSourceUrl();
    revokeOutputUrl();
    selectedFile = null;
    latestResult = null;
    controller.reset();
    root.textContent = '';

    const wrap = document.createElement('div');
    wrap.className = 'max-w-[720px]';

    const dropLabel = document.createElement('label');
    activeDropLabel = dropLabel;
    dropLabel.setAttribute('data-compress-dropzone', '');
    dropLabel.className =
      'flex min-h-[240px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[14px] border-2 border-dashed border-borderStrong bg-surface p-8 text-center transition-colors hover:border-brand focus-within:border-brand focus-within:bg-brandSoft';

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
    input.setAttribute('data-compress-input', '');
    input.className = 'sr-only';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'text-brand';
    iconWrap.appendChild(createDropzoneIcon({ size: 24 }));

    const heading = document.createElement('p');
    heading.className = 'font-display text-lg font-semibold text-ink';
    heading.textContent = 'Drop an image here';

    const cta = document.createElement('span');
    cta.className =
      'inline-flex items-center rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-brandInk';
    cta.textContent = 'Choose an image';

    const formats = document.createElement('p');
    formats.className = 'text-sm text-muted';
    formats.textContent = 'JPG, PNG, or WebP';

    dropLabel.append(input, iconWrap, heading, cta, formats);

    const privacy = document.createElement('p');
    privacy.className = 'mt-3 text-sm text-muted';
    privacy.textContent = 'Processed on your device. Never uploaded.';

    wrap.append(dropLabel, privacy);

    if (errorMessage) {
      const alert = document.createElement('div');
      alert.setAttribute('role', 'alert');
      alert.className = 'mt-3 rounded-[10px] bg-errorBg p-3 text-sm text-error';
      alert.textContent = errorMessage;
      wrap.appendChild(alert);
    }

    input.addEventListener('change', () => {
      acceptImageFile(input.files?.[0]);
      input.value = '';
    });

    root.appendChild(wrap);
  };

  const renderWorkbench = (): void => {
    if (!selectedFile || !sourcePreviewUrl) return;
    activeDropLabel = null;
    cleanupAnimation();
    root.textContent = '';

    const file = selectedFile;

    const grid = document.createElement('div');
    grid.className = 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]';

    // Left column: recessed preview mat + 3D operation stage
    const leftCol = document.createElement('div');
    leftCol.className = 'flex min-w-0 flex-col gap-4';

    const stageHost = document.createElement('div');
    stageHost.setAttribute('data-compress-stage-host', '');

    const previewMat = document.createElement('div');
    previewMat.className =
      'flex flex-col gap-3 rounded-[10px] border border-borderSubtle bg-recessed p-4';

    const fileMetaRow = document.createElement('div');
    fileMetaRow.className = 'flex flex-wrap items-center justify-between gap-2 text-sm';

    const fileNameEl = document.createElement('span');
    fileNameEl.className = 'min-w-0 truncate font-medium text-ink';
    fileNameEl.title = file.name;
    fileNameEl.textContent = file.name;

    const fileStatsEl = document.createElement('div');
    fileStatsEl.setAttribute('data-compress-file-stats', '');
    fileStatsEl.className = 'flex items-center gap-2.5 font-mono text-[0.8125rem] tabular-nums text-muted';

    const dimsEl = document.createElement('span');
    dimsEl.hidden = true;

    const sizeEl = document.createElement('span');
    sizeEl.textContent = formatFileSize(file.size);

    fileStatsEl.append(dimsEl, sizeEl);

    fileMetaRow.append(fileNameEl, fileStatsEl);

    const imgWrap = document.createElement('div');
    imgWrap.className =
      'flex min-h-[220px] max-h-[420px] items-center justify-center overflow-hidden rounded-[6px] bg-surface p-2';

    const previewImg = document.createElement('img');
    previewImg.setAttribute('data-compress-preview-img', '');
    previewImg.src = outputPreviewUrl ?? sourcePreviewUrl;
    previewImg.alt = `Preview of ${file.name}`;
    previewImg.className = 'max-h-[400px] max-w-full object-contain';
    previewImg.addEventListener('load', () => {
      if (previewImg.naturalWidth > 0 && previewImg.naturalHeight > 0) {
        dimsEl.textContent = `${previewImg.naturalWidth} × ${previewImg.naturalHeight}`;
        dimsEl.hidden = false;
      }
    });

    imgWrap.appendChild(previewImg);
    previewMat.append(fileMetaRow, imgWrap);
    leftCol.append(stageHost, previewMat);

    // Right column: Settings panel OR Result card
    const rightCol = document.createElement('aside');
    rightCol.setAttribute('data-compress-panel', '');
    rightCol.className =
      'flex flex-col gap-5 rounded-[10px] border border-borderSubtle bg-surface p-5';

    const renderSettingsPanel = (): void => {
      rightCol.textContent = '';
      rightCol.removeAttribute('data-compress-result');

      // Output format segmented control
      const formatFieldset = document.createElement('fieldset');
      formatFieldset.className = 'flex flex-col gap-2 border-0 p-0';

      const formatLegend = document.createElement('legend');
      formatLegend.className = 'text-sm font-medium text-ink';
      formatLegend.textContent = 'Output format';

      const formatTrack = document.createElement('div');
      formatTrack.className = 'grid grid-cols-2 gap-1 rounded-[10px] bg-recessed p-1';

      const bgSection = document.createElement('div');

      const updateFormatUI = (): void => {
        bgSection.hidden = outputFormat !== 'image/jpeg';
        for (const label of Array.from(formatTrack.querySelectorAll<HTMLLabelElement>('label'))) {
          const isSelected = label.dataset['format'] === outputFormat;
          label.className = isSelected
            ? 'cursor-pointer rounded-[6px] bg-surface py-1.5 text-center text-sm font-semibold text-ink'
            : 'cursor-pointer rounded-[6px] py-1.5 text-center text-sm font-medium text-muted hover:text-ink';
        }
      };

      const formats: ReadonlyArray<{ value: CompressImageFormat; label: string }> = [
        { value: 'image/jpeg', label: 'JPEG' },
        { value: 'image/webp', label: 'WebP' },
      ];

      for (const opt of formats) {
        const label = document.createElement('label');
        label.dataset['format'] = opt.value;

        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'compress-format';
        radio.value = opt.value;
        radio.checked = outputFormat === opt.value;
        radio.className = 'sr-only';
        radio.addEventListener('change', () => {
          outputFormat = opt.value;
          updateFormatUI();
        });

        label.append(radio, document.createTextNode(opt.label));
        formatTrack.appendChild(label);
      }

      formatFieldset.append(formatLegend, formatTrack);

      // Quality slider + synced numeric field
      const qualityGroup = document.createElement('div');
      qualityGroup.className = 'flex flex-col gap-2';

      const qualityHeader = document.createElement('div');
      qualityHeader.className = 'flex items-center justify-between gap-2';

      const qualityLabel = document.createElement('label');
      qualityLabel.htmlFor = 'compress-quality-range';
      qualityLabel.className = 'text-sm font-medium text-ink';
      qualityLabel.textContent = 'Quality';

      const qualityNumberWrap = document.createElement('div');
      qualityNumberWrap.className = 'flex items-center gap-1';

      const qualityNumber = document.createElement('input');
      qualityNumber.type = 'number';
      qualityNumber.inputMode = 'numeric';
      qualityNumber.min = '10';
      qualityNumber.max = '95';
      qualityNumber.value = String(qualityPercent);
      qualityNumber.setAttribute('aria-label', 'Quality percentage');
      qualityNumber.className =
        'w-16 rounded-[6px] border border-borderStrong bg-ground px-2 py-1 text-right font-mono text-[0.8125rem] tabular-nums text-ink';

      const pctUnit = document.createElement('span');
      pctUnit.className = 'font-mono text-[0.8125rem] text-muted';
      pctUnit.textContent = '%';

      qualityNumberWrap.append(qualityNumber, pctUnit);
      qualityHeader.append(qualityLabel, qualityNumberWrap);

      const qualityRange = document.createElement('input');
      qualityRange.id = 'compress-quality-range';
      qualityRange.type = 'range';
      qualityRange.min = '10';
      qualityRange.max = '95';
      qualityRange.step = '1';
      qualityRange.value = String(qualityPercent);
      qualityRange.className = 'w-full accent-brand';

      const qualityHelp = document.createElement('p');
      qualityHelp.id = 'compress-quality-help';
      qualityHelp.className = 'text-sm text-muted';
      qualityHelp.textContent = 'Lower quality produces smaller files; exact output size depends on image detail.';
      qualityRange.setAttribute('aria-describedby', qualityHelp.id);

      qualityRange.addEventListener('input', () => {
        qualityPercent = Number(qualityRange.value);
        qualityNumber.value = String(qualityPercent);
      });

      qualityNumber.addEventListener('change', () => {
        const parsed = Math.min(95, Math.max(10, Math.round(Number(qualityNumber.value) || 80)));
        qualityPercent = parsed;
        qualityNumber.value = String(parsed);
        qualityRange.value = String(parsed);
      });

      qualityGroup.append(qualityHeader, qualityRange, qualityHelp);

      // JPEG background fill for transparent inputs
      bgSection.className = 'flex flex-col gap-2';

      const bgLabel = document.createElement('label');
      bgLabel.htmlFor = 'compress-bg-color';
      bgLabel.className = 'text-sm font-medium text-ink';
      bgLabel.textContent = 'Background color (for transparent PNGs)';

      const bgRow = document.createElement('div');
      bgRow.className = 'flex items-center gap-2';

      const bgPicker = document.createElement('input');
      bgPicker.id = 'compress-bg-color';
      bgPicker.type = 'color';
      bgPicker.value = backgroundColor;
      bgPicker.className = 'h-9 w-11 cursor-pointer rounded-[6px] border border-borderStrong bg-ground p-0.5';

      const bgHex = document.createElement('input');
      bgHex.type = 'text';
      bgHex.value = backgroundColor;
      bgHex.setAttribute('aria-label', 'Background hex color');
      bgHex.className =
        'w-28 rounded-[6px] border border-borderStrong bg-ground px-2.5 py-1.5 font-mono text-[0.8125rem] text-ink';

      bgPicker.addEventListener('input', () => {
        backgroundColor = bgPicker.value.toUpperCase();
        bgHex.value = backgroundColor;
      });
      bgHex.addEventListener('change', () => {
        const raw = bgHex.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
          backgroundColor = raw.toUpperCase();
          bgPicker.value = backgroundColor;
        } else {
          bgHex.value = backgroundColor;
        }
      });

      bgRow.append(bgPicker, bgHex);
      bgSection.append(bgLabel, bgRow);

      // Actions
      const actions = document.createElement('div');
      actions.className = 'flex flex-col gap-2 pt-2';

      const compressBtn = document.createElement('button');
      compressBtn.type = 'button';
      compressBtn.setAttribute('data-compress-submit', '');
      compressBtn.className =
        'w-full cursor-pointer rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover disabled:cursor-not-allowed disabled:opacity-60';
      compressBtn.textContent = 'Compress image';

      const startOverBtn = document.createElement('button');
      startOverBtn.type = 'button';
      startOverBtn.setAttribute('data-compress-start-over', '');
      startOverBtn.className =
        'w-full cursor-pointer rounded-[10px] border border-borderStrong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-recessed';
      startOverBtn.textContent = 'Choose a different file';

      compressBtn.addEventListener('click', () => {
        if (!selectedFile) return;
        compressBtn.disabled = true;
        compressBtn.textContent = 'Processing…';

        void controller
          .run(
            {
              file: selectedFile,
              format: outputFormat,
              quality: qualityPercent / 100,
              backgroundColor,
            },
            compressImage
          )
          .then((result) => {
            if (!result) {
              compressBtn.disabled = false;
              compressBtn.textContent = 'Compress image';
              return;
            }
            latestResult = result;
            revokeOutputUrl();
            outputPreviewUrl = URL.createObjectURL(result.blob);
            previewImg.src = outputPreviewUrl;
            renderResultCard(result);
          });
      });

      startOverBtn.addEventListener('click', () => {
        renderEmptyState();
      });

      actions.append(compressBtn, startOverBtn);
      rightCol.append(formatFieldset, qualityGroup, bgSection, actions);
      updateFormatUI();
    };

    const renderResultCard = (result: CompressImageResult): void => {
      rightCol.textContent = '';
      rightCol.setAttribute('data-compress-result', '');

      const title = document.createElement('h2');
      title.className = 'font-display text-[1.375rem] font-semibold leading-[1.25] tracking-[-0.015em] text-ink';
      title.textContent = 'Compressed';

      const sizeReadout = document.createElement('p');
      sizeReadout.setAttribute('data-compress-size-comparison', '');
      sizeReadout.className = 'font-mono text-[0.8125rem] tabular-nums text-ink';
      sizeReadout.textContent = `${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)}`;

      const deltaNote = document.createElement('p');
      deltaNote.setAttribute('data-compress-savings', '');
      if (result.compressedBytes < result.originalBytes) {
        deltaNote.className = 'font-mono text-[0.8125rem] font-semibold tabular-nums text-success';
        deltaNote.textContent = `−${result.savingsPercent}%`;
      } else {
        deltaNote.className = 'text-sm text-muted';
        deltaNote.textContent = 'The output is larger than the original. Try a lower quality.';
      }

      const extLabel = result.mimeType === 'image/webp' ? 'WebP' : 'JPG';

      const actions = document.createElement('div');
      actions.className = 'flex flex-col gap-2 pt-2';

      const downloadBtn = document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.setAttribute('data-compress-download', '');
      downloadBtn.className =
        'w-full cursor-pointer rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover';
      downloadBtn.textContent = `Download ${extLabel}`;
      downloadBtn.addEventListener('click', () => {
        triggerBlobDownload(result.blob, result.filename);
      });

      const editAgainBtn = document.createElement('button');
      editAgainBtn.type = 'button';
      editAgainBtn.setAttribute('data-compress-edit-again', '');
      editAgainBtn.className =
        'w-full cursor-pointer rounded-[10px] border border-borderStrong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-recessed';
      editAgainBtn.textContent = 'Edit again';
      editAgainBtn.addEventListener('click', () => {
        revokeOutputUrl();
        latestResult = null;
        if (sourcePreviewUrl) {
          previewImg.src = sourcePreviewUrl;
        }
        controller.reset();
        renderSettingsPanel();
      });

      const startOverBtn = document.createElement('button');
      startOverBtn.type = 'button';
      startOverBtn.setAttribute('data-compress-reset', '');
      startOverBtn.className =
        'w-full cursor-pointer rounded-[10px] px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-recessed hover:text-ink';
      startOverBtn.textContent = 'Start over';
      startOverBtn.addEventListener('click', () => {
        renderEmptyState();
      });

      actions.append(downloadBtn, editAgainBtn, startOverBtn);
      rightCol.append(title, sizeReadout, deltaNote, actions);
    };

    if (latestResult) {
      renderResultCard(latestResult);
    } else {
      renderSettingsPanel();
    }

    grid.append(leftCol, rightCol);
    root.appendChild(grid);

    animHandle = mountOperationAnimation(stageHost, {
      controller,
      scene: 'compression',
      persistentStage: true,
    });
  };

  const cleanupGlobalDrop = mountGlobalFileDrop({
    label: 'Drop image anywhere to compress',
    onDragChange(active) {
      if (!activeDropLabel) return;
      if (active) {
        activeDropLabel.classList.remove('border-dashed', 'border-borderStrong', 'bg-surface');
        activeDropLabel.classList.add('border-solid', 'border-brand', 'bg-brandSoft');
      } else {
        activeDropLabel.classList.remove('border-solid', 'border-brand', 'bg-brandSoft');
        activeDropLabel.classList.add('border-dashed', 'border-borderStrong', 'bg-surface');
      }
    },
    onDrop(file) {
      acceptImageFile(file);
    },
  });

  renderEmptyState();

  void consumeFileFromHandoff().then((handoffFile) => {
    if (handoffFile) {
      acceptImageFile(handoffFile);
    }
  });

  window.addEventListener(
    'pagehide',
    () => {
      cleanupGlobalDrop();
      cleanupAnimation();
      revokeSourceUrl();
      revokeOutputUrl();
    },
    { once: true }
  );
}
