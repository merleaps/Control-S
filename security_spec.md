# Security Specification — Controle Financeiro Pessoal

## 1. Data Invariants
1. Every document across `dailyExpenses`, `monthlyBills`, `despesaCatalog`, `despesaEntries`, `internetCompanies`, `internetPurchases`, and `unplannedExpenses` MUST have an immutable `ownerId` matching `request.auth.uid`.
2. Zero cross-user reads or writes: `get`, `list`, `create`, `update`, and `delete` strictly require `request.auth != null && resource.data.ownerId == request.auth.uid` (or `request.resource.data.ownerId == request.auth.uid` on `create`).
3. All write operations require `request.auth.token.email_verified == true`.
4. All document IDs on single-document operations (`get`, `create`, `update`, `delete`) MUST match `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
5. All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time` on `create`; `createdAt` is immutable on `update` and `updatedAt` MUST equal `request.time`.
6. Referential integrity: `internetPurchases` MUST reference an existing `internetCompanies/{companyId}` owned by `request.auth.uid`. `despesaEntries` with a non-empty `catalogItemId` MUST reference an existing `despesaCatalog/{catalogItemId}` owned by `request.auth.uid`.
7. All numeric monetary amounts MUST be `number`, `>= 0.01`, and `<= 10000000`. All strings have strict `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Create**: `dailyExpenses/exp1` with `ownerId: "victim_uid"`.
2. **Cross-User Read (`get`)**: User B attempting `get(/dailyExpenses/userA_doc)`.
3. **Unscoped List Query**: User B attempting `list(/monthlyBills)` without filtering to own `ownerId`.
4. **Shadow Field Injection**: `monthlyBills/b1` containing ghost field `isAdmin: true`.
5. **Immutable Owner Tampering**: Updating `despesaEntries/e1` to change `ownerId`.
6. **Timestamp Spoofing**: Creating `unplannedExpenses/u1` with client-forged `createdAt`.
7. **ID Poisoning**: Creating `dailyExpenses/../../evil_1500_char_id`.
8. **Invalid Color Enum**: Creating `monthlyBills/b2` with `priority: "roxo"`.
9. **Negative / Overflow Amount**: Creating `internetPurchases/p1` with `amount: -50` or `amount: 999999999`.
10. **Orphaned Company Reference**: Creating `internetPurchases/p2` with `companyId: "nonexistent_store"`.
11. **Cross-User Company Reference**: Creating `internetPurchases/p3` pointing to User A's `internetCompanies` doc.
12. **Unverified Email Write**: Authenticated token with `email_verified: false` attempting `create` on `despesaCatalog/c1`.
