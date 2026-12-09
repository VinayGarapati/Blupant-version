# Blupant Workflows, Simulated Adapters & Open Business Decisions

## Booking & Fulfilment State Machine
`DRAFT -> PAYMENT_PENDING -> PAID -> (SCHEDULED | SEARCHING_PROVIDER) -> PROVIDER_ASSIGNED -> PROVIDER_EN_ROUTE -> PROVIDER_ARRIVED / AWAITING_START_OTP -> IN_PROGRESS -> COMPLETION_REQUESTED -> COMPLETED`

Exceptions:
- `SEARCHING_PROVIDER -> NO_PROVIDER_FOUND`: Triggers automatic full refund (`initiateRefund` with `NO_PROVIDER_FOUND`).
- `PROVIDER_ASSIGNED / PROVIDER_EN_ROUTE -> CANCELLED` (by Provider): Defaults to automatic full refund in prototype (`demo_provider_cancel_outcome = FULL_REFUND`).
- Customer cancellation: Calls server-generated `/cancel-quote` before confirmation.

## Real vs. Simulated Integrations
- **Real in Prototype**: React SPA, Express REST API, MongoDB persistence & replica-set transactions, JWT + Refresh rotation, bcrypt staff password hashing, RBAC & ownership enforcement, atomic first-accept-wins provider claim, atomic equipment stock reservation, append-only ledger entries, PDF invoice generation, Socket.IO + Outbox, file upload/download authorization.
- **Simulated in Prototype**: Login OTP delivery (`MockOtpAdapter` — `123456` only for allowlisted demo accounts in `DEMO_MODE`), Tokenized payment checkout (`MockPaymentAdapter` with HMAC-signed mock webhooks; optional Razorpay Test Mode adapter), GPS tracking (`HYDERABAD_ROUTES` + simulated movement; optional OSM tiles), Dummy CRM (`MockCRMAdapter` + `/demo-crm`), Notifications (`MockNotificationAdapter`), Payout settlements (`Payout` records without live bank transfers).

## Unresolved Original Business Decisions (Documented, Not Hard-Coded as Production Rules)
1. **Partner dual-role policy**: Currently strictly 1 phone = 1 locked role; no public role switch.
2. **Customer cancellation / no-show fee matrix**: Configurable via `AppConfiguration` (`demo_customer_cancel_fee_bps` used strictly for demo exercise).
3. **Forgotten medicines & reports legal restriction**: Enforces customer-owned item declaration; final prohibited items list pending legal sign-off.
4. **Refund approval limits**: Demo threshold `demo_refund_auto_limit_paise` (₹5,000) stored in `AppConfiguration`; maker-checker enforced in `/crm/refunds`.
5. **Provider/Vendor settlement cycle, minimum payout & commission rates**: Ledger tracks `PENDING`/`HELD`/`AVAILABLE`/`PAID`; simulated payout runs on demand.
6. **Vendor equipment deposits & damage deductions**: Conditional deposit toggle supported; damage reports enter `DAMAGE_REVIEW` without auto-deducting deposits.
7. **Provider cancellation refund vs. redispatch sequencing**: Prototype defaults to full refund; redispatch outcome also supported by state machine.
8. **Standalone wheelchair / ambulance checkout**: Disabled as standalone flow per source workbook; offered via C4 equipment add-on.
9. **Completion verification OTP vs. one-tap customer confirmation**: Uses explicit customer confirmation (`POST /bookings/:id/confirm-completion`) per configurable flow.
10. **Emergency SOS escalation protocol**: Displays verified 112/108 dialer guidance without promising live ambulance dispatch.

