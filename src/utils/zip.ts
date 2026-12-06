export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function deduplicateZipNames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  const result: string[] = [];

  for (const rawName of names) {
    const cleanName = rawName.trim() || 'file';
    const key = cleanName.toLowerCase();
    const count = seen.get(key) ?? 0;
    if (count === 0) {
      seen.set(key, 1);
      result.push(cleanName);
      continue;
    }

    const dotIndex = cleanName.lastIndexOf('.');
    const hasExt = dotIndex > 0 && dotIndex < cleanName.length - 1;
    const base = hasExt ? cleanName.slice(0, dotIndex) : cleanName;
    const ext = hasExt ? cleanName.slice(dotIndex) : '';

    let nextIndex = count + 1;
    let candidate = `${base} (${nextIndex})${ext}`;
    while (seen.has(candidate.toLowerCase())) {
      nextIndex += 1;
      candidate = `${base} (${nextIndex})${ext}`;
    }

    seen.set(key, nextIndex);
    seen.set(candidate.toLowerCase(), 1);
    result.push(candidate);
  }

  return result;
}

export async function createZipBlob(
  entries: readonly ZipEntry[],
  options?: { level?: 0 | 1 | 6 }
): Promise<Blob> {
  if (entries.length === 0) {
    throw new Error('No files available to bundle into a ZIP archive.');
  }

  const { zipSync } = await import('fflate');
  const uniqueNames = deduplicateZipNames(entries.map((entry) => entry.name));
  const files: Record<string, Uint8Array> = {};

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const name = uniqueNames[i];
    if (!entry || !name) continue;
    files[name] = entry.data;
  }

  const zipBytes = zipSync(files, { level: options?.level ?? 0 });
  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  return new Blob([copy], { type: 'application/zip' });
}
