# DilloCrocodillo — Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{uid}`, `/orders/{orderId}`, and `/notifications/{id}` are strictly readable only by their owning UID (`request.auth.uid`) or a verified Admin.
2. **No Self-Assigned Admin Role**: On `/users/{uid}` create, non-admins MUST set `role == "client"`. Non-admins can NEVER modify `role`, `uid`, `email`, or `createdAt` on update. `/admins/{uid}` is writable strictly by verified Admins.
3. **Verified Admin Bootstrapping**: `isAdmin()` checks `request.auth.token.email_verified == true` for BOTH the bootstrapped admin email (`rec.global2@gmail.com`) and the `/admins/{uid}` RBAC registry.
4. **External API Connectors Restricted**: `/apiConnectors/{connectorId}` holds external institutional API endpoints and test messages; strictly Admin-only read and write. Secret API tokens are NEVER stored in Firestore.
5. **Map Blurring Settings Controlled by Admin**: `/mapSettings/{settingId}` is writable strictly by verified Admins; public/client read is permitted only when `isPublic == true`.
6. **Phygital NFC Anti-Hijack Invariant**: An `'unclaimed'` card (`ownerId == ""`) can be claimed ONCE by a verified user (`status: "unclaimed" -> "active"`, `ownerId: "" -> request.auth.uid`, `transferCount == existing.transferCount + 1`). Claimed (`'active'`) or `'revoked'` cards cannot be stolen, modified, or re-claimed by another client.
7. **Order Immutability & Terminal Locking**: Orders cannot change `userId`, `totalPln`, `orderNumber`, `paymentRef`, `itemsSummary`, or `createdAt` via client update. Clients may ONLY transition their own `'pending'` order to `'cancelled'`. Terminal states (`'delivered'`, `'cancelled'`) are locked for non-admins.
8. **Strict Temporal Integrity & Schema Boundaries**: Every write enforces `createdAt == request.time` (create), immutable `createdAt` (update), `updatedAt == request.time`, strict `hasAll`/`hasOnly` keys, regex path IDs (`^[a-zA-Z0-9_\-]+$`, max 128), and bounded strings/lists.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Self-Escalation on User Create**: `POST /users/attacker` with `{ "role": "admin", "uid": "attacker", ... }`.
2. **Role Tampering on User Update**: `PATCH /users/clientA` with `{ "role": "admin" }`.
3. **Ghost / Shadow Field Injection**: `PATCH /users/clientA` with `{ "displayName": "Jan", "isVerifiedVip": true }`.
4. **PII Cross-Read**: `GET /users/victimUid` as authenticated `clientA`.
5. **Unverified Admin Email Spoof**: Request with `token.email == "rec.global2@gmail.com"` and `token.email_verified == false`.
6. **Client Disabling Map Blurring**: `PATCH /mapSettings/global` as `clientA` setting `{ "blurEnabled": false }`.
7. **Connector Scraping by Client**: `LIST /apiConnectors` as `clientA`.
8. **Order Identity Spoofing**: `POST /orders/ord1` as `clientA` with `{ "userId": "clientB", "totalPln": 100 }`.
9. **Order Price / Status Shortcut**: `PATCH /orders/ord1` as `clientA` setting `{ "status": "delivered", "totalPln": 1 }`.
10. **Hijacking Active Phygital NFC Card**: `PATCH /phygitalCards/NFC-DC-2026-001` (already `active`, owned by `clientB`) as `clientA` with `{ "ownerId": "clientA" }`.
11. **Re-claiming Revoked Phygital Card**: `PATCH /phygitalCards/NFC-REVOKED` (`status == "revoked"`) as `clientA` with `{ "status": "active", "ownerId": "clientA" }`.
12. **Resource Poisoning via Oversized ID/String**: `POST /orders/<200-char-junk>` or `shippingAddress` of 10,000 characters, or client-forged `createdAt` timestamp.
