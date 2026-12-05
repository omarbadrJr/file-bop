import { createMonitorIcon, createMoonIcon, createSunIcon } from './icons.ts';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'filebop-theme';

interface ThemeOption {
  mode: ThemeMode;
  label: string;
  icon: () => SVGSVGElement;
}

const OPTIONS: readonly ThemeOption[] = [
  { mode: 'system', label: 'System theme', icon: () => createMonitorIcon({ size: 20 }) },
  { mode: 'light', label: 'Light theme', icon: () => createSunIcon({ size: 20 }) },
  { mode: 'dark', label: 'Dark theme', icon: () => createMoonIcon({ size: 20 }) },
];

function getSavedTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return 'system';
}

function applyTheme(mode: ThemeMode): void {
  const root = document.documentElement;
  if (mode === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', mode);
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function mountThemeSwitch(container: HTMLElement): void {
  let current = getSavedTheme();
  applyTheme(current);

  container.textContent = '';

  const group = document.createElement('div');
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Color theme');
  group.className = 'inline-flex items-center gap-0.5 rounded-full bg-recessed p-1';

  const liveRegion = document.createElement('span');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('aria-live', 'polite');

  const buttons: HTMLButtonElement[] = [];

  function syncButtons(announce: boolean): void {
    buttons.forEach((btn, idx) => {
      const option = OPTIONS[idx];
      if (!option) return;
      const isSelected = option.mode === current;
      btn.setAttribute('aria-checked', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
      if (isSelected) {
        btn.className =
          'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-surface text-ink transition-colors';
      } else {
        btn.className =
          'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted transition-colors hover:text-ink';
      }
    });

    if (announce) {
      const active = OPTIONS.find((opt) => opt.mode === current);
      if (active) {
        liveRegion.textContent = `${active.label} selected`;
      }
    }
  }

  function selectIndex(index: number, focusButton: boolean): void {
    const wrapped = (index + OPTIONS.length) % OPTIONS.length;
    const option = OPTIONS[wrapped];
    if (!option) return;
    current = option.mode;
    applyTheme(current);
    syncButtons(true);
    if (focusButton) {
      buttons[wrapped]?.focus();
    }
  }

  OPTIONS.forEach((option, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', option.label);
    btn.title = option.label;
    btn.appendChild(option.icon());

    btn.addEventListener('click', () => {
      if (current !== option.mode) {
        selectIndex(index, false);
      }
    });

    btn.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        selectIndex(index + 1, true);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        selectIndex(index - 1, true);
      }
    });

    buttons.push(btn);
    group.appendChild(btn);
  });

  syncButtons(false);
  container.append(group, liveRegion);
}
