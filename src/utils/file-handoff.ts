const DB_NAME = 'filebop-ephemeral-handoff';
const STORE_NAME = 'handoff';
const RECORD_KEY = 'pending';
const SESSION_FLAG = 'filebop-handoff-ready';

interface HandoffRecord {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
  createdAt: number;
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

export async function stageFileForToolHandoff(file: File): Promise<boolean> {
  let db: IDBDatabase | null = null;
  try {
    db = await openHandoffDb();
    const database = db;
    const record: HandoffRecord = {
      blob: file,
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      createdAt: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to stage handoff file'));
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

export async function consumeFileFromHandoff(maxAgeMs = 60_000): Promise<File | null> {
  let hasFlag = false;
  try {
    hasFlag = window.sessionStorage.getItem(SESSION_FLAG) === '1';
    window.sessionStorage.removeItem(SESSION_FLAG);
  } catch {
    hasFlag = false;
  }

  if (!hasFlag) {
    void clearFileHandoff();
    return null;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openHandoffDb();
    const database = db;
    const record = await new Promise<HandoffRecord | null>((resolve) => {
      try {
        const tx = database.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        req.onsuccess = () => {
          const val = req.result as Partial<HandoffRecord> | undefined;
          if (
            val &&
            val.blob instanceof Blob &&
            typeof val.name === 'string' &&
            typeof val.createdAt === 'number'
          ) {
            resolve({
              blob: val.blob,
              name: val.name,
              type: typeof val.type === 'string' ? val.type : val.blob.type,
              lastModified:
                typeof val.lastModified === 'number' ? val.lastModified : Date.now(),
              createdAt: val.createdAt,
            });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    await deleteRecord(db);

    if (!record || Date.now() - record.createdAt > maxAgeMs) {
      return null;
    }

    return new File([record.blob], record.name, {
      type: record.type,
      lastModified: record.lastModified,
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}
