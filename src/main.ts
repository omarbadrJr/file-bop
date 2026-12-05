import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import './styles/tokens.css';

import { mountHomepageDropzone } from './components/dropzone.ts';
import { mountThemeSwitch } from './components/theme-switch.ts';
import { TOOLS, renderToolRow, type ToolCategory } from './components/tools.ts';

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}

const dropzoneEl = document.querySelector<HTMLElement>('[data-homepage-dropzone]');
if (dropzoneEl) {
  mountHomepageDropzone(dropzoneEl);
}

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
