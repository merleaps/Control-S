# Security Specification — Feira do Rolo

## 1. Data Invariants
1. **Identity Integrity**: Every `items/{itemId}` created must have `ownerId == request.auth.uid`. Every `proposals/{proposalId}` created must have `proposerId == request.auth.uid` and `targetOwnerId != request.auth.uid`.
2. **Verified Users Only for Writes**: Every write operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: Public `/users/{userId}` documents contain zero PII (`email`, `whatsapp`, `address`). Private contact details live exclusively in `/users/{userId}/private/contact`, readable and writable only by `request.auth.uid == userId`.
4. **Master Gate on Messages**: `/proposals/{proposalId}/messages/{messageId}` is accessible ONLY if the authenticated user is either `proposerId` or `targetOwnerId` on the parent `/proposals/{proposalId}` document.
5. **Terminal State Locking**: Once an item reaches `status == 'trocado'`, it cannot be edited or deleted. Once a proposal leaves `status == 'pendente'` (`'aceita'`, `'recusada'`, or `'cancelada'`), no further status transitions are permitted.
6. **Relational Integrity**: Every `proposals/{proposalId}` must reference either an existing `/items/{targetItemId}` whose `ownerId == incoming().targetOwnerId`, or one of the 6 static showcase item IDs (`targetOwnerId == 'comunidade_feira'`). If `offeredItemId != ''`, it must exist in `/items/{offeredItemId}` and belong to `request.auth.uid`.
7. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on every write.
8. **Strict Key Allowlists & Size Bounds**: Every document enforces `hasAll` and `hasOnly` on create, `affectedKeys().hasOnly(...)` on action-based updates, and `.size()` caps on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Item Create**: Authenticated user `alice` creates `/items/item1` with `ownerId: "bob"`.
2. **Shadow Field Injection on Item Create**: Authenticated user `alice` creates `/items/item1` with extra ghost field `isFeatured: true`.
3. **Client Timestamp Forgery**: Authenticated user `alice` creates `/items/item1` with a past/future `createdAt` instead of `request.time`.
4. **Path ID Poisoning**: Authenticated user `alice` creates `/items/bad$id..with!chars` violating `^[a-zA-Z0-9_\-]+$`.
5. **Terminal State Bypass on Item**: Owner `alice` tries to update `status` from `'trocado'` back to `'disponivel'`.
6. **Unbounded Array / Type Poisoning**: Owner `alice` submits `wantedCategories` with 10 entries or non-string element `[123]`.
7. **Cross-User PII Read**: Authenticated user `bob` attempts `get` on `/users/alice/private/contact`.
8. **Self-Trade Proposal**: Authenticated user `alice` creates a proposal targeting her own item (`proposerId == targetOwnerId`).
9. **Orphan Proposal Target**: Authenticated user `alice` creates a proposal with `targetItemId: "nonexistent_item_999"`.
10. **Role Escalation on Proposal Update**: Proposer `alice` tries to update her own proposal `status` to `'aceita'` (only `targetOwnerId` may accept/refuse).
11. **Master Gate Bypass on Proposal Messages**: Outsider `charlie` attempts to read or create `/proposals/prop1/messages/msg1` where `charlie` is neither `proposerId`, `targetOwnerId`, nor verified admin.
12. **Unverified Email Write & Admin Spoofing**: User with `email_verified: false` (even matching `edilson.action2@gmail.com`) attempts to read all proposals, write `/siteConfig/main`, or create `/admins/{uid}`.
13. **Non-Admin SiteConfig Tampering / CSS Injection**: Regular user attempts to update `/siteConfig/main` or inject a non-hex color value (`url(...)`) into `primaryColor`.
14. **Self-Assigned Admin Escalation**: Regular user attempts to write `/admins/{uid}` to grant themselves administrator privileges.

