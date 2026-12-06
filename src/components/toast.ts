let activeRegion: HTMLDivElement | null = null;
let dismissTimer: number | null = null;
let remainingMs = 5000;
let timerStartedAt = 0;

function clearTimer(): void {
  if (dismissTimer !== null) {
    window.clearTimeout(dismissTimer);
    dismissTimer = null;
  }
}

function dismissToast(): void {
  clearTimer();
  if (activeRegion) {
    activeRegion.textContent = '';
    activeRegion.hidden = true;
  }
}

function scheduleDismiss(delayMs: number): void {
  clearTimer();
  remainingMs = delayMs;
  timerStartedAt = Date.now();
  dismissTimer = window.setTimeout(dismissToast, delayMs);
}

function pauseDismiss(): void {
  if (dismissTimer === null) return;
  const elapsed = Date.now() - timerStartedAt;
  remainingMs = Math.max(800, remainingMs - elapsed);
  clearTimer();
}

function resumeDismiss(): void {
  if (!activeRegion || activeRegion.hidden) return;
  scheduleDismiss(remainingMs);
}

function ensureRegion(): HTMLDivElement {
  if (activeRegion && document.body.contains(activeRegion)) {
    return activeRegion;
  }

  const region = document.createElement('div');
  region.setAttribute('data-toast-region', '');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('role', 'status');
  region.hidden = true;
  region.className =
    'fixed bottom-4 left-1/2 z-50 w-[min(calc(100vw-2rem),360px)] -translate-x-1/2 sm:left-auto sm:right-6 sm:w-auto sm:max-w-[360px] sm:translate-x-0';

  region.addEventListener('mouseenter', pauseDismiss);
  region.addEventListener('mouseleave', resumeDismiss);
  region.addEventListener('focusin', pauseDismiss);
  region.addEventListener('focusout', resumeDismiss);

  document.body.appendChild(region);
  activeRegion = region;
  return region;
}

export function showToast(message: string): void {
  const region = ensureRegion();
  region.textContent = '';

  const card = document.createElement('div');
  card.setAttribute('data-toast', '');
  card.className =
    'flex items-center justify-between gap-3 rounded-[10px] border border-borderSubtle bg-surface px-4 py-3 text-sm font-medium text-ink';
  card.style.boxShadow = 'var(--shadow-float)';

  const text = document.createElement('span');
  text.className = 'min-w-0 truncate';
  text.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.className =
    'shrink-0 cursor-pointer rounded-[6px] px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-recessed hover:text-ink';
  closeBtn.textContent = 'Dismiss';
  closeBtn.addEventListener('click', dismissToast);

  card.append(text, closeBtn);
  region.appendChild(card);
  region.hidden = false;

  scheduleDismiss(5000);
}
