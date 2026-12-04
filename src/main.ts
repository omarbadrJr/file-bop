import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import './styles/tokens.css';

type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'filebop-theme';
const CYCLE: readonly ThemeMode[] = ['system', 'light', 'dark'];

function getSavedTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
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
    // Ignore storage access errors
  }

  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  if (button) {
    const label = mode.charAt(0).toUpperCase() + mode.slice(1);
    button.textContent = `Theme: ${label}`;
    button.setAttribute('aria-label', `Color theme: ${label}. Click to switch.`);
  }
}

function initThemeToggle(): void {
  let current = getSavedTheme();
  applyTheme(current);

  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  button?.addEventListener('click', () => {
    const nextIndex = (CYCLE.indexOf(current) + 1) % CYCLE.length;
    current = CYCLE[nextIndex] ?? 'system';
    applyTheme(current);
  });
}

initThemeToggle();
