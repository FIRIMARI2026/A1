# AeroX Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` (including `conversations` and `messages`) requires an authenticated, email-verified user whose `request.auth.uid == userId`.
2. Users cannot list `/users` (prevents scraping emails/PII).
3. `ownerId`, `createdAt`, and `conversationId` are immutable after creation.
4. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
5. Messages under `/users/{userId}/conversations/{convId}/messages/{msgId}` require the parent conversation document to exist and belong to `userId` (Master Gate).
6. All string fields enforce `.size()` bounds and all IDs match `^[a-zA-Z0-9_\-]+$` (length `<= 128`).
7. `plan` is strictly allowlisted to `["free", "pro", "ultra"]`. (Note: For commercial production launch, move plan mutation behind a verified server-side payment webhook.)
8. No shadow/unexpected fields are permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).

## Dirty Dozen Payloads (Must All Be Denied)
1. Unauthenticated read of `/users/{uid}`.
2. Cross-user read of `/users/{otherUid}`.
3. List query on `/users` collection.
4. Profile create with `ownerId != request.auth.uid`.
5. Profile create with `email_verified == false`.
6. Profile create or update with shadow field `isAdmin: true`.
7. Profile create or update with invalid `plan: "enterprise"`.
8. Profile update mutating immutable `ownerId` or `createdAt`.
9. Profile update with `dailyUsedSeconds: 999999` (exceeds 86400s).
10. Conversation create with `title` exceeding 120 chars or forged `createdAt`.
11. Message create when parent conversation does not exist or belongs to another user.
12. Document ID containing invalid characters or length > 128 (ID poisoning).
