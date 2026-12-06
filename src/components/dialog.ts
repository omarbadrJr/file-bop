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

    const titleId = 'confirm-dialog-title';
    const descId = 'confirm-dialog-desc';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.setAttribute('aria-describedby', descId);

    const titleEl = document.createElement('h2');
    titleEl.id = titleId;
    titleEl.className =
      'font-display text-[1.25rem] font-semibold leading-[1.25] tracking-[-0.015em] text-ink';
    titleEl.textContent = title;

    const msgEl = document.createElement('p');
    msgEl.id = descId;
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

export type StartOverChoice = 'new-file' | 'home' | 'cancel';

export interface StartOverDialogOptions {
  newFileLabel: string;
  plural?: boolean;
}

export function openStartOverDialog(options: StartOverDialogOptions): Promise<StartOverChoice> {
  const { newFileLabel, plural = false } = options;

  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;

  return new Promise<StartOverChoice>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('data-start-over-dialog', '');
    dialog.className =
      'm-auto w-[min(calc(100vw-2rem),420px)] rounded-[14px] border border-borderSubtle bg-surface p-6 text-ink';
    dialog.style.boxShadow = 'var(--shadow-float)';
    dialog.style.overscrollBehavior = 'contain';

    const titleId = 'start-over-dialog-title';
    const descId = 'start-over-dialog-desc';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.setAttribute('aria-describedby', descId);

    const titleEl = document.createElement('h2');
    titleEl.id = titleId;
    titleEl.className =
      'font-display text-[1.25rem] font-semibold leading-[1.25] tracking-[-0.015em] text-ink';
    titleEl.textContent = 'What would you like to do next?';

    const msgEl = document.createElement('p');
    msgEl.id = descId;
    msgEl.className = 'mt-2 text-sm leading-[1.55] text-muted';
    msgEl.textContent = plural
      ? 'Start fresh in this tool with new files or return to the home screen.'
      : 'Start fresh in this tool with a new file or return to the home screen.';

    const actions = document.createElement('div');
    actions.className = 'mt-5 flex flex-col gap-2';

    const newFileBtn = document.createElement('button');
    newFileBtn.type = 'button';
    newFileBtn.setAttribute('data-start-over-new-file', '');
    newFileBtn.className =
      'h-10 w-full cursor-pointer rounded-[10px] bg-brand px-4 text-sm font-semibold text-brandInk transition-colors hover:bg-brandHover active:translate-y-px';
    newFileBtn.textContent = newFileLabel;

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.setAttribute('data-start-over-home', '');
    homeBtn.className =
      'h-10 w-full cursor-pointer rounded-[10px] border border-borderStrong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-recessed active:translate-y-px';
    homeBtn.textContent = 'Go to home screen';

    const footer = document.createElement('div');
    footer.className = 'mt-1 flex justify-end';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-dialog-cancel', '');
    cancelBtn.className =
      'h-9 cursor-pointer rounded-[6px] px-3 text-sm font-medium text-muted transition-colors hover:bg-recessed hover:text-ink';
    cancelBtn.textContent = 'Cancel';

    let settled = false;
    const finish = (choice: StartOverChoice): void => {
      if (settled) return;
      settled = true;
      if (dialog.open) {
        dialog.close();
      }
      dialog.remove();
      previousFocus?.focus();
      resolve(choice);
    };

    newFileBtn.addEventListener('click', () => finish('new-file'));
    homeBtn.addEventListener('click', () => finish('home'));
    cancelBtn.addEventListener('click', () => finish('cancel'));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish('cancel');
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        finish('cancel');
      }
    });

    footer.appendChild(cancelBtn);
    actions.append(newFileBtn, homeBtn, footer);
    dialog.append(titleEl, msgEl, actions);
    document.body.appendChild(dialog);
    dialog.showModal();
    newFileBtn.focus();
  });
}
