import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import './styles/tokens.css';

import { initHeroEntrance } from './animations/hero-entrance.ts';
import { initInteractions } from './animations/interactions.ts';
import { initLenis } from './animations/lenis.ts';
import { animateFilterTransition, initScrollReveals } from './animations/scroll-reveals.ts';
import { initWorkflowStory } from './animations/workflow-story.ts';
import { mountHomepageDropzone } from './components/dropzone.ts';
import {
  createCropIcon,
  createFileImageIcon,
  createFileMarkdownIcon,
  createFilePdfIcon,
} from './components/icons.ts';
import { mountThemeSwitch } from './components/theme-switch.ts';
import { TOOLS, renderToolRow, type ToolCategory } from './components/tools.ts';

type FilterValue = 'all' | ToolCategory;

const FILTER_OPTIONS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: 'all', label: 'All tools' },
  { value: 'image', label: 'Images' },
  { value: 'pdf', label: 'PDF' },
  { value: 'markdown', label: 'Markdown' },
];

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}

const dropzoneEl = document.querySelector<HTMLElement>('[data-homepage-dropzone]');
if (dropzoneEl) {
  mountHomepageDropzone(dropzoneEl);
}

function mountFloatIcons(): void {
  const slots = document.querySelectorAll<HTMLElement>('[data-float-icon]');
  for (const slot of slots) {
    const kind = slot.dataset['floatIcon'];
    if (kind === 'image') {
      slot.appendChild(createFileImageIcon({ size: 24 }));
    } else if (kind === 'crop') {
      slot.appendChild(createCropIcon({ size: 20 }));
    } else if (kind === 'pdf') {
      slot.appendChild(createFilePdfIcon({ size: 24 }));
    } else if (kind === 'markdown') {
      slot.appendChild(createFileMarkdownIcon({ size: 20 }));
    }
  }
}

mountFloatIcons();

function mountToolDirectory(category: ToolCategory): void {
  const container = document.querySelector<HTMLElement>(`[data-tool-list="${category}"]`);
  if (!container) return;

  container.textContent = '';
  const items = TOOLS.filter((tool) => tool.category === category);
  for (const tool of items) {
    container.appendChild(renderToolRow(tool));
  }
}

mountToolDirectory('image');
mountToolDirectory('pdf');
mountToolDirectory('markdown');

function mountCategoryFilter(): void {
  const container = document.querySelector<HTMLElement>('[data-category-filter]');
  if (!container) return;

  let activeFilter: FilterValue = 'all';
  const buttons = new Map<FilterValue, HTMLButtonElement>();

  const liveRegion = document.createElement('span');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('aria-live', 'polite');

  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-category-section]'));

  function applyFilter(next: FilterValue, announce: boolean): void {
    activeFilter = next;

    for (const [value, btn] of buttons.entries()) {
      const isActive = value === activeFilter;
      btn.setAttribute('aria-pressed', String(isActive));
      btn.className = isActive
        ? 'cursor-pointer rounded-full border border-brand bg-brand px-3.5 py-1.5 font-sans text-sm font-semibold text-brandInk transition-colors active:translate-y-px'
        : 'cursor-pointer rounded-full border border-borderStrong bg-surface px-3.5 py-1.5 font-sans text-sm font-medium text-ink transition-colors hover:bg-recessed active:translate-y-px';
    }

    const visibleSections: HTMLElement[] = [];
    for (const section of sections) {
      const sectionCategory = section.dataset['categorySection'];
      const visible = activeFilter === 'all' || sectionCategory === activeFilter;
      section.hidden = !visible;
      if (visible) {
        visibleSections.push(section);
      }
    }

    if (announce) {
      animateFilterTransition(visibleSections);
      const label = FILTER_OPTIONS.find((opt) => opt.value === activeFilter)?.label ?? 'All tools';
      liveRegion.textContent = `Showing ${label.toLowerCase()}.`;
    }
  }

  for (const option of FILTER_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = option.label;
    btn.addEventListener('click', () => {
      applyFilter(option.value, true);
    });
    buttons.set(option.value, btn);
    container.appendChild(btn);
  }

  container.appendChild(liveRegion);
  applyFilter('all', false);

  const navLinks = document.querySelectorAll<HTMLAnchorElement>('[data-nav-category]');
  for (const link of navLinks) {
    link.addEventListener('click', () => {
      if (activeFilter !== 'all') {
        applyFilter('all', false);
      }
    });
  }
}

mountCategoryFilter();

const cleanupLenis = initLenis();
const cleanupHero = initHeroEntrance();
const cleanupInteractions = initInteractions();
const cleanupWorkflow = initWorkflowStory();
const cleanupReveals = initScrollReveals();

window.addEventListener(
  'pagehide',
  () => {
    cleanupLenis();
    cleanupHero();
    cleanupInteractions();
    cleanupWorkflow();
    cleanupReveals();
  },
  { once: true },
);
