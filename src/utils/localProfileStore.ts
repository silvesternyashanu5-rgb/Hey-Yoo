import { LocalSavedProfile } from '../types/heyYoo';
import { MAX_LENGTHS, sanitizeProfileInput } from './masterRules';

export const LOCAL_PROFILES_STORAGE_KEY = 'heyyoo_local_profiles_v1';
export const LOCAL_ACTIVE_PROFILE_KEY = 'heyyoo_active_local_profile_id_v1';
export const LOCAL_AVATAR_STORAGE_PREFIX = 'heyyoo_local_avatar_v1_';
const MAX_LOCAL_PROFILES = 15;
const MAX_AVATAR_DATA_URL_LENGTH = 80_000;

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return globalThis.localStorage;
  }
  return null;
}

export function isLocalDataImageUrl(value: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(value.trim());
}

export function sanitizeLocalPhotoValue(photoUrl: string): string {
  const trimmed = photoUrl.trim();
  if (!trimmed) return '';
  if (isLocalDataImageUrl(trimmed)) {
    return trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH ? trimmed : '';
  }
  return trimmed.slice(0, MAX_LENGTHS.photoUrl);
}

export function loadSavedLocalProfiles(storage?: Storage): LocalSavedProfile[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(LOCAL_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is LocalSavedProfile => Boolean(item && typeof item.id === 'string'))
      .map((item) => {
        const clean = sanitizeProfileInput({
          displayName: String(item.displayName || ''),
          username: String(item.username || ''),
          photoUrl: '',
          about: String(item.about || ''),
          phoneNumber: String(item.phoneNumber || ''),
        });
        return {
          id: item.id.slice(0, 80),
          ...clean,
          photoUrl: sanitizeLocalPhotoValue(String(item.photoUrl || '')),
          updatedAt:
            typeof item.updatedAt === 'string' && item.updatedAt
              ? item.updatedAt
              : new Date().toISOString(),
        };
      })
      .slice(0, MAX_LOCAL_PROFILES);
  } catch {
    return [];
  }
}

export function saveLocalProfilesList(
  profiles: LocalSavedProfile[],
  storage?: Storage,
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      LOCAL_PROFILES_STORAGE_KEY,
      JSON.stringify(profiles.slice(0, MAX_LOCAL_PROFILES)),
    );
  } catch {
    // Ignore storage quota issues safely
  }
}

export function upsertLocalProfile(
  input: {
    id?: string;
    displayName: string;
    username: string;
    photoUrl: string;
    about: string;
    phoneNumber: string;
  },
  storage?: Storage,
): { saved: LocalSavedProfile; list: LocalSavedProfile[] } {
  const existing = loadSavedLocalProfiles(storage);
  const clean = sanitizeProfileInput({
    displayName: input.displayName,
    username: input.username,
    photoUrl: '',
    about: input.about,
    phoneNumber: input.phoneNumber,
  });
  const saved: LocalSavedProfile = {
    id:
      input.id && input.id.trim()
        ? input.id.trim().slice(0, 80)
        : `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ...clean,
    photoUrl: sanitizeLocalPhotoValue(input.photoUrl),
    updatedAt: new Date().toISOString(),
  };

  const withoutMatch = existing.filter((p) => p.id !== saved.id);
  const list = [saved, ...withoutMatch].slice(0, MAX_LOCAL_PROFILES);
  saveLocalProfilesList(list, storage);
  setActiveLocalProfileId(saved.id, storage);
  return { saved, list };
}

export function removeLocalProfileById(
  profileId: string,
  storage?: Storage,
): LocalSavedProfile[] {
  const existing = loadSavedLocalProfiles(storage);
  const list = existing.filter((p) => p.id !== profileId);
  saveLocalProfilesList(list, storage);
  if (getActiveLocalProfileId(storage) === profileId) {
    setActiveLocalProfileId(list[0]?.id || null, storage);
  }
  return list;
}

export function getActiveLocalProfileId(storage?: Storage): string | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    return store.getItem(LOCAL_ACTIVE_PROFILE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveLocalProfileId(
  profileId: string | null,
  storage?: Storage,
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    if (!profileId) {
      store.removeItem(LOCAL_ACTIVE_PROFILE_KEY);
    } else {
      store.setItem(LOCAL_ACTIVE_PROFILE_KEY, profileId);
    }
  } catch {
    // Ignore storage errors
  }
}

export function saveLocalAvatarDataUrl(
  uid: string,
  photoUrl: string,
  storage?: Storage,
): void {
  const store = getSafeStorage(storage);
  if (!store || !uid) return;
  const key = `${LOCAL_AVATAR_STORAGE_PREFIX}${uid}`;
  try {
    const clean = sanitizeLocalPhotoValue(photoUrl);
    if (clean && isLocalDataImageUrl(clean)) {
      store.setItem(key, clean);
    } else {
      store.removeItem(key);
    }
  } catch {
    // Ignore quota issues
  }
}

export function loadLocalAvatarDataUrl(uid: string, storage?: Storage): string {
  const store = getSafeStorage(storage);
  if (!store || !uid) return '';
  try {
    const raw = store.getItem(`${LOCAL_AVATAR_STORAGE_PREFIX}${uid}`) || '';
    return isLocalDataImageUrl(raw) ? raw : '';
  } catch {
    return '';
  }
}

/**
 * Compresses any chosen local image file into a compact square avatar data URL
 * so it saves reliably in localStorage and works offline across app restarts.
 */
export async function compressImageFileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a valid image file (PNG, JPG, or WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load that image file.'));
    image.src = rawDataUrl;
  });

  const targetSize = 192;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable on this browser.');
  }

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

  let compressed = canvas.toDataURL('image/jpeg', 0.8);
  if (compressed.length > MAX_AVATAR_DATA_URL_LENGTH) {
    compressed = canvas.toDataURL('image/jpeg', 0.6);
  }
  return compressed;
}
