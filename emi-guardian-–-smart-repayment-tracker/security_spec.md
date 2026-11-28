# Security Specification — EMI Guardian

## 1. Data Invariants
1. **Strict User Isolation (PII & Financial Privacy)**: No authenticated user can read, list, create, update, or delete another user's `users`, `loans`, `payments`, or `cashflow` documents.
2. **Identity Integrity**: Every document created in `loans` and `payments` must carry `userId == request.auth.uid`, and `userId` is immutable after creation.
3. **Referential Integrity on Payments**: A `payment` document cannot be created unless its referenced `loanId` exists after the batch (`existsAfter`) and belongs to `request.auth.uid` (`getAfter(...).data.userId == request.auth.uid`).
4. **Terminal State Locking on Payments**: Once a `payment` reaches `status == "Paid"`, it cannot be reverted to `"Pending"` or modified.
5. **No Shadow Fields**: Every collection enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on update.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` is immutable.
7. **Path & Value Boundaries**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). All strings have strict `.size()` bounds; numeric amounts are bounded and validated.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Loan Read**: `GET /loans/loan_1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Loan Read**: `GET /loans/loan_victim` where `resource.data.userId == "victim_uid"` as `"attacker_uid"` -> `PERMISSION_DENIED`.
3. **Unfiltered Collection Scrape**: `LIST /loans` without `where("userId", "==", auth.uid)` -> `PERMISSION_DENIED`.
4. **PII Directory Enumeration**: `LIST /users` as any authenticated user -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: `CREATE /loans/loan_x` with `userId: "victim_uid"` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: `CREATE /loans/loan_x` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Orphaned Payment Creation**: `CREATE /payments/pay_x` referencing a nonexistent `loanId` or another user's `loanId` -> `PERMISSION_DENIED`.
8. **Terminal State Tampering**: `UPDATE /payments/pay_paid` where `existing.status == "Paid"` attempting to set `status: "Pending"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `CREATE /loans/loan_x` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Owner Tampering**: `UPDATE /loans/loan_mine` attempting to change `userId` -> `PERMISSION_DENIED`.
11. **Path ID Poisoning**: `CREATE /loans/bad$id!with*invalid` -> `PERMISSION_DENIED`.
12. **Negative / Oversized Numeric Poisoning**: `CREATE /loans/loan_x` with `emiAmount: -500` or `loanName` > 100 chars -> `PERMISSION_DENIED`.
