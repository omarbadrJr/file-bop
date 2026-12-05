const sizeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

const integerFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
});

const NBSP = '\u00A0';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return `0${NBSP}B`;
  }
  if (bytes < 1024) {
    return `${integerFormatter.format(bytes)}${NBSP}B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${sizeFormatter.format(kb)}${NBSP}KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${sizeFormatter.format(mb)}${NBSP}MB`;
  }
  const gb = mb / 1024;
  return `${sizeFormatter.format(gb)}${NBSP}GB`;
}
