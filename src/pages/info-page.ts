import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '@fontsource-variable/jetbrains-mono';
import 'virtual:uno.css';
import '../styles/tokens.css';

import { initLenis } from '../animations/lenis.ts';
import { mountSiteFooter } from '../components/site-footer.ts';
import { mountThemeSwitch } from '../components/theme-switch.ts';

const themeSwitchEl = document.querySelector<HTMLElement>('[data-theme-switch]');
if (themeSwitchEl) {
  mountThemeSwitch(themeSwitchEl);
}

mountSiteFooter();

const cleanupLenis = initLenis();

window.addEventListener(
  'pagehide',
  () => {
    cleanupLenis();
  },
  { once: true }
);
