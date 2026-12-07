# Security Specification — Rung Royal (Court Piece Online)

## 1. Data Invariants
1. **Identity & PII Isolation**: A player's email is stored exclusively in `/users/{userId}/private/account`, accessible only to the owning user or verified admin (`kamran4949701@gmail.com` with `email_verified == true`). Public leaderboard queries read `/players/{userId}` which contains zero PII.
2. **Starter Coin Cap**: New user profiles in `/users/{userId}` can only be created with `coins == 250`, `wins == 0`, `gamesPlayed == 0`, and `role == 'player'`.
3. **Immutable Ownership & Timestamps**: `uid`, `userId`, `role`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Coin Purchase Integrity**: Players can only create `coinRequests` with `status == 'pending'`, `reviewedBy == ''`, `accountNumber == 'PK12JCMA1708923014949701'`, and allowed `coinsAmount` (`500`, `1500`, `5000`, `15000`). Only verified admin can transition `status` from `'pending'` to `'approved'` or `'rejected'`, and terminal states (`'approved'`, `'rejected'`) are locked.
5. **Bounded Wallet Mutations**: Non-admin updates to `/users/{userId}.coins` are strictly bounded per transaction (`-5000 <= delta <= 10000`, `coins >= 0`) and require an atomic `/matchLedger/{ledgerId}` record via `getAfter`.
6. **Strict List Queries**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid`, `isAdmin()`, or `resource.data.isPublic == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Grant Millions on Signup**: `create /users/{uid}` with `coins: 999999` -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: `create /users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: `create /users/{uid}` with extra `isVip: true` -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: `get /users/{otherUid}/private/account` by non-owner -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: `update /coinRequests/{id}` with `email: 'kamran4949701@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
6. **Self-Approved Coin Request**: `create /coinRequests/{id}` with `status: 'approved'` by player -> `PERMISSION_DENIED`.
7. **Altered IBAN Account**: `create /coinRequests/{id}` with `accountNumber: 'PK00FAKE'` -> `PERMISSION_DENIED`.
8. **Terminal State Re-Approval**: `update /coinRequests/{id}` from `status: 'approved'` to `'pending'` or `'approved'` -> `PERMISSION_DENIED`.
9. **Arbitrary Coin Inflation**: `update /users/{uid}` changing `coins` by `+50000` -> `PERMISSION_DENIED`.
10. **Negative Coin Balance**: `update /users/{uid}` setting `coins: -100` -> `PERMISSION_DENIED`.
11. **Oversized Document ID Poisoning**: `create /coinRequests/{1500_char_id}` -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: `list /coinRequests` without `where('userId', '==', uid)` by non-admin -> `PERMISSION_DENIED`.
