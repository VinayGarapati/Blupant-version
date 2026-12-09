---
version: alpha
name: Blupant
description: Mobile healthcare assistance and partner operations design system
colors:
  primary: '#1456C0'
  primary-pressed: '#10449A'
  on-primary: '#FFFFFF'
  primary-container: '#E8F1FF'
  secondary: '#08766D'
  secondary-container: '#E4F5F1'
  background: '#F6F8FC'
  surface: '#FFFFFF'
  text: '#13243B'
  text-secondary: '#465B73'
  border: '#D5DFEC'
  control-border: '#72839A'
  success: '#136B46'
  success-container: '#E6F6ED'
  warning: '#855100'
  warning-container: '#FFF2D5'
  error: '#B42335'
  error-container: '#FDECEF'
  disabled: '#E5EAF1'
  disabled-text: '#53647A'
  focus: '#1456C0'
typography:
  display:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
  heading:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
  section:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  body:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  label:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  caption:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
  amount:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  pill: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
motion:
  quick:
    duration: 150ms
    timingFunction: ease-out
  standard:
    duration: 220ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.md}'
    typography: '{typography.label}'
    height: 52px
    padding: 16px
  button-primary-pressed:
    backgroundColor: '{colors.primary-pressed}'
    textColor: '{colors.on-primary}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.primary}'
    rounded: '{rounded.md}'
    height: 52px
  button-destructive:
    backgroundColor: '{colors.error}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.md}'
    height: 52px
  button-disabled:
    backgroundColor: '{colors.disabled}'
    textColor: '{colors.disabled-text}'
    rounded: '{rounded.md}'
    height: 52px
  input:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.md}'
    height: 52px
    padding: 12px
  card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.lg}'
    padding: 16px
  navigation:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-secondary}'
    height: 72px
  selected-tab:
    backgroundColor: '{colors.primary-container}'
    textColor: '{colors.primary}'
    rounded: '{rounded.pill}'
  status-success:
    backgroundColor: '{colors.success-container}'
    textColor: '{colors.success}'
    rounded: '{rounded.pill}'
  status-warning:
    backgroundColor: '{colors.warning-container}'
    textColor: '{colors.warning}'
    rounded: '{rounded.pill}'
  status-error:
    backgroundColor: '{colors.error-container}'
    textColor: '{colors.error}'
    rounded: '{rounded.pill}'
  status-info:
    backgroundColor: '{colors.primary-container}'
    textColor: '{colors.primary}'
    rounded: '{rounded.pill}'
---

# Blupant — mobile app UI/UX design specification

## Overview

Design a single, mobile-first healthcare assistance and service marketplace for India. Customers book practical hospital assistance, customer-owned item transport, nursing, physiotherapy, hourly assistance and eligible equipment/transport. Approved Providers (Assistant, Nurse or Physio) accept and fulfil jobs. Approved Vendors manage equipment, delivery and collection. This is an operational service, not a diagnostic app or a promise of emergency medical response.

**Creative direction:** reassuring, approachable, precise, contemporary. Combine a calm blue-and-white healthcare identity with the task-focused clarity of a modern service marketplace. Use restrained teal accents, generous whitespace, clear typography, simple line illustrations and recognizable icons. Make booking and safety actions effortless for older adults, caregivers, patients, and busy field staff. Prioritize trust and comprehension over decoration.

**Scope and provenance:** 44 canonical screen IDs are preserved from `Blupant App Workflow.xlsx` (S1–S9, C0–C17, P1–P11, V1–V6). Additional state variants and support subflows below are design recommendations. The workbook is the authority for business rules; the visual identity, navigation and sample copy are proposed because no existing brand assets were supplied. Use a simple text wordmark “Blupant”; do not invent an official logo, accreditation or medical claims.

**Platform:** Android-first, compatible with iOS. Render high-fidelity 390 × 844 logical-pixel mobile frames, with native safe areas and responsive constraints. Also check 360 px and 430 px widths and enlarged text. Light theme for this initial design. Do not generate a marketing website, desktop admin panel or public role chooser.

## Colors

- Primary blue: main actions, active navigation, progress indicators and links. White text on primary buttons.
- Deep ink: headings, monetary amounts and important information. Muted slate: secondary copy, labels, timestamps.
- Off-white background with white content surfaces and subtle borders; selected cards have a pale blue fill and blue outline.
- Teal: supportive healthcare accents and non-critical illustration details, not a second competing CTA color.
- Green: confirmed/completed/available; amber: awaiting action, processing or delay; red: failure, destructive action and SOS. Always combine semantic colors with words and icons.
- Use the stronger control border for unfilled inputs, focus/selection cues and interactive outlines. Pale borders are for decorative separation only. Keep normal text contrast at least 4.5:1 and meaningful non-text UI at least 3:1.

## Typography

Use Inter for English; Noto Sans Telugu and Noto Sans Devanagari for Telugu and Hindi, with equivalent visual hierarchy and adequate line height. Use native script rather than transliteration. Sentence case throughout. Use 24 px titles, 20 px sections, 16 px readable body and 14 px labels; 12 px captions only for nonessential metadata. Critical instructions and consent text must not be caption-sized. Use tabular numerals for OTP, duration, ETA and rupee amounts. Use Indian currency formatting (₹1,250; ₹1,00,000) and localized date/time formats. Allow wrapping and text scaling without clipping.

## Layout

- Four-column mobile grid, 16 px outer margins, 12 px gutters, 4/8 px spacing rhythm. Use 24 px between sections and 12–16 px within groups.
- Screen shell: status bar/safe area, 56 px app bar, scrollable body, fixed bottom action or navigation where appropriate. Keep bottom actions above system inset and keyboard; avoid hiding content.
- Minimum 48 × 48 px touch targets, including icon buttons, chips, stars, OTP controls and toggles. One dominant action per screen. Secondary actions use outline or text treatment. Destructive actions are separated and confirmed.
- Forms: single column, visible labels, hints, clear required/optional markers, inline errors, logical keyboard and focus order. Dates and time slots use accessible native pickers. Preserve entered data when navigating backward.
- Booking steps: compact progress label and bar for C1–C6; post-payment steps C7–C14 use status timelines rather than implying a continuous form. Show the booking reference on active service and payment screens. No bottom navigation during critical checkout/OTP steps; allow safe return to active booking after payment.
- Role-specific root tabs (proposed): Customer — Home, Bookings, Help, Profile; Provider — Home, Jobs, Earnings, Profile; Vendor — Inventory, Orders, Earnings, Help. Vendor Orders is a list wrapper around V3–V5, not an extra canonical workbook ID; expose Settings/account through the top bar. Provider Help is accessible from app bar and Profile; all roles have notifications.
- Map screens: readable map with route and destination markers, bottom status sheet, ETA and contact actions. Avoid covering map attribution or essential controls. Provide a text status/address alternative when map data is unavailable.

## Elevation & Depth

Use flat surfaces with 1 px borders by default. Reserve subtle shadow (0 2px 8px rgba(19,36,59,0.06)) for sticky action bars, map sheets and elevated active job cards. Modal sheets use a dimmed backdrop and clear dismiss/confirmation controls. Avoid glass effects, excessive floating cards, dramatic shadows and decorative gradients.

## Shapes

12 px rounded buttons/inputs, 16 px cards, 24 px top corners on bottom sheets, pill status chips. Prefer consistent 24 px outline icons with 2 px strokes (Material Symbols Outlined or equivalent). Service tiles use 40–48 px icon plates; use calendar/hospital, parcel, nurse, movement/physio, clock and wheelchair/ambulance symbols. Photos should look authentic and respectful; use generic fictional people only. Do not rely on photos to communicate provider verification.

## Motion & Micro-interaction

Use short 150–220 ms transitions for selection, expansion and sheet navigation. Use lightweight skeletons for loading lists, not indefinite spinners without explanatory text. Search animation and countdown must have readable text, and reduced-motion alternative. Countdown is based on server state, not a decorative fake timer. Show feedback for saving, uploading, verifying, paying, accepting and completing; prevent duplicate submission and reconcile uncertain payment/job acceptance states before offering retry. Preserve state after backgrounding or reconnecting.

## Voice & Content Strategy

Use plain, reassuring, actionable language. Address the user respectfully; avoid alarming or promotional language. Examples: “Finding an available provider”, “Payment received”, “Your provider has arrived”, “Refund initiated”, “We couldn't verify your payment yet”. Avoid claims such as “guaranteed arrival”, “instant refund” or “100% safe”. Use role-appropriate nouns (assistant, nurse, physiotherapist, vendor) rather than calling every provider an assistant. Show actual verified status, not fabricated badges. Explain why location, identity or medical details are requested before permission prompts. No sensitive information in push previews by default. All amounts, dates, photos, names and location data used in prototypes are fictional and labeled as examples when needed.

## Components

### Core component library

| Component | Design and behavior |
|---|---|
| Primary button | Full-width or contextual; 52 px minimum height; bold readable label; loading and disabled variants. |
| Secondary / danger button | Outline blue secondary; destructive red only on final confirmation. SOS is clearly labeled with a distinct emergency icon. |
| App bar | Back, title, optional contextual action; root screen wordmark/location and notifications. |
| Bottom navigation | Four destinations per role, icon + label; active tint and accessible selected indicator; no role switching. |
| Service tile | Icon, service name, concise description; selected state with check icon; wrap long labels. |
| Status chip | Text + semantic icon; use consistent state vocabulary across roles. |
| Booking/job card | Service icon, booking ID, status, patient/task location as permitted, schedule, amount or earnings where relevant; clear next action. |
| Form controls | Text field, phone prefix, multiline text, search, radio, checkbox, segmented choices, slot picker, date picker; error text below input. |
| OTP | Six digits for login, four for service start; completion verification as configured; support paste/autofill and screen-reader instructions; never confuse the purposes. |
| Upload | Label, permitted file type/size from configuration, preview, remove, retry, progress and rejection reason. Camera/gallery permission requested only when necessary. |
| Price breakdown | Itemized rows, subtotal, taxes, promo, total; aligned rupee amounts, clear payment CTA. |
| Timeline | Completed/current/upcoming steps with words and icons; timestamps when available. |
| Map + bottom sheet | Provider position, destination, ETA, last update, textual alternative, contact and safety actions. |
| Incoming request | Full attention sheet with service, distance, earnings, timer and two clear actions; no misleading urgency. |
| Rating | Five labeled stars, optional chips and comment; optional tip only where enabled and explicitly confirmed. |
| Confirmation dialog | Title, consequence, safe back/cancel action, specific confirm label. |
| Empty/error/offline state | Meaningful title, description, recovery action; never display fake location, fake payment or fake availability. |
| Ledger row | Booking/order reference, date, amount, status, breakdown; pending/held/available/paid distinguished. |
| Support ticket | Category, linked booking, text, upload, callback number, ticket reference and status timeline. |

### Cross-screen state patterns

For every relevant screen provide loading, empty, validation, offline, server error and retry variants. Preserve data except on explicit discard; for sensitive uploads avoid unsafe local retention. On stale data show last update. Use a persistent banner for lost connectivity during active tasks. For money, use server-confirmed state; do not show success based only on a client callback. For location denied, allow manual address where possible; provider online mode requires required location permission and explains its purpose. Permission-denied states include a settings link when applicable. A failed request must not silently create duplicates.

## Do's and Don'ts

- Do prioritize the next action, current status, total cost and help access; don't overwhelm patients with dense dashboards.
- Do use accessible language, large controls and labeled icons; don't communicate status by color alone.
- Do preserve one account/one server-authorized role; don't render a role switcher or grant access from a UI selection.
- Do keep sensitive identity, patient and financial data scoped to authorized users; don't show Aadhaar/PAN, medical details, OTPs or full bank numbers in lists or notifications.
- Do distinguish prepaid service payment from earnings, refunds, deposits and tips; don't invent charges or payout commitments.
- Do show safety and support actions prominently during active service; don't imply SOS guarantees an ambulance or emergency dispatch. Provide a clearly separate emergency guidance state with locally verified information before release.
- Do use the same UI primitives across all roles; don't create three unrelated brand themes.

## Product architecture and navigation

One phone number maps to one locked account role. On login the server returns role, provider subtype and approval status. Existing valid sessions route directly to the appropriate home. New ordinary users become Customers; partner applications start from a “Join as partner” link/web form, then Admin assigns the role after KYC. Pending/rejected partners see application status and support, not active job/inventory operations. The UI must not bypass server authorization. Role changes and bank changes go through verified support approval. The final policy for role changes is pending.

- Shared: S1 → S2 → S3 → S4 → S5 for new customers → C0. Existing approved customer → C0, provider → P2, vendor → V2. Pending partner → S6; onboarding via P1/V1 as authorized. S7/S8/S9 accessible where authorized.
- Customer: C0 → C1 → C2 → C3 → C4 → C5 → C6 → C7 → C8 → C9 → C10 → C11 → C12 → C13 → C14. C15 links to details, tracking, cancellation, invoice and help; C16 handles cancellation; C17 account.
- Provider: P1 → S6 → P2 → P3 → P4 → P5 → P6 → P7 → P9. P8 scheduled jobs, P10 profile, P11 cancellation. P3 acceptance is decided by server lock.
- Vendor: V1 → S6 → V2 → V3 → V4 → V5 → V6; proposed Orders wrapper shows active and collection requests.
- Scheduled bookings: after payment use appropriate confirmed/scheduled or awaiting assignment state as determined by server; do not show an immediate live journey before the slot. Reschedule only for scheduled bookings subject to server policy and conflict validation.
- Support: any help CTA opens S8, prefilled with the current booking/payment reference if available. All help goes through the app backend to CRM; no CRM brand or direct integration exposed in UI.

## Shared screens — 9

| ID / screen | High-fidelity layout and interaction |
|---|---|
| S1 — Splash | Centered Blupant wordmark on white, small progress indicator and accessible loading label. Check session; route by server status. Offline retry variant. |
| S2 — Language | Title “Choose your language”; three large radio cards: English, తెలుగు, हिंदी; sticky Continue. Selected language persists. |
| S3 — Login | Wordmark, “Enter your mobile number”, +91 prefix, 10-digit input, Send OTP, terms/privacy links and discreet Join as partner link. Loading, invalid number and network errors. |
| S4 — Verify OTP | Masked number, edit number link, six-digit code, 30-second resend cooldown, Verify. Incorrect/expired OTP and resend error states; route only on verified response. |
| S5 — Create account | Name, gender with inclusive options, unchecked Terms and Privacy consent, Continue. Ordinary sign-up creates Customer; consent recorded. |
| S6 — Partner application status | KYC timeline and status: Under review, More information needed, Approved, Rejected. Explain reason where available; Contact support and authorized document correction. Block operational screens until approval. |
| S7 — Notifications | Grouped by date, unread markers, booking/payment/support notifications, Mark all read. Tap opens authorized relevant detail. Empty state. |
| S8 — Help and support | Raise a query, Call us, Chat; ticket list with Open/In progress/Resolved. Query form: category, auto-linked booking, description, optional photos, callback number; submit and show ticket number. Ticket details/status and failed submit variants. |
| S9 — Settings | Language, notification toggles, Terms, Privacy, Delete account request. Deletion is a support request requiring review of financial/record obligations; confirmation explains this. |

## Customer screens — 18

| ID / screen | High-fidelity layout and interaction |
|---|---|
| C0 — Home | Location selector and bell, greeting, concise assistance headline, 2-column service grid, upcoming booking card with status/next action, Help and Profile through bottom nav. Add hourly assistance tile from Service Fields. Equipment tile opens appropriate booking/equipment path; no unsupported standalone checkout assumed. |
| C1 — Choose service | Step 1, service cards with icons and short explanations; Continue after selection. Hospital appointment, forgotten medicines/reports, nurse, physiotherapist, hourly assistance; equipment entry leads to configured path. |
| C2 — Service details | Step 2, dynamic forms defined below; progress and sticky Continue, saved address selection, relevant consent and upload states. |
| C3 — Preferences | Step 3; provider gender Men, Women, Others, No preference; accessibility/physical assistance needs and preferred language. Explain these are matching preferences, not guarantees. |
| C4 — Add equipment | Step 4; nearby available items (wheelchair, stretcher, ambulance where eligible), item image, price unit, quantity/duration as applicable, add/remove, Skip. Clearly mark optional. Inventory or pricing changes require reconfirmation. |
| C5 — Price summary | Step 5; service/schedule/address summary and Edit links, base charge, time/distance, vendor items, taxes, promo input, total and Proceed to pay. Show only backend quotes; clear any configured deposit separately. |
| C6 — Payment | Step 6; order total, Razorpay checkout handoff for UPI/card/net banking/wallet as supported; prepaid only. Payment pending, success, failed, cancelled and duplicate-verification states. No dispatch before confirmed payment. |
| C7 — Finding provider | Search illustration or simple radar, textual status, booking ref, server countdown if available, Cancel booking. Radius expansion shown only if actually reported. No provider found → refund initiated state and booking/help actions. |
| C8 — Provider assigned | Verified assignment card: name, photo, role/subtype, rating, vehicle if applicable, ETA/status; masked Call, Chat, Cancel, Share trip, SOS. Link to tracking. Reassignment state if provider cancels, with refund outcome from server. |
| C9 — Live tracking | Map, provider marker, destination, ETA, bottom provider sheet, call/chat and safety controls. Stale/offline/location unavailable variant with text updates. |
| C10 — Start service OTP | Large four-digit OTP, “Share only with your assigned provider when they arrive”, booking ID, verification-waiting state. No OTP in notifications or shared-trip link. |
| C11 — Service in progress | Status timeline, elapsed timer for hourly service, task summary, relevant provider details, Chat, SOS. Timer only after verified start; display server-derived elapsed time and offline indicator. |
| C12 — Confirm completion | Completion summary, permitted proof photo/receipt, end OTP or Confirm button as configured, Report an issue option. Do not automatically confirm because proof exists. |
| C13 — Rate and review | Provider card, accessible five-star rating, tag chips, optional comment, optional tip if enabled; Submit review and optional Skip. Tip payment requires explicit confirmation; no auto-selected tip. |
| C14 — Invoice | Booking ID, service and vendor items on one itemized bill, taxes and payment status, Download PDF, Raise an issue (S8 prefilled). Refund adjustment as returned by ledger. |
| C15 — Bookings | Upcoming, Completed, Cancelled tabs; cards with date, service, reference, amount/status. Detail variants: Track, Reschedule (scheduled only), Cancel, Invoice, Get help according to state. Empty tabs. |
| C16 — Cancel booking | Display refund quote and fee breakdown provided by backend, reason list, explicit Confirm cancellation, safe Go back. If quote unavailable, fetch or show support; never invent a fee. Show cancellation/refund status after confirmation. |
| C17 — Profile | Name, saved addresses, emergency contact, medical info for relevant services only, payment history, Settings and Logout. Sensitive medical information behind explicit consent/access control. |

### C2 service-specific form variants

| Service | Fields and special states |
|---|---|
| Hospital appointment booking | Search hospital; department/doctor; preferred date/time; patient name and phone; notes. Search results, no results, and final “Appointment booked” detail with confirmed slot and receipt (not a promise that preference is available). |
| Forgotten medicines or reports | Pickup address, item description, drop address, optional item photo, declaration: “Customer-owned items only; no prescription medicine purchase.” Restrict unsupported items under confirmed legal policy. |
| Nurse / wound dressing | Patient details, wound type, doctor's notes upload, address, date/time slot, gender preference. Explicit sensitive-data consent, upload progress/error, no diagnosis or treatment claims. Reuse gender preference in C3 without requiring duplicate entry. |
| Physiotherapist | Duration (45 min, 1 hr, 1.5 hr and supported durations up to 8 hr), start slot, address, condition notes. Display time-based quote from backend. |
| Hourly assistance | Duration 1–8 hr (supported choices), start slot, address, task description. Scheduled jobs matched to available nearby providers. |

Wheelchair/ambulance are listed on the workbook home, but no standalone booking form is defined. Treat them as optional C4 vendor items until the standalone service, ambulance eligibility and emergency routing rules are confirmed. Show “Request equipment” as an entry into a configured workflow, not a fictional emergency dispatch flow.

## Provider screens — 11

| ID / screen | High-fidelity layout and interaction |
|---|---|
| P1 — Onboarding | Multi-section form: personal details, selfie, Aadhaar/PAN, bank or UPI, police verification; professional registration certificate for nurse/physio. Save progress securely, document upload/validation, Submit for review. Show only masked identifiers and review status through S6. |
| P2 — Home | Large Online/Offline toggle with location-sharing explanation; today’s earnings, active job card, scheduled jobs; bell and help. Only online providers receive new requests. Offline and permission-denied variants. |
| P3 — Incoming request | Focused modal: service type, distance, estimated earning, server countdown (20 s only an example), Accept and Reject. Accept loading, expired, Already taken and network failure variants. First server-confirmed accept wins. |
| P4 — Navigate | Map route, destination and ETA, Open in Google Maps, masked Call customer, I've arrived. Share location only as authorized; arriving updates customer status. |
| P5 — Start service | Enter customer's four-digit start OTP, Verify and start. Incorrect/expired code and retry/support states. No start until validated. |
| P6 — Task screen | Service checklist, timer for hourly work, photo proof, Chat, SOS, Report a problem. Hospital: confirm appointment slot/details and receipt; item transport: pickup and handover photos; nurse/physio: notes and consent steps; hourly: task checklist. |
| P7 — Complete job | Final note/photo as applicable, Mark complete; awaiting customer confirmation, confirmed and disputed states. Earnings update only after completion rules met. |
| P8 — Scheduled jobs | List/calendar date grouping, time, duration and earning; Accept slot, conflict warning. Server blocks overlapping accepts. Empty and accepted states. |
| P9 — Earnings | Today/week selectors, earnings summary, per-job ledger, balance, payout history. Show Request payout only if configured. Pending/held/available/paid status and failed payout support. |
| P10 — Profile | Role/subtype, ratings, documents, masked bank/UPI, support-approved bank change request, Settings, Logout. No switch role. |
| P11 — Cancel job | Reason list, consequence notice only if confirmed policy, explicit confirmation. Dispatch pool/reassignment and customer updates according to backend outcome. |

## Vendor screens — 6

| ID / screen | High-fidelity layout and interaction |
|---|---|
| V1 — Onboarding | Business details, optional GST, items, vehicle/permit documents for ambulance, bank details; uploads, Submit for Admin review; pending status S6. Mask financial details. |
| V2 — Inventory | Inventory cards with item photo/name, per-hour/day price, quantity and availability toggle; add/edit item sheet; deposit field only if enabled. Empty, unavailable, low-stock and save-error states. Only available items offered. |
| V3 — Incoming item request | Item, pickup/drop point, duration, earnings, server countdown, Accept/Reject; expired, Already taken and error variants. Server locks request. |
| V4 — Deliver | Navigation map/address, I've arrived, customer handover OTP, condition photo, verification status and confirmation. Receipt may be confirmed by customer/provider according to backend. |
| V5 — Collect | Collection request when service ends, navigate, condition check OK/Damaged, photo evidence, Item returned. Damage review/dispute and any deposit deduction only per approved rules; no automatic unverified charge. |
| V6 — Earnings | Per-order breakdown, balance, payout list, Download statement, support. Pending items, held disputes/damage, paid and failed payout variants. |

## Support, money and safety subflows

### Help and CRM

Design S8 variants for query creation, ticket submission success, ticket list/detail and call/chat handoff. Categories can be proposed (booking, payment/refund, service issue, account, safety, other), but final categories are configurable. Send support requests through the app backend, associating user ID, role, phone, booking and payment IDs; display only relevant reference data. Show Open → In progress → Resolved; no claim of resolution until received from backend. Known email/WhatsApp requests can be linked server-side. No direct CRM credentials or agent/admin UI in this app. Use one support adapter concept, independent of chosen CRM.

### Refunds

- No provider found or provider cancellation is an automatic full refund trigger in the workbook; provider cancellation also mentions redispatch. Keep both states visible in prototype as alternative server outcomes, but flag the sequencing conflict for founder decision. Never present both refund and active paid redispatch as confirmed simultaneously without a resolved rule.
- Customer cancellation: show server-provided refund amount and reasons, then confirmation. No default fee/no-show calculation.
- Service dispute: S8 ticket; customer-facing status can show review/approved/refund initiated/processed/failed as supplied by backend. Duplicate or failed payment refunds follow verification.
- Manual refund approval is outside app scope: agent requests, maker-checker approval by authorized manager or Finance, Razorpay refund API, ledger reversal, notifications. Customer sees amount, original payment method (masked), reference, expected time only when confirmed, and Get help. No wallet refund option unless enabled later.

### Partner payouts

P9 and V6 show completed-job earnings, pending, held, available balance, paid settlements and payout history from ledger; show settlement date and reference only when available. Settlement cycles, thresholds, damage deductions, and request-payout option are undecided. Payouts go to verified bank/UPI using configured payment infrastructure. Bank detail changes require support and verification, not a direct edit. Keep payment/refund and earnings statuses distinct.

### Safety and privacy

Show SOS and support during active service; an SOS confirmation sheet explains actual actions and allows access to verified emergency options. Do not imply dispatch capability absent from requirements. Mask personal contact information through call/chat. Shared trip uses limited booking tracking information, with no patient details or OTP. Collect consent for medical information; show purpose, access and privacy information before upload. Never use actual personal documents or clinical images in generated mockups. Retention, legal transport restrictions and emergency protocols require review before release.

## Stitch generation plan

Import this file as the design system and use it as the reference for each generation batch. Generate distinct editable mobile screens rather than a collage or dashboard. Use screen frame names `S1 — Splash`, `C0 — Home`, `P2 — Home`, etc. Keep IDs in frame names rather than user-facing headers. Use realistic but fictional copy, no lorem ipsum; avoid fabricated guarantees, fees or policies. Start with representative core screens, then reuse their visual components.

| Batch | Frames / variants |
|---|---|
| 1 — Foundation | S1–S5, C0, C1, P2, V2; establish brand, typography, cards, form controls, app bars and role navigation. |
| 2 — Customer checkout | C2 (five service form variants), C3–C7; price, checkout and payment/search exception states. |
| 3 — Customer fulfilment | C8–C17; map, OTP, timer, completion, review, invoice, booking tabs, cancellation, profile. |
| 4 — Provider operations | P1, P3–P11; subtype-specific documents/task variants, live job, schedule conflicts and earnings. |
| 5 — Vendor operations | V1, V3–V6; inventory edit and Orders list variants, delivery, collection, damage and earnings. |
| 6 — Shared and exception states | S6–S9; ticket and refund details; pending/failed states, permission denial, offline and accessibility variants. |

Copy-ready first prompt:

> Create the Blupant mobile app UI using the attached DESIGN.md as the source of truth. Generate Batch 1 only as separate high-fidelity mobile frames at 390 × 844: S1–S5, C0, C1, P2 and V2. Use the defined blue/teal visual identity and role-specific navigation. Preserve screen IDs in frame names, build consistent reusable components, use realistic fictional Indian sample data, and follow the locked-role authentication rules. Do not add role switching, pay-later, unsupported medical claims, or unapproved policies. Show a coherent, accessible design with prominent primary actions and native safe areas. After establishing the design system, use the same style for the subsequent batches in DESIGN.md.

For later batches: “Generate Batch [number] from DESIGN.md as separate screens. Reuse the existing Blupant design system and components. Include the specified state variants and connect the logical prototype transitions. Do not change prior approved styles.”

### Prototype and design QA

- Verify all 44 canonical screen IDs are represented and no unauthorized navigation connects role roots.
- Verify customer payment precedes dispatch, provider start OTP precedes task/timer, and completion verification precedes earnings release per configured rules.
- Test scheduled and immediate service, search timeout, payment ambiguity, cancellation, refund, support, provider conflict/Already taken, vendor damage and payout holds.
- Verify all primary actions, back paths, disabled/empty/error states and ticket links; show no dead-end without recovery.
- Review contrast, touch target sizes, focus order, screen-reader labels, text scaling, Telugu/Hindi wrapping and reduced motion.
- Check no fictional prices, refund timelines, penalties, clinical guarantees, role badges or personal data can be mistaken for approved production rules.
- This file specifies UI and prototype behavior; it does not implement authentication, payment, dispatch, clinical compliance, backend security or integrations.

## Open business decisions before release

| Decision | UI until resolved |
|---|---|
| 1. Can partners also be customers? | Keep one role per account; no role switch. Separate-account policy pending. |
| 2. Cancellation fees/no-show | Show server quote, no hard-coded rules. |
| 3. Legal item carrying restrictions | Show customer-owned declaration; restrict services according to confirmed policy. |
| 4. Refund approval limits | Keep limits in back office, not consumer UI. |
| 5. Settlement cycle/minimum payout | Show actual ledger status; no fixed cycle or threshold. |
| 6. Vendor deposits/damage | Conditional fields and review state; no fixed deposit or deduction. |
| 7. Role-change process | Support request only; final approval/phone rules pending. |
| 8. Provider cancellation penalty/rating | Conditional policy copy; no hard-coded penalty. |
| 9. Wallet refund | Not shown unless approved and implemented. |
| 10. Refund timeline | Use confirmed payment-provider/bank estimate only. |

Additional UX clarifications: standalone wheelchair/ambulance booking versus C4 add-on; provider cancellation refund versus reassignment sequencing; scheduled-booking dispatch timing; SOS escalation and emergency transport protocol; configured completion OTP length and partner payout/tip permissions. The source workbook does not settle these; design safe conditional states, not invented rules.

Source: Blupant App Workflow.xlsx — App Rules, Shared Screens, Customer Screens, Service Fields, Provider Screens, Vendor Screens, CRM Queries, Refund Triggers, Refund Steps, Payouts and Decisions. Format reference: https://github.com/google-labs-code/design.md (YAML design tokens plus Markdown rationale).
