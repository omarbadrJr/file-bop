const DB_NAME = 'vite-file-ephemeral-handoff';
const STORE_NAME = 'handoff';
const RECORD_KEY = 'pending';
const SESSION_FLAG = 'vite-file-handoff-ready';

interface HandoffFileEntry {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
}

interface HandoffRecord {
  files: HandoffFileEntry[];
  createdAt: number;
}

interface LegacySingleHandoffRecord {
  blob?: unknown;
  name?: unknown;
  type?: unknown;
  lastModified?: unknown;
  files?: unknown;
  createdAt?: unknown;
}

function openHandoffDb(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open handoff DB'));
  });
}

function deleteRecord(db: IDBDatabase): Promise<void> {
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearFileHandoff(): Promise<void> {
  try {
    window.sessionStorage.removeItem(SESSION_FLAG);
  } catch {
    // Ignore storage restrictions
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openHandoffDb();
    await deleteRecord(db);
  } catch {
    // Ignore IndexedDB errors in restricted contexts
  } finally {
    db?.close();
  }
}

export async function stageFilesForToolHandoff(files: readonly File[]): Promise<boolean> {
  if (files.length === 0) {
    return false;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openHandoffDb();
    const database = db;
    const record: HandoffRecord = {
      files: files.map((file) => ({
        blob: file,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
      })),
      createdAt: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to stage handoff files'));
      tx.onabort = () => reject(tx.error ?? new Error('Handoff write aborted'));
    });

    try {
      window.sessionStorage.setItem(SESSION_FLAG, '1');
    } catch {
      // Ignore sessionStorage errors
    }

    return true;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export async function stageFileForToolHandoff(file: File): Promise<boolean> {
  return stageFilesForToolHandoff([file]);
}

function normalizeHandoffRecord(raw: unknown): HandoffRecord | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as LegacySingleHandoffRecord;
  if (typeof candidate.createdAt !== 'number') {
    return null;
  }

  if (Array.isArray(candidate.files)) {
    const entries: HandoffFileEntry[] = [];
    for (const item of candidate.files) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Partial<HandoffFileEntry>;
      if (entry.blob instanceof Blob && typeof entry.name === 'string') {
        entries.push({
          blob: entry.blob,
          name: entry.name,
          type: typeof entry.type === 'string' ? entry.type : entry.blob.type,
          lastModified:
            typeof entry.lastModified === 'number' ? entry.lastModified : Date.now(),
        });
      }
    }
    return entries.length > 0 ? { files: entries, createdAt: candidate.createdAt } : null;
  }

  if (candidate.blob instanceof Blob && typeof candidate.name === 'string') {
    return {
      files: [
        {
          blob: candidate.blob,
          name: candidate.name,
          type: typeof candidate.type === 'string' ? candidate.type : candidate.blob.type,
          lastModified:
            typeof candidate.lastModified === 'number' ? candidate.lastModified : Date.now(),
        },
      ],
      createdAt: candidate.createdAt,
    };
  }

  return null;
}

export async function consumeFilesFromHandoff(maxAgeMs = 60_000): Promise<File[]> {
  let hasFlag = false;
  try {
    hasFlag = window.sessionStorage.getItem(SESSION_FLAG) === '1';
    window.sessionStorage.removeItem(SESSION_FLAG);
  } catch {
    hasFlag = false;
  }

  if (!hasFlag) {
    void clearFileHandoff();
    return [];
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openHandoffDb();
    const database = db;
    const record = await new Promise<HandoffRecord | null>((resolve) => {
      try {
        const tx = database.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        req.onsuccess = () => resolve(normalizeHandoffRecord(req.result));
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    await deleteRecord(db);

    if (!record || Date.now() - record.createdAt > maxAgeMs) {
      return [];
    }

    return record.files.map(
      (entry) =>
        new File([entry.blob], entry.name, {
          type: entry.type,
          lastModified: entry.lastModified,
        }),
    );
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function consumeFileFromHandoff(maxAgeMs = 60_000): Promise<File | null> {
  const files = await consumeFilesFromHandoff(maxAgeMs);
  return files[0] ?? null;
}
