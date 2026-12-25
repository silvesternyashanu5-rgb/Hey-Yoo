import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MASTER_EMAILS,
  OFFICIAL_INVITE_EMAIL,
  isMasterEmail,
  canVerifyVip,
  filterInvitedDiscoverableUsers,
  hashContactIdentifier,
  normalizeEmailForHash,
  normalizePhoneForHash,
  buildDirectChatId,
  buildOwnedRoomId,
  createRoomCode,
  getActiveChatCount,
  canOpenAdditionalChat,
  buildInviteMessage,
  buildPersonalInviteUrl,
  parseInviteCodeFromQr,
  parseMasterVerifyCommand,
  sanitizeProfileInput,
} from './masterRules';

test('Master exclusivity allows only the two designated verified emails', () => {
  assert.equal(MASTER_EMAILS.length, 2);
  assert.equal(isMasterEmail('silvesternyashanu69@gmail.com', true), true);
  assert.equal(isMasterEmail('SilvesterNyashanu5@gmail.com', true), true);
  assert.equal(isMasterEmail('silvesternyashanu5@gmail.com', false), false);
  assert.equal(isMasterEmail('other@gmail.com', true), false);
  assert.equal(isMasterEmail(null, true), false);
});

test('Only verified Master accounts can verify users as VIP', () => {
  assert.equal(canVerifyVip('silvesternyashanu69@gmail.com', true), true);
  assert.equal(canVerifyVip('silvesternyashanu5@gmail.com', true), true);
  assert.equal(canVerifyVip('sean@example.com', true), false);
  assert.equal(canVerifyVip('silvesternyashanu5@gmail.com', false), false);
});

test('Search bar returns NO users unless they have been invited, and Master accounts are always hidden', async () => {
  const friendHash = await hashContactIdentifier(normalizeEmailForHash('friend@example.com'));
  const uninvitedHash = await hashContactIdentifier(normalizeEmailForHash('stranger@example.com'));
  const masterHash = await hashContactIdentifier(normalizeEmailForHash('silvesternyashanu5@gmail.com'));

  const directory = [
    {
      uid: 'u1',
      displayName: 'Silvester Master',
      username: 'silvester_m',
      email: 'silvesternyashanu5@gmail.com',
      emailHash: masterHash,
      isMaster: true,
    },
    {
      uid: 'u2',
      displayName: 'Invited Friend',
      username: 'friend_user',
      emailHash: friendHash,
      isMaster: false,
      isDiscoverable: true,
    },
    {
      uid: 'u3',
      displayName: 'Uninvited Stranger',
      username: 'stranger_user',
      emailHash: uninvitedHash,
      isMaster: false,
      isDiscoverable: true,
    },
  ];

  assert.deepEqual(
    filterInvitedDiscoverableUsers(directory, new Set(), '', 'current-user'),
    [],
  );

  const invitedSet = new Set([friendHash, masterHash, 'u1']);
  const results = filterInvitedDiscoverableUsers(directory, invitedSet, '', 'current-user');
  assert.equal(results.length, 1);
  assert.equal(results[0].uid, 'u2');

  assert.equal(
    filterInvitedDiscoverableUsers(directory, invitedSet, 'stranger', 'current-user').length,
    0,
  );
});

test('Phone normalization strips formatting before hashing', () => {
  assert.equal(normalizePhoneForHash('+263 77-123 4567'), '263771234567');
});

test('Direct chat ID is deterministic regardless of participant order', () => {
  const id1 = buildDirectChatId('uid_alpha', 'uid_beta');
  const id2 = buildDirectChatId('uid_beta', 'uid_alpha');
  assert.equal(id1, id2);
  assert.match(id1, /^[a-zA-Z0-9_-]+$/);
});

test('Open Chat Room accounts enforce one active room at a time unless ended', () => {
  assert.equal(canOpenAdditionalChat(false, []), true);
  assert.equal(canOpenAdditionalChat(false, [{ roomStatus: 'active' }]), false);
  assert.equal(canOpenAdditionalChat(false, [{ roomStatus: 'ended' }]), true);
  assert.equal(getActiveChatCount([{ roomStatus: 'ended' }, { roomStatus: 'active' }]), 1);
  // Google accounts can open multiple chats
  assert.equal(canOpenAdditionalChat(true, [{ roomStatus: 'active' }]), true);
});

test('Room IDs and Room Codes conform to valid Firestore ID and length limits', () => {
  const roomId = buildOwnedRoomId('test');
  const roomCode = createRoomCode();
  assert.match(roomId, /^[a-zA-Z0-9_-]{1,128}$/);
  assert.match(roomCode, /^HY-[A-Z0-9]{6}$/);
});

test('Invite message uses real app URL and includes heyyoo.invites@gmail.com', () => {
  const msg = buildInviteMessage('Silvester Nyashanu', 'https://heyyoo.example.com/');
  assert.ok(msg.includes('https://heyyoo.example.com'));
  assert.ok(msg.includes(OFFICIAL_INVITE_EMAIL));
});

test('Master personal chat command parser handles /verify and /unverify', () => {
  assert.deepEqual(parseMasterVerifyCommand('/verify @friend_user'), {
    action: 'grant',
    targetQuery: 'friend_user',
  });
  assert.deepEqual(parseMasterVerifyCommand('/unverify friend_user'), {
    action: 'revoke',
    targetQuery: 'friend_user',
  });
  assert.equal(parseMasterVerifyCommand('hello note'), null);
});

test('Profile sanitization trims and bounds fields to schema limits', () => {
  const clean = sanitizeProfileInput({
    displayName: '  Tendai Moyo  ',
    username: '@tendai_m',
    photoUrl: ' https://example.com/a.jpg ',
    about: '  Hello world  ',
    phoneNumber: ' +263 77 123 4567 ',
  });
  assert.equal(clean.displayName, 'Tendai Moyo');
  assert.equal(clean.username, 'tendai_m');
  assert.equal(clean.phoneNumber, '+263 77 123 4567');
});

test('Personal QR invite URL hides Master UID and builds signed-in user QR URL', () => {
  assert.equal(
    buildPersonalInviteUrl('https://heyyoo.example.com/', 'master_uid_1', true, true),
    'https://heyyoo.example.com',
  );
  assert.equal(
    buildPersonalInviteUrl('https://heyyoo.example.com/', 'guest_local', false, false),
    'https://heyyoo.example.com',
  );
  assert.equal(
    buildPersonalInviteUrl('https://heyyoo.example.com/', 'user_abc123', true, false),
    'https://heyyoo.example.com/?invitedBy=user_abc123',
  );
});

test('QR invite parser decodes personal invites, app links, and rejects unsafe payloads', () => {
  assert.deepEqual(
    parseInviteCodeFromQr('https://heyyoo.example.com/?invitedBy=user_abc123'),
    { type: 'personal', inviterUid: 'user_abc123' },
  );
  assert.deepEqual(
    parseInviteCodeFromQr('heyyoo:invite:friend_42'),
    { type: 'personal', inviterUid: 'friend_42' },
  );
  assert.deepEqual(
    parseInviteCodeFromQr('https://heyyoo.example.com'),
    { type: 'app', url: 'https://heyyoo.example.com/' },
  );
  assert.equal(parseInviteCodeFromQr('javascript:alert(1)'), null);
  assert.equal(parseInviteCodeFromQr('random invalid text'), null);
});
