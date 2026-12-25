import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveLocalProfileId,
  isLocalDataImageUrl,
  loadLocalAvatarDataUrl,
  loadSavedLocalProfiles,
  removeLocalProfileById,
  sanitizeLocalPhotoValue,
  saveLocalAvatarDataUrl,
  upsertLocalProfile,
} from './localProfileStore';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('upsertLocalProfile creates, persists, and activates localStorage profiles', () => {
  const storage = createMemoryStorage();
  const first = upsertLocalProfile(
    {
      displayName: 'Silvester Nyashanu',
      username: '@silvester',
      photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      about: 'Hey Yoo Founder',
      phoneNumber: '+263 77 123 4567',
    },
    storage,
  );

  assert.equal(first.list.length, 1);
  assert.equal(first.saved.displayName, 'Silvester Nyashanu');
  assert.equal(first.saved.username, 'silvester');
  assert.equal(getActiveLocalProfileId(storage), first.saved.id);

  const second = upsertLocalProfile(
    {
      displayName: 'Family Room',
      username: 'family',
      photoUrl: '',
      about: 'Private room profile',
      phoneNumber: '',
    },
    storage,
  );

  assert.equal(second.list.length, 2);
  assert.equal(loadSavedLocalProfiles(storage).length, 2);
  assert.equal(getActiveLocalProfileId(storage), second.saved.id);

  const afterRemove = removeLocalProfileById(second.saved.id, storage);
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].id, first.saved.id);
  assert.equal(getActiveLocalProfileId(storage), first.saved.id);
});

test('local avatar storage validates and persists compact device image data URLs', () => {
  const storage = createMemoryStorage();
  const sampleDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  assert.equal(isLocalDataImageUrl(sampleDataUrl), true);
  assert.equal(isLocalDataImageUrl('javascript:alert(1)'), false);

  saveLocalAvatarDataUrl('room_abc123', sampleDataUrl, storage);
  assert.equal(loadLocalAvatarDataUrl('room_abc123', storage), sampleDataUrl);

  saveLocalAvatarDataUrl('room_abc123', '', storage);
  assert.equal(loadLocalAvatarDataUrl('room_abc123', storage), '');

  const oversized = `data:image/png;base64,${'A'.repeat(90_000)}`;
  assert.equal(sanitizeLocalPhotoValue(oversized), '');
});
