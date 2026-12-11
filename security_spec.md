# Security Specification — Pollos Tavos Firestore

## 1. Data Invariants
1. **Private Sheet Isolation:** `spreadsheetId` and `spreadsheetUrl` exist ONLY in `/adminConfig/{configId}` and MUST NEVER appear in `/publicCatalog/{catalogId}`. Only verified administrators (`isAdmin()`) may read, create, update, or delete `/adminConfig/{configId}`.
2. **Verified Admin Identity:** Admin access requires `request.auth != null && request.auth.token.email_verified == true` AND either an existing `/admins/$(request.auth.uid)` record or the runtime-bootstrapped admin email (`rrrayas@gmail.com`). Unverified emails (`email_verified: false`) MUST be denied.
3. **No Self-Promotion:** Unprivileged signed-in users MUST NOT create or modify `/admins/{adminId}` documents to grant themselves `role: "admin"`.
4. **Strict Keys & No Ghost Fields:** Every write on `/admins`, `/adminConfig`, and `/publicCatalog` MUST enforce both `keys().hasAll(...)` and `keys().hasOnly(...)`, plus `affectedKeys().hasOnly(...)` on updates.
5. **Temporal & Authorship Integrity:** `createdAt` and `updatedAt` MUST equal `request.time`; `createdAt` is immutable on update; `updatedByUid` / `addedByUid` MUST match `request.auth.uid`.
6. **Path Variable & Payload Bounds:** Document IDs MUST match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. All strings enforce `.size()` bounds, all catalog lists are bounded (`<= 50`), `sitePhotoManifest` `activeSlots` is bounded (`<= 40`), `sitePhotos` `imageData` is bounded (`<= 300000`) and restricted to base64 webp/jpeg/png data URIs, and `list` queries are disabled (`allow list: if false`).
7. **Admin-Only Photo Mutations:** Only verified admins (`isAdmin()`) may create, update, or delete `/sitePhotos/{slotId}` and `/sitePhotoManifest/{manifestId}` documents; public `get` is allowed without exposing admin PII beyond `updatedByUid` (no email).
8. **Admin-Only Maintenance Toggle:** Only verified admins (`isAdmin()`) may create, update, or delete `/siteStatus/maintenance`; public `get` is restricted strictly to `statusId == 'maintenance'` with `list` disabled, `enabled` typed as `bool`, and `message` bounded (`1..240` chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read of `/adminConfig/sheets`** -> `PERMISSION_DENIED` (Customer attempts to steal Google Sheet URL).
2. **Signed-in non-admin read of `/adminConfig/sheets`** -> `PERMISSION_DENIED` (Any Google user tries to read sheet ID).
3. **Spoofed unverified admin email (`email: 'rrrayas@gmail.com', email_verified: false`)** -> `PERMISSION_DENIED` (Email spoofing test).
4. **Self-assigned admin document (`/admins/{attackerUid}` created by attacker)** -> `PERMISSION_DENIED` (Privilege escalation).
5. **Shadow / ghost field on `/adminConfig/sheets` (`isVerified: true`)** -> `PERMISSION_DENIED` (Shadow update test).
6. **Shadow sheet link injected into `/publicCatalog/current` (`spreadsheetUrl` added)** -> `PERMISSION_DENIED` (Public leak prevention).
7. **Author spoofing on `/publicCatalog/current` (`updatedByUid !== request.auth.uid`)** -> `PERMISSION_DENIED` (Identity spoofing).
8. **Backdated or forged server timestamp (`updatedAt: "2020-01-01T00:00:00Z"` or `updatedAt !== request.time`)** -> `PERMISSION_DENIED` (Temporal integrity).
9. **Immutable `createdAt` mutation during `/adminConfig/sheets` update** -> `PERMISSION_DENIED` (Immortal field rule).
10. **Path ID poisoning (`/publicCatalog/bad$id..with..dots` or >128 chars)** -> `PERMISSION_DENIED` (Path variable hardening).
11. **Value poisoning (`spreadsheetUrl: "http://evil.com"` or `/sitePhotos/hero_grill` with `imageData: "javascript:alert(1)"`)** -> `PERMISSION_DENIED` (Regex/type guard).
12. **Collection-wide scraping (`getDocs(collection(db, 'adminConfig'))`, `publicCatalog`, or `sitePhotos`)** -> `PERMISSION_DENIED` (`allow list: if false`).
13. **Non-admin write or invalid `message` length on `/siteStatus/maintenance`** -> `PERMISSION_DENIED`.
