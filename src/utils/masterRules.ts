export const MASTER_EMAILS = [
  'silvesternyashanu69@gmail.com',
  'silvesternyashanu5@gmail.com',
] as const;

export const OFFICIAL_INVITE_EMAIL = 'heyyoo.invites@gmail.com';

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const MAX_LENGTHS = {
  uid: 128,
  email: 200,
  displayName: 80,
  username: 40,
  photoUrl: 500,
  about: 240,
  phoneNumber: 32,
  messageText: 2000,
  roomTitle: 80,
  roomCode: 32,
} as const;

export function isMasterEmail(
  email?: string | null,
  emailVerified: boolean | null | undefined = true,
): boolean {
  if (!email || emailVerified !== true) return false;
  const normalized = email.trim().toLowerCase();
  return (MASTER_EMAILS as readonly string[]).includes(normalized);
}

export function canVerifyVip(
  actorEmail?: string | null,
  actorEmailVerified?: boolean | null,
): boolean {
  return isMasterEmail(actorEmail, actorEmailVerified);
}

export function normalizeEmailForHash(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhoneForHash(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export async function hashContactIdentifier(normalizedValue: string): Promise<string> {
  const clean = normalizedValue.trim().toLowerCase();
  if (!clean) return '';

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const data = new TextEncoder().encode(clean);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  return '';
}

export interface SearchablePerson {
  uid: string;
  displayName: string;
  username?: string;
  email?: string | null;
  emailHash?: string;
  phoneHash?: string;
  isMaster?: boolean;
  isDiscoverable?: boolean;
}

/**
 * Filters users for "New chat" / "Search people".
 * Enforces TWO strict privacy rules:
 * 1. Maximum privacy for Master accounts: any account matching MASTER_EMAILS or flagged isMaster or isDiscoverable === false is ALWAYS excluded.
 * 2. Invite-only search: unless a user's uid, emailHash, or phoneHash matches the caller's invitedContacts, NO ONE shows up in search.
 */
export function filterInvitedDiscoverableUsers<T extends SearchablePerson>(
  users: readonly T[],
  invitedHashesOrUids: ReadonlySet<string>,
  searchQuery: string,
  currentUid?: string | null,
): T[] {
  if (invitedHashesOrUids.size === 0) {
    return [];
  }

  const q = searchQuery.trim().toLowerCase();
  return users.filter((u) => {
    if (currentUid && u.uid === currentUid) return false;
    if (u.isMaster === true) return false;
    if (u.isDiscoverable === false) return false;
    if (u.email && isMasterEmail(u.email, true)) return false;

    const isInvited =
      invitedHashesOrUids.has(u.uid) ||
      (Boolean(u.emailHash) && invitedHashesOrUids.has(u.emailHash as string)) ||
      (Boolean(u.phoneHash) && invitedHashesOrUids.has(u.phoneHash as string));

    if (!isInvited) return false;

    if (!q) return true;
    const nameMatch = u.displayName.toLowerCase().includes(q);
    const usernameMatch = (u.username || '').toLowerCase().includes(q);
    return nameMatch || usernameMatch;
  });
}

export function sanitizeIdSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
}

export function buildDirectChatId(uidA: string, uidB: string): string {
  const a = sanitizeIdSegment(uidA);
  const b = sanitizeIdSegment(uidB);
  const sorted = [a, b].sort();
  return `${sorted[0]}__${sorted[1]}`.slice(0, 128);
}

export function buildOwnedRoomId(seed?: string): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  const base = seed ? sanitizeIdSegment(seed).slice(0, 24) : Date.now().toString(36);
  return `room_${base}_${randomPart}`.slice(0, MAX_LENGTHS.uid);
}

export function createRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `HY-${code}`;
}

export interface RoomStatusLike {
  roomStatus?: 'active' | 'ended';
}

export function getActiveChatCount(threads: readonly RoomStatusLike[]): number {
  return threads.filter((t) => t.roomStatus !== 'ended').length;
}

/**
 * Enforces the Open Chat Room rule:
 * - Signed-in Google accounts can hold multiple simultaneous chats.
 * - Open Chat (Room Account) logins can ONLY use 1 active chat room at a time unless they end it.
 */
export function canOpenAdditionalChat(
  isSignedInWithGoogle: boolean,
  threads: readonly RoomStatusLike[],
): boolean {
  if (isSignedInWithGoogle) return true;
  return getActiveChatCount(threads) === 0;
}

export function buildInviteMessage(inviterName: string, originUrl: string): string {
  const safeName = inviterName.trim() || 'A friend';
  const cleanOrigin = originUrl.trim().replace(/\/+$/, '');
  return [
    `${safeName} invited you to Hey Yoo!`,
    '',
    'Join me for chats, voice calls and video calls.',
    '',
    `Join Hey Yoo: ${cleanOrigin}`,
    '',
    `Official invites: ${OFFICIAL_INVITE_EMAIL}`,
    "For your security, open this link yourself and check the inviter's details before creating an account.",
  ].join('\n');
}

export interface ParsedVerifyCommand {
  action: 'grant' | 'revoke';
  targetQuery: string;
}

export function parseMasterVerifyCommand(text: string): ParsedVerifyCommand | null {
  const trimmed = text.trim();
  const grantMatch = /^\/(?:verify|vip)\s+(.+)$/i.exec(trimmed);
  if (grantMatch) {
    const targetQuery = grantMatch[1].trim().replace(/^@/, '');
    return targetQuery ? { action: 'grant', targetQuery } : null;
  }
  const revokeMatch = /^\/(?:unverify|revoke)\s+(.+)$/i.exec(trimmed);
  if (revokeMatch) {
    const targetQuery = revokeMatch[1].trim().replace(/^@/, '');
    return targetQuery ? { action: 'revoke', targetQuery } : null;
  }
  return null;
}

export function buildPersonalInviteUrl(
  originUrl: string,
  uid?: string | null,
  isSignedIn = false,
  isMaster = false,
): string {
  const cleanOrigin = originUrl.trim().replace(/\/+$/, '') || 'https://hey-yoo.app';
  const trimmedUid = (uid || '').trim();
  // Maximum Master privacy: NEVER embed a Master UID in QR codes or shareable links
  if (!isSignedIn || isMaster || !trimmedUid || !ID_REGEX.test(trimmedUid)) {
    return cleanOrigin;
  }
  return `${cleanOrigin}/?invitedBy=${encodeURIComponent(trimmedUid)}`;
}

export type ParsedQrInvite =
  | { type: 'personal'; inviterUid: string }
  | { type: 'app'; url: string };

export function parseInviteCodeFromQr(rawPayload: string): ParsedQrInvite | null {
  const trimmed = rawPayload.trim();
  if (!trimmed || /^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) {
    return null;
  }

  const shorthandMatch = /^heyyoo:invite:([a-zA-Z0-9_-]{1,128})$/i.exec(trimmed);
  if (shorthandMatch) {
    return { type: 'personal', inviterUid: shorthandMatch[1] };
  }

  const queryMatch = /[?&]invitedBy=([a-zA-Z0-9_-]{1,128})(?:&|$)/i.exec(trimmed);
  if (queryMatch) {
    return { type: 'personal', inviterUid: queryMatch[1] };
  }

  try {
    const parsed = new URL(trimmed, 'https://hey-yoo.app');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const invitedBy = parsed.searchParams.get('invitedBy')?.trim() || '';
    if (invitedBy && ID_REGEX.test(invitedBy) && invitedBy.length <= MAX_LENGTHS.uid) {
      return { type: 'personal', inviterUid: invitedBy };
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return { type: 'app', url: parsed.toString() };
    }
  } catch {
    return null;
  }

  return null;
}

export function sanitizeProfileInput(input: {
  displayName: string;
  username: string;
  photoUrl: string;
  about: string;
  phoneNumber: string;
}) {
  return {
    displayName: input.displayName.trim().slice(0, MAX_LENGTHS.displayName) || 'User',
    username: input.username.trim().replace(/^@/, '').slice(0, MAX_LENGTHS.username),
    photoUrl: input.photoUrl.trim().slice(0, MAX_LENGTHS.photoUrl),
    about: input.about.trim().slice(0, MAX_LENGTHS.about),
    phoneNumber: input.phoneNumber.trim().slice(0, MAX_LENGTHS.phoneNumber),
  };
}
