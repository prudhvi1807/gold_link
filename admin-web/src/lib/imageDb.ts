const DB_NAME = 'goldlink_media_db';
const STORE_NAME = 'media';
const DB_VERSION = 1;

interface StoredMediaRecord {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  createdAt: string;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export function isIndexedDbRef(urlOrRef: string | null | undefined): boolean {
  return Boolean(urlOrRef && urlOrRef.startsWith('idb://'));
}

export async function saveMediaFile(file: File): Promise<{ ref: string; name: string }> {
  const id = `img_${crypto.randomUUID()}`;
  const ref = `idb://${id}`;

  if (typeof indexedDB === 'undefined') {
    return { ref, name: file.name };
  }

  const db = await openMediaDb();
  const record: StoredMediaRecord = {
    id,
    name: file.name,
    mimeType: file.type || 'image/jpeg',
    blob: file,
    createdAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save media to IndexedDB'));
  });

  return { ref, name: file.name };
}

export async function getMediaBlobUrl(urlOrRef: string): Promise<string | null> {
  if (!urlOrRef) return null;
  if (!isIndexedDbRef(urlOrRef)) {
    return urlOrRef;
  }
  if (typeof indexedDB === 'undefined') {
    return null;
  }

  const id = urlOrRef.slice(6);
  const db = await openMediaDb();
  const record = await new Promise<StoredMediaRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!record?.blob) return null;
  return URL.createObjectURL(record.blob);
}

export async function deleteMediaRef(urlOrRef: string | null | undefined): Promise<void> {
  if (!urlOrRef || !isIndexedDbRef(urlOrRef) || typeof indexedDB === 'undefined') {
    return;
  }
  const id = urlOrRef.slice(6);
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllMedia(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

