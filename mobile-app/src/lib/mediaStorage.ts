import * as FileSystem from 'expo-file-system';

const MEDIA_DIR = `${FileSystem.documentDirectory ?? ''}goldlink_media/`;

async function ensureMediaDir(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  const info = await FileSystem.getInfoAsync(MEDIA_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(MEDIA_DIR, { intermediates: true });
  }
}

/**
 * Persists a picked image or verification document to local device file storage
 * (not AsyncStorage) so large binary files survive app restarts cleanly.
 */
export async function saveLocalMediaFile(
  sourceUri: string,
  originalName: string
): Promise<{ uri: string; name: string }> {
  if (!FileSystem.documentDirectory) {
    return { uri: sourceUri, name: originalName };
  }

  await ensureMediaDir();
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${MEDIA_DIR}${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return { uri: destUri, name: originalName };
}

export async function deleteLocalMediaFile(uri: string | null | undefined): Promise<void> {
  if (!uri || !uri.startsWith(MEDIA_DIR)) return;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

