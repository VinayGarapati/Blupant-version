# Blupant Database Schema Inventory (44 Collections)

All monetary amounts (`baseAmountPaise`, `taxPaise`, `totalPaise`, `amountPaise`, `rentalPricePaise`, etc.) are stored in **integer paise** (`INR * 100`). All timestamps are stored in UTC.

## Collections by Domain
1. **Identity & Profiles**: `users`, `authsessions` (TTL), `otpchallenges` (TTL), `customerprofiles`, `providerprofiles` (`2dsphere` index on `currentLocation`), `vendorprofiles` (`2dsphere`), `partnerapplications`, `addresses`, `consentrecords`, `emergencycontacts`.
2. **Services & Bookings**: `servicecategories`, `serviceconfigurations`, `bookings` (`bookingRef` unique, compound `{customerId, createdAt}`, `{assignedProviderId, status, scheduledStartAt}`), `bookingevents`, `providerrequests` (unique `{bookingId, providerId}`), `provideravailabilities`, `scheduledjobs`, `providerlocations`, `servicetasks`, `serviceverifications`, `reviews`.
3. **Vendor Operations**: `equipments` (compound `{category, isAvailable, availableQuantity}`), `equipmentreservations`, `equipmentorders`, `equipmentconditionreports`, `damagereports`.
4. **Financial Records**: `paymentorders` (`idempotencyKey` unique), `paymenttransactions` (`providerTxnId` unique), `paymentevents` (`eventKey` unique), `refunds`, `ledgerentries` (append-only financial ledger), `payouts`, `invoices`.
5. **Communication & Support**: `notifications`, `conversations`, `messages`, `supporttickets`, `supportmessages`, `attachments`.
6. **Operational**: `auditlogs`, `idempotencyrecords` (TTL), `outboxevents` (lease-locked durable event queue), `demoscenarios`, `appconfigurations`.

