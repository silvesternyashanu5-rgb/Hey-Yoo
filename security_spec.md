# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Master Identity Exclusivity**: Only authenticated, email-verified users whose email (lowercased) is `silvesternyashanu69@gmail.com` or `silvesternyashanu5@gmail.com` satisfy `isMaster()`.
2. **Master Maximum Privacy**: Master accounts must NEVER be written to `/directory/{uid}` (`allow create, update: if !isMaster()`), and `/users/{uid}` is strictly readable only by the profile owner or a Master (`allow get: if isOwner(uid) || isMaster(); allow list: if isMaster()`).
3. **VIP / Verification Authority**: Only `isMaster()` can set or modify `isVip` on `/users/{uid}` or `/directory/{uid}`. Regular users creating their own profile must set `isVip == false` and `isMaster == false`, and cannot modify `isVip` or `isMaster` during profile updates.
4. **Master Personal Chat Isolation**: `/master_chats/{noteId}` is strictly denied (`get`, `list`, `create`, `update`, `delete`) for all non-Master users.
5. **Chat, Owned Room & Call Scoping**: Users can only read, list, create, or message in `/chats/{chatId}` or `/calls/{callId}` if their `request.auth.uid` is one of the two `participantIds`, and `/users/{uid}/rooms/{roomId}` is strictly scoped to `isOwner(uid)` with terminal locking when `status == 'ended'`.
6. **Temporal & Schema Integrity**: All `createdAt` / `updatedAt` timestamps must equal `request.time`, all document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and shadow/extra keys are rejected by `hasOnly`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-VIP Escalation on Create**: Regular user attempts to create `/users/{uid}` with `isVip: true`. -> Must be `PERMISSION_DENIED`.
2. **Self-Master Escalation on Create**: Regular user attempts to create `/users/{uid}` with `isMaster: true`. -> Must be `PERMISSION_DENIED`.
3. **Shadow VIP Update**: Regular user updates `/users/{uid}` changing `displayName` AND sneaking `isVip: true` into `affectedKeys`. -> Must be `PERMISSION_DENIED`.
4. **Master Directory Exposure**: Master user or impersonator attempts to write a Master account into `/directory/{uid}` so it would appear in search. -> Must be `PERMISSION_DENIED`.
5. **Unverified Email Spoof**: User with `email: 'silvesternyashanu5@gmail.com'` and `email_verified: false` attempts to list `/users` or write `/master_chats`. -> Must be `PERMISSION_DENIED`.
6. **Non-Master Reading Master Chat**: Regular verified user attempts `get` or `list` on `/master_chats`. -> Must be `PERMISSION_DENIED`.
7. **PII Snooping on `/users`**: Regular user A attempts `get` on `/users/{userB}` or `list` on `/users`. -> Must be `PERMISSION_DENIED`.
8. **Cross-Tenant Chat Injection**: User C attempts to read or create a message in `/chats/A_B/messages/m1` where C is not in `participantIds`. -> Must be `PERMISSION_DENIED`.
9. **Spoofed Sender ID**: Participant A creates a message in `/chats/A_B/messages/m1` with `senderId: userB`. -> Must be `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User creates a chat message with backdated `createdAt` != `request.time`. -> Must be `PERMISSION_DENIED`.
11. **Oversized ID Poisoning**: User attempts write with a 500-character document ID containing invalid characters (`../admin`). -> Must be `PERMISSION_DENIED`.
12. **Terminal Room Bypass**: User attempts to modify or append a message into an owned room `/users/{uid}/rooms/{roomId}` after `status == 'ended'`. -> Must be `PERMISSION_DENIED`.
