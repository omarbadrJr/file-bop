export interface FooterLinkItem {
  href: string;
  label: string;
}

export const FOOTER_LINKS: readonly FooterLinkItem[] = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/supported-formats', label: 'Supported formats' },
  { href: '/help', label: 'Help' },
  { href: '/help#contact', label: 'Contact' },
];

const FOOTER_LINK_BASE_CLASS =
  'inline-flex min-h-[40px] items-center rounded-[6px] text-sm no-underline transition-colors';

function normalizePathname(rawPath: string): string {
  let clean = rawPath.split('#')[0]?.split('?')[0] ?? '/';
  if (clean.endsWith('.html')) {
    clean = clean.slice(0, -'.html'.length);
  }
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  return clean === '/index' || clean === '' ? '/' : clean;
}

function getLinkPathname(href: string): string {
  const withoutHash = href.split('#')[0] ?? href;
  return normalizePathname(withoutHash);
}

function applyFooterLinkState(anchor: HTMLAnchorElement, isCurrent: boolean): void {
  if (isCurrent) {
    anchor.setAttribute('aria-current', 'page');
    anchor.className = `${FOOTER_LINK_BASE_CLASS} font-semibold text-ink`;
  } else {
    anchor.removeAttribute('aria-current');
    anchor.className = `${FOOTER_LINK_BASE_CLASS} font-medium text-muted hover:text-ink`;
  }
}

function syncFooterLinks(footerEl: HTMLElement): void {
  const currentPath = normalizePathname(window.location.pathname);
  const links = footerEl.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Footer"] a');
  for (const link of links) {
    const href = link.getAttribute('href') ?? '';
    const hasHash = href.includes('#');
    const isCurrent = !hasHash && getLinkPathname(href) === currentPath;
    applyFooterLinkState(link, isCurrent);
  }
}

export function mountSiteFooter(footerEl?: HTMLElement | null): void {
  const target = footerEl ?? document.querySelector<HTMLElement>('[data-site-footer]');
  if (!target) return;

  const existingLinks = target.querySelectorAll('nav[aria-label="Footer"] a');
  if (existingLinks.length > 0) {
    syncFooterLinks(target);
    return;
  }

  const maxWidthClass =
    target.dataset['footerContainer'] === 'narrow' ? 'max-w-[1120px]' : 'max-w-[1280px]';

  target.textContent = '';

  const inner = document.createElement('div');
  inner.className = `mx-auto flex ${maxWidthClass} flex-col gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6`;

  const statement = document.createElement('p');
  statement.className = 'm-0';
  statement.textContent = 'Files are processed in your browser and never uploaded.';

  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Footer');
  nav.className = 'flex flex-wrap items-center gap-x-5 gap-y-1';

  const currentPath = normalizePathname(window.location.pathname);

  for (const item of FOOTER_LINKS) {
    const anchor = document.createElement('a');
    anchor.href = item.href;
    anchor.textContent = item.label;
    const isCurrent = !item.href.includes('#') && getLinkPathname(item.href) === currentPath;
    applyFooterLinkState(anchor, isCurrent);
    nav.appendChild(anchor);
  }

  inner.append(statement, nav);
  target.appendChild(inner);
}
