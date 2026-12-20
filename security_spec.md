# Security Specification — LeadConvert CRM

## 1. Data Invariants
1. Every document inside `/workspaces/{ownerUid}/...` must belong strictly to the verified authenticated user matching `ownerUid` (`request.auth.uid == ownerUid && request.auth.token.email_verified == true`).
2. `ownerId` inside every workspace document must equal `request.auth.uid` on create and remain immutable on update.
3. No unauthenticated or non-owner user may read, list, update, or delete any workspace document containing PII (emails, phones, invoices, payments, expenses).
4. Public lead capture submissions write only to `/publicInquiries/{inquiryId}` with strict size/type/allowlist validation; anonymous visitors cannot read, list, update, or delete inquiries.
5. Only the verified bootstrapped Admin email (`arthurbismark43@gmail.com` with `email_verified == true`) can read, list, or delete imported `/publicInquiries` documents.
6. All document IDs are strictly validated via `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-document operations.
7. Every string field enforces `.size()` limits; arrays (`services`, `sources`, `stages`, `lineItems`) enforce bounded `.size() <= MAX`.
8. Server timestamps (`request.time`) are enforced on `createdAt` (create) and `updatedAt` (update) when stored in Firestore.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-tenant read:** User B attempts `get /workspaces/userA/leads/lead-1`.
2. **Blanket list scraping:** User B attempts `list /workspaces/userA/customers`.
3. **Unverified email write:** User with `email_verified: false` attempts `create /workspaces/{uid}/leads/l1`.
4. **Owner spoofing:** User A writes `ownerId: "userB"` into `/workspaces/userA/leads/l1`.
5. **Shadow field injection:** Attacker adds `isAdmin: true` to a `Lead` or `PublicInquiry` payload.
6. **Public inquiry scraping:** Anonymous visitor calls `list /publicInquiries`.
7. **Public inquiry deletion:** Anonymous visitor calls `delete /publicInquiries/inq-1`.
8. **ID poisoning:** Attacker creates `/publicInquiries/` with a 500-char ID or spaces/symbols.
9. **Oversized string bomb:** Attacker submits `notes` with 50,000 characters in `PublicInquiry`.
10. **Negative financial amount:** Attacker creates a `Payment` with `amountGhs: -5000`.
11. **Unbounded line items array:** Attacker submits an `Invoice` with 100 line items (cap is 25).
12. **Client timestamp spoofing:** Attacker submits `createdAt: "2099-01-01T00:00:00Z"` instead of `serverTimestamp()`.
