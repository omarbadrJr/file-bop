import {
  createCompressIcon,
  createConvertIcon,
  createCropIcon,
  createImagesToPdfIcon,
  createMergeIcon,
  createPdfToImagesIcon,
  createReorderIcon,
  createResizeIcon,
  createSplitIcon,
} from './icons.ts';

export type ToolCategory = 'image' | 'pdf';

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  formats: string;
  href: string | null;
  icon: () => SVGSVGElement;
}

export const TOOLS: readonly ToolDefinition[] = [
  {
    id: 'crop-image',
    name: 'Crop Image',
    category: 'image',
    description: 'Trim to preset aspect ratios or custom dimensions.',
    formats: 'JPG, PNG, WebP',
    href: null,
    icon: () => createCropIcon({ size: 24 }),
  },
  {
    id: 'resize-image',
    name: 'Resize Image',
    category: 'image',
    description: 'Scale by pixels or percentage while keeping aspect ratio.',
    formats: 'JPG, PNG, WebP',
    href: null,
    icon: () => createResizeIcon({ size: 24 }),
  },
  {
    id: 'convert-image',
    name: 'Convert Image',
    category: 'image',
    description: 'Switch between JPEG, PNG, and WebP locally on your device.',
    formats: 'JPG, PNG, WebP',
    href: null,
    icon: () => createConvertIcon({ size: 24 }),
  },
  {
    id: 'compress-image',
    name: 'Compress Image',
    category: 'image',
    description: 'Reduce file size with adjustable quality and live size comparison.',
    formats: 'JPG, WebP',
    href: null,
    icon: () => createCompressIcon({ size: 24 }),
  },
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    category: 'pdf',
    description: 'Combine multiple PDF documents into one ordered file.',
    formats: 'PDF',
    href: null,
    icon: () => createMergeIcon({ size: 24 }),
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    category: 'pdf',
    description: 'Extract page ranges or split individual pages into a ZIP.',
    formats: 'PDF',
    href: null,
    icon: () => createSplitIcon({ size: 24 }),
  },
  {
    id: 'reorder-pdf',
    name: 'Reorder & Rotate',
    category: 'pdf',
    description: 'Rearrange, rotate, or delete pages with pointer or keyboard.',
    formats: 'PDF',
    href: null,
    icon: () => createReorderIcon({ size: 24 }),
  },
  {
    id: 'pdf-to-images',
    name: 'PDF to Images',
    category: 'pdf',
    description: 'Export PDF pages as PNG or JPEG images in a ZIP.',
    formats: 'PDF',
    href: null,
    icon: () => createPdfToImagesIcon({ size: 24 }),
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    category: 'pdf',
    description: 'Combine JPG, PNG, or WebP images into a single PDF.',
    formats: 'JPG, PNG, WebP',
    href: null,
    icon: () => createImagesToPdfIcon({ size: 24 }),
  },
];

export function getToolsForFileKind(kind: ToolCategory): readonly ToolDefinition[] {
  if (kind === 'image') {
    return TOOLS.filter((tool) => tool.category === 'image' || tool.id === 'images-to-pdf');
  }
  return TOOLS.filter((tool) => tool.category === 'pdf' && tool.id !== 'images-to-pdf');
}

export function renderToolRow(tool: ToolDefinition, compact = false): HTMLElement {
  const isAvailable = tool.href !== null;
  const row = document.createElement(isAvailable ? 'a' : 'div');

  if (isAvailable && row instanceof HTMLAnchorElement && tool.href) {
    row.href = tool.href;
    row.className = compact
      ? 'group flex items-start gap-3 rounded-[10px] border border-transparent px-3 py-2.5 text-ink no-underline transition-colors hover:border-borderSubtle hover:bg-ground'
      : 'group flex items-start gap-3.5 rounded-[10px] border border-transparent p-4 text-ink no-underline transition-colors hover:border-borderSubtle hover:bg-surface';
  } else {
    row.className = compact
      ? 'flex items-start gap-3 rounded-[10px] border border-transparent px-3 py-2.5 text-muted'
      : 'flex items-start gap-3.5 rounded-[10px] border border-transparent p-4 text-muted';
  }

  const iconWrap = document.createElement('span');
  iconWrap.className =
    tool.category === 'image'
      ? 'mt-0.5 shrink-0 text-image'
      : 'mt-0.5 shrink-0 text-pdf';
  if (!isAvailable) {
    iconWrap.classList.add('opacity-75');
  }
  iconWrap.appendChild(tool.icon());

  const body = document.createElement('div');
  body.className = 'min-w-0 flex-1';

  const title = document.createElement('h3');
  title.className = isAvailable
    ? 'font-display text-base font-semibold text-ink'
    : 'font-display text-base font-semibold text-muted';
  title.textContent = tool.name;

  const desc = document.createElement('p');
  desc.className = 'mt-0.5 text-sm text-muted';
  desc.textContent = tool.description;

  body.appendChild(title);
  if (!compact) {
    body.appendChild(desc);
  }

  const meta = document.createElement('span');
  meta.className = compact
    ? 'ml-auto shrink-0 self-center text-xs text-muted'
    : 'hidden shrink-0 self-center text-sm text-muted sm:inline';
  meta.textContent = isAvailable ? tool.formats : 'Coming soon';

  row.append(iconWrap, body, meta);

  if (!isAvailable && !compact) {
    const mobileMeta = document.createElement('span');
    mobileMeta.className = 'mt-1.5 inline-block text-xs text-muted sm:hidden';
    mobileMeta.textContent = 'Coming soon';
    body.appendChild(mobileMeta);
  }

  return row;
}
