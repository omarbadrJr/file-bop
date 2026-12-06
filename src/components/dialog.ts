export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export function openConfirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  const {
    title,
    message,
    confirmLabel,
    cancelLabel = 'Cancel',
    destructive = true,
  } = options;

  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;

  return new Promise<boolean>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('data-confirm-dialog', '');
    dialog.className =
      'm-auto w-[min(calc(100vw-2rem),420px)] rounded-[14px] border border-borderSubtle bg-surface p-6 text-ink';
    dialog.style.boxShadow = 'var(--shadow-float)';
    dialog.style.overscrollBehavior = 'contain';

    const titleEl = document.createElement('h2');
    titleEl.className =
      'font-display text-[1.25rem] font-semibold leading-[1.25] tracking-[-0.015em] text-ink';
    titleEl.textContent = title;

    const msgEl = document.createElement('p');
    msgEl.className = 'mt-2 text-sm leading-[1.55] text-muted';
    msgEl.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'mt-5 flex flex-wrap justify-end gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-dialog-cancel', '');
    cancelBtn.className =
      'h-10 cursor-pointer rounded-[10px] border border-borderStrong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-recessed';
    cancelBtn.textContent = cancelLabel;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.setAttribute('data-dialog-confirm', '');
    confirmBtn.className = destructive
      ? 'h-10 cursor-pointer rounded-[10px] border border-error bg-surface px-4 text-sm font-semibold text-error transition-colors hover:bg-errorBg'
      : 'h-10 cursor-pointer rounded-[10px] bg-brand px-4 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover';
    confirmBtn.textContent = confirmLabel;

    let settled = false;
    const finish = (confirmed: boolean): void => {
      if (settled) return;
      settled = true;
      if (dialog.open) {
        dialog.close();
      }
      dialog.remove();
      previousFocus?.focus();
      resolve(confirmed);
    };

    cancelBtn.addEventListener('click', () => finish(false));
    confirmBtn.addEventListener('click', () => finish(true));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        finish(false);
      }
    });

    actions.append(cancelBtn, confirmBtn);
    dialog.append(titleEl, msgEl, actions);
    document.body.appendChild(dialog);
    dialog.showModal();
    cancelBtn.focus();
  });
}
