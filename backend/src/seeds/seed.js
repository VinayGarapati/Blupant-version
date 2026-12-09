import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  EARNINGS_STATUS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_ORDER_STATUS,
  PAYMENT_STATUS,
  PROVIDER_SUBTYPES,
  REFUND_STATUS,
  ROLES,
  SERVICE_CODES,
  STAFF_PERMISSIONS,
  TICKET_STATUS,
} from '../constants/enums.js';
import {
  Address,
  AppConfiguration,
  Booking,
  BookingEvent,
  CustomerProfile,
  DemoScenario,
  EmergencyContact,
  Equipment,
  EquipmentOrder,
  Invoice,
  LedgerEntry,
  Notification,
  PartnerApplication,
  PaymentOrder,
  PaymentTransaction,
  Payout,
  ProviderAvailability,
  ProviderProfile,
  Refund,
  Review,
  ScheduledJob,
  ServiceCategory,
  ServiceConfiguration,
  ServiceTask,
  SupportMessage,
  SupportTicket,
  User,
  VendorProfile,
} from '../models/index.js';
import { generateToken, hashPassword, hmacOtp } from '../utils/crypto.js';

const HYDERABAD_AREAS = [
  { area: 'Jubilee Hills', pincode: '500033', coords: [78.4071, 17.4326] },
  { area: 'Banjara Hills', pincode: '500034', coords: [78.4483, 17.4156] },
  { area: 'Gachibowli', pincode: '500032', coords: [78.3489, 17.4401] },
  { area: 'Madhapur', pincode: '500081', coords: [78.3915, 17.4483] },
  { area: 'Secunderabad', pincode: '500003', coords: [78.4983, 17.4399] },
];

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    logger.warn('Explicit --reset requested: clearing all Blupant collections...');
    await Promise.all([
      User.deleteMany({}),
      CustomerProfile.deleteMany({}),
      ProviderProfile.deleteMany({}),
      VendorProfile.deleteMany({}),
      PartnerApplication.deleteMany({}),
      Address.deleteMany({}),
      EmergencyContact.deleteMany({}),
      ServiceCategory.deleteMany({}),
      ServiceConfiguration.deleteMany({}),
      Equipment.deleteMany({}),
      Booking.deleteMany({}),
      BookingEvent.deleteMany({}),
      ScheduledJob.deleteMany({}),
      ServiceTask.deleteMany({}),
      EquipmentOrder.deleteMany({}),
      PaymentOrder.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      Refund.deleteMany({}),
      LedgerEntry.deleteMany({}),
      Payout.deleteMany({}),
      Invoice.deleteMany({}),
      Notification.deleteMany({}),
      SupportTicket.deleteMany({}),
      SupportMessage.deleteMany({}),
      Review.deleteMany({}),
      AppConfiguration.deleteMany({}),
      DemoScenario.deleteMany({}),
    ]);
  }

  const existingCount = await User.countDocuments();
  if (existingCount > 0 && !reset) {
    logger.info({ existingCount }, 'Database already seeded; skipping (use --reset to rebuild)');
    return { skipped: true };
  }

  // 1. App configurations (clearly marked demo policies)
  await AppConfiguration.insertMany([
    {
      key: 'demo_refund_auto_limit_paise',
      value: 500000,
      description: 'Demo approval limit (INR 5,000) for automatic/simulated refund execution',
      isDemoPolicy: true,
    },
    {
      key: 'demo_customer_cancel_fee_bps',
      value: 1000,
      description: 'Fictional 10% demo cancellation fee after provider assignment',
      isDemoPolicy: true,
    },
    {
      key: 'demo_provider_cancel_outcome',
      value: 'FULL_REFUND',
      description: 'Default prototype outcome for provider cancellation (pending business decision vs redispatch)',
      isDemoPolicy: true,
    },
  ]);

  await DemoScenario.insertMany([
    {
      key: 'FULL_BOOKING_HAPPY_PATH',
      name: 'Customer Booking → Payment → Provider Service → Completion',
      description: 'End-to-end live booking across Customer, Provider, and Vendor.',
    },
    {
      key: 'NO_PROVIDER_REFUND',
      name: 'Search Timeout → Automatic Full Refund',
      description: 'Demonstrates automatic refund trigger when no provider accepts.',
    },
  ]);

  // 2. Service Categories & Configurations (5 canonical services)
  await ServiceCategory.insertMany([
    {
      code: SERVICE_CODES.HOSPITAL_APPOINTMENT,
      name: 'Hospital Appointment',
      shortDescription: 'OPD booking & visit help',
      eligibleSubtype: PROVIDER_SUBTYPES.ASSISTANT,
      basePricePaise: 45000,
      hourlyRatePaise: 0,
      platformFeePaise: 2900,
      sortOrder: 1,
    },
    {
      code: SERVICE_CODES.MEDICINES_REPORTS,
      name: 'Forgotten Medicines & Reports',
      shortDescription: 'Customer-owned item pickup & drop',
      eligibleSubtype: PROVIDER_SUBTYPES.ASSISTANT,
      basePricePaise: 29900,
      hourlyRatePaise: 0,
      platformFeePaise: 2500,
      sortOrder: 2,
    },
    {
      code: SERVICE_CODES.NURSE_WOUND_DRESSING,
      name: 'Nurse / Wound Dressing',
      shortDescription: 'Home nursing & dressing care',
      eligibleSubtype: PROVIDER_SUBTYPES.NURSE,
      basePricePaise: 75000,
      hourlyRatePaise: 0,
      platformFeePaise: 4900,
      sortOrder: 3,
    },
    {
      code: SERVICE_CODES.PHYSIOTHERAPIST,
      name: 'Physiotherapist',
      shortDescription: 'Guided mobility & rehab sessions',
      eligibleSubtype: PROVIDER_SUBTYPES.PHYSIO,
      basePricePaise: 85000,
      hourlyRatePaise: 40000,
      platformFeePaise: 4900,
      sortOrder: 4,
    },
    {
      code: SERVICE_CODES.HOURLY_ASSISTANCE,
      name: 'Hourly Assistance',
      shortDescription: '1–8 hr care companion',
      eligibleSubtype: PROVIDER_SUBTYPES.ASSISTANT,
      basePricePaise: 35000,
      hourlyRatePaise: 30000,
      platformFeePaise: 2900,
      sortOrder: 5,
    },
  ]);

  await ServiceConfiguration.insertMany([
    {
      serviceCode: SERVICE_CODES.HOSPITAL_APPOINTMENT,
      supportedDurationsMinutes: [60, 120, 180],
      defaultChecklist: [
        'Meet patient at entrance or residence',
        'Confirm OPD registration & token receipt',
        'Assist through consultation & pharmacy queue',
        'Upload appointment slip & wrap up',
      ],
    },
    {
      serviceCode: SERVICE_CODES.MEDICINES_REPORTS,
      supportedDurationsMinutes: [60],
      requiresOwnedItemDeclaration: true,
      defaultChecklist: [
        'Verify sealed customer-owned item at pickup',
        'Capture pickup condition photo',
        'Deliver safely to drop-off address',
        'Capture handover confirmation',
      ],
    },
    {
      serviceCode: SERVICE_CODES.NURSE_WOUND_DRESSING,
      supportedDurationsMinutes: [60, 90],
      requiresGenderPreference: true,
      requiresMedicalConsent: true,
      defaultChecklist: [
        'Sanitize workspace & verify dressing supplies',
        'Review patient comfort & doctor note',
        'Perform wound care / dressing per note',
        'Record post-care observation notes',
      ],
    },
    {
      serviceCode: SERVICE_CODES.PHYSIOTHERAPIST,
      supportedDurationsMinutes: [45, 60, 90, 120, 180, 240, 480],
      defaultChecklist: [
        'Assess baseline mobility & comfort',
        'Perform guided therapeutic exercises',
        'Log range-of-motion notes',
        'Share home exercise summary',
      ],
    },
    {
      serviceCode: SERVICE_CODES.HOURLY_ASSISTANCE,
      supportedDurationsMinutes: [60, 120, 180, 240, 300, 360, 420, 480],
      defaultChecklist: [
        'Confirm daily assistance checklist with family',
        'Assist with mobility, meals, or errands',
        'Complete midpoint check-in',
        'Review completion notes before departure',
      ],
    },
  ]);

  // 3. Internal Staff Accounts (hashed passwords via bcrypt)
  const operatorPassHash = await hashPassword('BlupantStaff#2026');
  const approverPassHash = await hashPassword('BlupantApprover#2026');

  const [crmOperator, crmApprover] = await User.insertMany([
    {
      phone: '9000000098',
      name: 'Meera Nair (Demo CRM Operator)',
      role: ROLES.CUSTOMER,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isInternalStaff: true,
      staffPermissions: [
        STAFF_PERMISSIONS.CRM_SUPPORT,
        STAFF_PERMISSIONS.REFUND_MAKER,
        STAFF_PERMISSIONS.DEMO_OPERATOR,
      ],
      passwordHash: operatorPassHash,
      demoAccount: true,
    },
    {
      phone: '9000000099',
      name: 'Vikram Deshmukh (Demo Approver)',
      role: ROLES.CUSTOMER,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isInternalStaff: true,
      staffPermissions: [
        STAFF_PERMISSIONS.CRM_SUPPORT,
        STAFF_PERMISSIONS.PARTNER_APPROVAL,
        STAFF_PERMISSIONS.REFUND_CHECKER,
        STAFF_PERMISSIONS.DEMO_OPERATOR,
      ],
      passwordHash: approverPassHash,
      demoAccount: true,
    },
  ]);

  // 4. 50 Customers (starting with Priya Sharma 9000000001)
  const customerDocs = [];
  for (let i = 1; i <= 50; i++) {
    const phone = i === 1 ? '9000000001' : `9100000${String(i).padStart(3, '0')}`;
    customerDocs.push({
      phone,
      name: i === 1 ? 'Priya Sharma' : `Demo Customer ${i}`,
      gender: i % 2 === 0 ? 'MEN' : 'WOMEN',
      role: ROLES.CUSTOMER,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    });
  }
  const customers = await User.insertMany(customerDocs);

  await CustomerProfile.insertMany(
    customers.map((c, idx) => ({
      userId: c._id,
      city: 'Hyderabad, Telangana',
      medicalNotesConsent: idx === 0,
      medicalNotesSummary: idx === 0 ? 'Prefers ground floor pickup assistance (fictional demo note)' : '',
    }))
  );

  const addressDocs = customers.map((c, idx) => {
    const area = HYDERABAD_AREAS[idx % HYDERABAD_AREAS.length];
    return {
      userId: c._id,
      label: 'Home',
      line1: `Plot ${12 + idx}, Road No ${1 + (idx % 14)}, ${area.area}`,
      area: area.area,
      city: 'Hyderabad',
      pincode: area.pincode,
      coordinates: area.coords,
      isDefault: true,
    };
  });
  const addresses = await Address.insertMany(addressDocs);

  await EmergencyContact.create({
    userId: customers[0]._id,
    name: 'Rohan Sharma',
    relation: 'Spouse',
    phone: '9888888801',
  });

  // 5. 30 Providers (including 9000000002, 9000000003, 9000000004, and Pending 9000000006)
  const providerUsersData = [
    {
      phone: '9000000002',
      name: 'Arjun Kumar',
      gender: 'MEN',
      role: ROLES.PROVIDER,
      providerSubtype: PROVIDER_SUBTYPES.ASSISTANT,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    },
    {
      phone: '9000000003',
      name: 'Ananya Rao',
      gender: 'WOMEN',
      role: ROLES.PROVIDER,
      providerSubtype: PROVIDER_SUBTYPES.NURSE,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    },
    {
      phone: '9000000004',
      name: 'Kiran Reddy',
      gender: 'MEN',
      role: ROLES.PROVIDER,
      providerSubtype: PROVIDER_SUBTYPES.PHYSIO,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    },
    {
      phone: '9000000006',
      name: 'Suresh Verma (Pending Provider)',
      gender: 'MEN',
      role: ROLES.PROVIDER,
      providerSubtype: PROVIDER_SUBTYPES.ASSISTANT,
      approvalStatus: APPROVAL_STATUS.UNDER_REVIEW,
      demoAccount: true,
    },
  ];

  const subtypesCycle = [
    PROVIDER_SUBTYPES.ASSISTANT,
    PROVIDER_SUBTYPES.NURSE,
    PROVIDER_SUBTYPES.PHYSIO,
  ];
  for (let i = 5; i <= 30; i++) {
    const sub = subtypesCycle[i % 3];
    providerUsersData.push({
      phone: `9200000${String(i).padStart(3, '0')}`,
      name: `Demo ${sub.charAt(0) + sub.slice(1).toLowerCase()} ${i}`,
      gender: i % 2 === 0 ? 'WOMEN' : 'MEN',
      role: ROLES.PROVIDER,
      providerSubtype: sub,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    });
  }
  const providers = await User.insertMany(providerUsersData);

  await ProviderProfile.insertMany(
    providers.map((p, idx) => {
      const area = HYDERABAD_AREAS[idx % HYDERABAD_AREAS.length];
      return {
        userId: p._id,
        subtype: p.providerSubtype,
        gender: p.gender === 'WOMEN' ? 'WOMEN' : 'MEN',
        languagesSpoken: ['English', 'Telugu', 'Hindi'],
        ratingAvg: Number((4.6 + (idx % 4) * 0.1).toFixed(1)),
        ratingCount: 12 + idx,
        completedJobsCount: 15 + idx * 2,
        isOnline: p.approvalStatus === APPROVAL_STATUS.APPROVED,
        currentLocation: { type: 'Point', coordinates: area.coords },
      };
    })
  );

  await ProviderAvailability.insertMany(
    providers.map((p) => ({
      providerId: p._id,
      isOnline: p.approvalStatus === APPROVAL_STATUS.APPROVED,
      lastOnlineAt: new Date(),
    }))
  );

  await PartnerApplication.create({
    userId: providers[3]._id, // 9000000006
    targetRole: ROLES.PROVIDER,
    proposedSubtype: PROVIDER_SUBTYPES.ASSISTANT,
    status: APPROVAL_STATUS.UNDER_REVIEW,
    steps: { personalDetails: true, documentsUploaded: true, bankDetails: true, submitted: true },
    reviewerNotes: 'Verification of fictional KYC document in progress.',
  });

  // 6. 10 Vendors (including CarePoint Equipment 9000000005 and Pending Vendor 9000000007)
  const vendorUsersData = [
    {
      phone: '9000000005',
      name: 'CarePoint Equipment',
      role: ROLES.VENDOR,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    },
    {
      phone: '9000000007',
      name: 'MedMobility Supplies (Pending Vendor)',
      role: ROLES.VENDOR,
      approvalStatus: APPROVAL_STATUS.UNDER_REVIEW,
      demoAccount: true,
    },
  ];
  for (let i = 3; i <= 10; i++) {
    vendorUsersData.push({
      phone: `9300000${String(i).padStart(3, '0')}`,
      name: `Hyderabad MedEquip ${i}`,
      role: ROLES.VENDOR,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      demoAccount: true,
    });
  }
  const vendors = await User.insertMany(vendorUsersData);

  await VendorProfile.insertMany(
    vendors.map((v, idx) => ({
      userId: v._id,
      businessName: v.name,
      gstNumber: idx === 0 ? '36AABCC1234D1Z5' : '',
      city: 'Hyderabad',
      addressLine: `${HYDERABAD_AREAS[idx % HYDERABAD_AREAS.length].area}, Hyderabad`,
      ambulancePermitVerified: idx === 0,
    }))
  );

  await PartnerApplication.create({
    userId: vendors[1]._id, // 9000000007
    targetRole: ROLES.VENDOR,
    status: APPROVAL_STATUS.UNDER_REVIEW,
    steps: { personalDetails: true, documentsUploaded: true, bankDetails: true, submitted: true },
    reviewerNotes: 'Awaiting equipment warehouse verification.',
  });

  // 7. 42 Equipment records across vendors (>= 40)
  const equipmentSeeds = [];
  const catalogTemplates = [
    { name: 'Standard Wheelchair', category: EQUIPMENT_CATEGORIES.WHEELCHAIR, price: 35000, unit: 'PER_DAY', img: '/assets/equipment-wheelchair.svg' },
    { name: 'Folding Travel Wheelchair', category: EQUIPMENT_CATEGORIES.WHEELCHAIR, price: 42000, unit: 'PER_DAY', img: '/assets/equipment-wheelchair.svg' },
    { name: 'Reclining Comfort Wheelchair', category: EQUIPMENT_CATEGORIES.WHEELCHAIR, price: 55000, unit: 'PER_DAY', img: '/assets/equipment-wheelchair.svg' },
    { name: 'Portable Patient Stretcher', category: EQUIPMENT_CATEGORIES.STRETCHER, price: 65000, unit: 'PER_DAY', img: '/assets/equipment-stretcher.svg' },
    { name: 'ICU Transfer Ambulance (Eligible)', category: EQUIPMENT_CATEGORIES.AMBULANCE, price: 220000, unit: 'PER_TRIP', img: '/assets/equipment-ambulance.svg' },
  ];

  let eqSeq = 1;
  for (const v of vendors.filter((u) => u.approvalStatus === APPROVAL_STATUS.APPROVED)) {
    for (const tpl of catalogTemplates) {
      equipmentSeeds.push({
        vendorId: v._id,
        sku: `EQ-${String(eqSeq++).padStart(3, '0')}`,
        name: tpl.name,
        category: tpl.category,
        description: `${tpl.name} supplied by ${v.name} (fictional demo inventory)`,
        imageUrl: tpl.img,
        priceUnit: tpl.unit,
        rentalPricePaise: tpl.price,
        depositEnabled: tpl.category !== EQUIPMENT_CATEGORIES.WHEELCHAIR,
        depositPaise: tpl.category === EQUIPMENT_CATEGORIES.AMBULANCE ? 100000 : 50000,
        totalQuantity: 10,
        availableQuantity: 8,
        isAvailable: true,
      });
    }
  }
  const equipments = await Equipment.insertMany(equipmentSeeds);

  // 8. 105 Bookings across statuses + financial records + scheduled jobs + reviews
  const bookingStatusesCycle = [
    BOOKING_STATUS.COMPLETED,
    BOOKING_STATUS.COMPLETED,
    BOOKING_STATUS.SCHEDULED,
    BOOKING_STATUS.PROVIDER_ASSIGNED,
    BOOKING_STATUS.IN_PROGRESS,
    BOOKING_STATUS.CANCELLED,
    BOOKING_STATUS.NO_PROVIDER_FOUND,
  ];
  const serviceCodesList = Object.values(SERVICE_CODES);
  const createdBookings = [];

  for (let i = 1; i <= 105; i++) {
    const cust = customers[(i - 1) % customers.length];
    const addr = addresses[(i - 1) % addresses.length];
    const svc = serviceCodesList[(i - 1) % serviceCodesList.length];
    const status = i <= 4
      ? [
          BOOKING_STATUS.COMPLETED,
          BOOKING_STATUS.PROVIDER_ASSIGNED,
          BOOKING_STATUS.SCHEDULED,
          BOOKING_STATUS.NO_PROVIDER_FOUND,
        ][i - 1]
      : bookingStatusesCycle[i % bookingStatusesCycle.length];

    const provider =
      svc === SERVICE_CODES.NURSE_WOUND_DRESSING
        ? providers[1] // Ananya Rao
        : svc === SERVICE_CODES.PHYSIOTHERAPIST
          ? providers[2] // Kiran Reddy
          : providers[0]; // Arjun Kumar

    const hasProvider = [
      BOOKING_STATUS.COMPLETED,
      BOOKING_STATUS.PROVIDER_ASSIGNED,
      BOOKING_STATUS.IN_PROGRESS,
    ].includes(status);

    const startOffsetHours = status === BOOKING_STATUS.SCHEDULED ? 24 + i : -i * 2;
    const startAt = new Date(Date.now() + startOffsetHours * 3600 * 1000);
    const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);

    const b = await Booking.create({
      bookingRef: `BP-${4900 + i}`,
      customerId: cust._id,
      assignedProviderId: hasProvider ? provider._id : null,
      serviceCode: svc,
      status,
      bookingMode: status === BOOKING_STATUS.SCHEDULED ? 'SCHEDULED' : 'IMMEDIATE',
      scheduledStartAt: startAt,
      scheduledEndAt: endAt,
      durationMinutes: 60,
      serviceDetails: {
        hospitalName: svc === SERVICE_CODES.HOSPITAL_APPOINTMENT ? 'Apollo Hospitals, Jubilee Hills' : undefined,
        department: 'General Medicine',
        patientName: cust.name,
        notes: 'Demo seeded booking record',
        pickupAddressText: addr.line1,
        dropoffAddressText: 'Care Clinic, Banjara Hills',
        itemDescription: 'Prescription reports folder',
        ownedItemDeclared: true,
        woundType: 'Post-op dressing',
        medicalConsentGranted: true,
        conditionNotes: 'Knee mobility follow-up',
        taskDescription: '2-hour home care assistance',
      },
      addressSnapshot: {
        addressId: addr._id,
        label: addr.label,
        line1: addr.line1,
        area: addr.area,
        city: addr.city,
        pincode: addr.pincode,
        coordinates: addr.coordinates,
      },
      pricing: {
        currency: 'INR',
        baseAmountPaise: 45000,
        durationChargePaise: 0,
        equipmentAmountPaise: i === 1 || i === 2 ? 35000 : 0,
        equipmentDepositPaise: 0,
        platformFeePaise: 2900,
        discountPaise: 0,
        taxPaise: 8622,
        totalPaise: i === 1 || i === 2 ? 91522 : 56522,
        providerEarningPaise: 36000,
      },
      paymentStatus: status === BOOKING_STATUS.CANCELLED && i % 2 === 0 ? PAYMENT_STATUS.FAILED : PAYMENT_STATUS.PAID,
      refundStatus: status === BOOKING_STATUS.NO_PROVIDER_FOUND ? REFUND_STATUS.REFUNDED : 'NONE',
      serviceStartedAt: status === BOOKING_STATUS.IN_PROGRESS || status === BOOKING_STATUS.COMPLETED ? startAt : null,
      serviceCompletedAt: status === BOOKING_STATUS.COMPLETED ? endAt : null,
      completionConfirmedAt: status === BOOKING_STATUS.COMPLETED ? endAt : null,
    });

    createdBookings.push(b);

    // Financial records for first 25 bookings so ledger, payments, refunds, invoices, payouts are richly populated
    if (i <= 25) {
      const po = await PaymentOrder.create({
        orderRef: `PAY-SEED-${i}`,
        bookingId: b._id,
        customerId: cust._id,
        providerGateway: 'MOCK',
        providerOrderId: `mock_seed_${i}`,
        amountPaise: b.pricing.totalPaise,
        paymentMethod: i % 2 === 0 ? 'CARD' : 'UPI',
        paymentTokenRef: `tok_seed_${i}`,
        maskedInstrument: i % 2 === 0 ? 'Visa •••• 4242' : 'priya@demoupi',
        status: b.paymentStatus === PAYMENT_STATUS.FAILED ? PAYMENT_STATUS.FAILED : PAYMENT_STATUS.PAID,
        idempotencyKey: `seed_pay_${i}`,
        paidAt: b.paymentStatus === PAYMENT_STATUS.PAID ? startAt : null,
      });
      b.paymentOrderId = po._id;
      await b.save();

      if (b.paymentStatus === PAYMENT_STATUS.PAID) {
        await PaymentTransaction.create({
          paymentOrderId: po._id,
          bookingId: b._id,
          providerTxnId: `mock_txn_seed_${i}`,
          amountPaise: b.pricing.totalPaise,
          status: PAYMENT_STATUS.PAID,
          paymentMethod: po.paymentMethod,
          paymentTokenRef: po.paymentTokenRef,
        });

        await Invoice.create({
          invoiceNumber: `INV-${b.bookingRef}`,
          bookingId: b._id,
          customerId: cust._id,
          billingName: cust.name,
          lineItems: [
            { label: `${svc} Assistance`, quantity: 1, unitPaise: 45000, totalPaise: 45000 },
            { label: 'Platform Fee', quantity: 1, unitPaise: 2900, totalPaise: 2900 },
          ],
          subtotalPaise: 47900,
          taxPaise: 8622,
          totalPaise: b.pricing.totalPaise,
          refundAdjustmentPaise: status === BOOKING_STATUS.NO_PROVIDER_FOUND ? b.pricing.totalPaise : 0,
          paymentStatus: status === BOOKING_STATUS.NO_PROVIDER_FOUND ? 'REFUNDED' : 'PAID',
        });
      }

      if (status === BOOKING_STATUS.NO_PROVIDER_FOUND) {
        await Refund.create({
          refundRef: `RFD-SEED-${i}`,
          bookingId: b._id,
          paymentOrderId: po._id,
          customerId: cust._id,
          amountPaise: b.pricing.totalPaise,
          reason: 'No provider available within search window',
          triggerType: 'NO_PROVIDER_FOUND',
          status: REFUND_STATUS.REFUNDED,
          processedAt: new Date(),
        });
      }

      if (status === BOOKING_STATUS.COMPLETED && hasProvider) {
        await LedgerEntry.create({
          entryRef: `LED-SEED-P-${i}`,
          accountUserId: provider._id,
          accountRole: ROLES.PROVIDER,
          bookingId: b._id,
          entryType: 'SERVICE_EARNING',
          direction: 'CREDIT',
          amountPaise: b.pricing.providerEarningPaise,
          earningStatus: i <= 5 ? EARNINGS_STATUS.AVAILABLE : EARNINGS_STATUS.PAID,
          description: `Completed job ${b.bookingRef}`,
        });
        await Review.create({
          bookingId: b._id,
          customerId: cust._id,
          providerId: provider._id,
          rating: 5,
          tags: ['Punctual', 'Caring'],
          comment: 'Very helpful and polite support during hospital visit.',
        });
      }

      if (hasProvider && [BOOKING_STATUS.PROVIDER_ASSIGNED, BOOKING_STATUS.IN_PROGRESS].includes(status)) {
        await ScheduledJob.create({
          bookingId: b._id,
          providerId: provider._id,
          startAt,
          endAt,
          status: status === BOOKING_STATUS.IN_PROGRESS ? 'ACTIVE' : 'RESERVED',
        });
        await ServiceTask.create({
          bookingId: b._id,
          providerId: provider._id,
          serviceCode: svc,
          checklist: [
            { itemId: 'step_1', label: 'Meet patient at entrance', completed: true },
            { itemId: 'step_2', label: 'Verify visit details', completed: false },
          ],
        });
      }
    }
  }

  // 9. Seed Vendor Equipment Orders for CarePoint Equipment (9000000005)
  const carePointEq = equipments[0];
  await EquipmentOrder.insertMany([
    {
      orderRef: 'EQO-9001',
      bookingId: createdBookings[1]._id,
      customerId: customers[0]._id,
      vendorId: vendors[0]._id,
      equipmentId: carePointEq._id,
      equipmentName: carePointEq.name,
      category: carePointEq.category,
      quantity: 1,
      durationUnits: 1,
      rentalAmountPaise: 35000,
      vendorEarningPaise: 29750,
      status: EQUIPMENT_ORDER_STATUS.REQUESTED,
      deliveryAddress: createdBookings[1].addressSnapshot,
      handoverOtpDemo: '4582',
      handoverOtpHash: hmacOtp('EQO-9001', 'HANDOVER', '4582'),
    },
    {
      orderRef: 'EQO-9002',
      bookingId: createdBookings[0]._id,
      customerId: customers[0]._id,
      vendorId: vendors[0]._id,
      equipmentId: carePointEq._id,
      equipmentName: carePointEq.name,
      category: carePointEq.category,
      quantity: 1,
      durationUnits: 1,
      rentalAmountPaise: 35000,
      vendorEarningPaise: 29750,
      status: EQUIPMENT_ORDER_STATUS.COLLECTION_PENDING,
      deliveryAddress: createdBookings[0].addressSnapshot,
      handoverOtpDemo: '7714',
      handoverOtpHash: hmacOtp('EQO-9002', 'HANDOVER', '7714'),
      deliveredAt: new Date(Date.now() - 3 * 3600 * 1000),
      collectionRequestedAt: new Date(),
    },
  ]);

  await LedgerEntry.create({
    entryRef: 'LED-SEED-V-1',
    accountUserId: vendors[0]._id,
    accountRole: ROLES.VENDOR,
    bookingId: createdBookings[0]._id,
    entryType: 'VENDOR_EQUIPMENT_EARNING',
    direction: 'CREDIT',
    amountPaise: 29750,
    earningStatus: EARNINGS_STATUS.AVAILABLE,
    description: 'Equipment rental earning EQO-9002',
  });

  // 10. Sample Payouts
  await Payout.insertMany([
    {
      payoutRef: 'SET-SEED-P1',
      partnerUserId: providers[0]._id,
      partnerRole: ROLES.PROVIDER,
      amountPaise: 144000,
      status: 'PAID',
      maskedDestination: 'XXXX-5678',
      settlementRef: 'DEMO-UTR-884210',
      settledAt: new Date(Date.now() - 48 * 3600 * 1000),
    },
    {
      payoutRef: 'SET-SEED-V1',
      partnerUserId: vendors[0]._id,
      partnerRole: ROLES.VENDOR,
      amountPaise: 119000,
      status: 'PAID',
      maskedDestination: 'XXXX-9012',
      settlementRef: 'DEMO-UTR-884211',
      settledAt: new Date(Date.now() - 48 * 3600 * 1000),
    },
  ]);

  // 11. Notifications & Support Tickets
  await Notification.insertMany([
    {
      userId: customers[0]._id,
      category: 'BOOKING',
      title: 'Provider assigned',
      preview: `Arjun Kumar is assigned to booking ${createdBookings[1].bookingRef}.`,
      linkRoute: `/customer/bookings/${createdBookings[1]._id}/assigned`,
      referenceId: createdBookings[1].bookingRef,
    },
    {
      userId: customers[0]._id,
      category: 'REFUND',
      title: 'Refund processed',
      preview: 'Demo refund processed for your unmatched booking.',
      linkRoute: `/customer/bookings/${createdBookings[3]._id}`,
      referenceId: createdBookings[3].bookingRef,
      isRead: true,
    },
    {
      userId: providers[0]._id,
      category: 'BOOKING',
      title: 'New scheduled job',
      preview: `Upcoming hospital appointment ${createdBookings[1].bookingRef}.`,
      linkRoute: '/provider/jobs',
      referenceId: createdBookings[1].bookingRef,
    },
  ]);

  const ticket = await SupportTicket.create({
    ticketRef: 'TKT-DEMO-101',
    userId: customers[0]._id,
    userRole: ROLES.CUSTOMER,
    bookingId: createdBookings[0]._id,
    category: 'BOOKING',
    subject: 'Question about wheelchair collection timing',
    description: 'Could you confirm when the vendor will collect the wheelchair after completion?',
    callbackNumberMasked: '+91 ******0001',
    status: TICKET_STATUS.IN_PROGRESS,
    externalCrmId: 'MOCK-CRM-TKT-DEMO-101',
    assignedStaffId: crmOperator._id,
    staffNotes: 'Coordinated with CarePoint Equipment vendor.',
  });

  await SupportMessage.insertMany([
    {
      ticketId: ticket._id,
      senderId: customers[0]._id,
      senderType: 'USER',
      body: 'Could you confirm when the vendor will collect the wheelchair after completion?',
    },
    {
      ticketId: ticket._id,
      senderId: crmOperator._id,
      senderType: 'CRM_AGENT',
      body: 'Hi Priya, CarePoint Equipment has queued collection for today afternoon.',
    },
  ]);

  logger.info(
    {
      customers: customers.length,
      providers: providers.length,
      vendors: vendors.length,
      equipments: equipments.length,
      bookings: createdBookings.length,
      staffOperator: crmOperator.phone,
      staffApprover: crmApprover.phone,
    },
    'Blupant demo seed completed'
  );

  return { skipped: false };
}

// Allow running directly via `node src/seeds/seed.js [--reset]`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const reset = process.argv.includes('--reset');
  connectDatabase()
    .then(() => seedDatabase({ reset }))
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'Seed failed');
      process.exit(1);
    });
}

