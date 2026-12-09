import mongoose from 'mongoose';
import {
  BOOKING_STATUS,
  PROVIDER_SUBTYPES,
  SERVICE_CODES,
} from '../constants/enums.js';

const { Schema } = mongoose;

const serviceCategorySchema = new Schema(
  {
    code: {
      type: String,
      enum: Object.values(SERVICE_CODES),
      required: true,
      unique: true,
    },
    name: { type: String, required: true },
    shortDescription: { type: String, required: true },
    eligibleSubtype: {
      type: String,
      enum: Object.values(PROVIDER_SUBTYPES),
      required: true,
    },
    basePricePaise: { type: Number, required: true },
    hourlyRatePaise: { type: Number, default: 0 },
    taxRateBps: { type: Number, default: 1800 }, // 18% GST demo rate
    platformFeePaise: { type: Number, default: 2900 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const serviceConfigurationSchema = new Schema(
  {
    serviceCode: {
      type: String,
      enum: Object.values(SERVICE_CODES),
      required: true,
      unique: true,
    },
    minDurationMinutes: { type: Number, default: 45 },
    maxDurationMinutes: { type: Number, default: 480 },
    supportedDurationsMinutes: [{ type: Number }],
    requiresGenderPreference: { type: Boolean, default: false },
    requiresMedicalConsent: { type: Boolean, default: false },
    requiresOwnedItemDeclaration: { type: Boolean, default: false },
    allowEquipmentAddon: { type: Boolean, default: true },
    searchTimeoutSeconds: { type: Number, default: 120 },
    providerOfferTimeoutSeconds: { type: Number, default: 30 },
    defaultChecklist: [{ type: String }],
  },
  { timestamps: true }
);

const bookingSchema = new Schema(
  {
    bookingRef: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedProviderId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    serviceCode: {
      type: String,
      enum: Object.values(SERVICE_CODES),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.DRAFT,
      index: true,
    },
    bookingMode: {
      type: String,
      enum: ['IMMEDIATE', 'SCHEDULED'],
      default: 'IMMEDIATE',
    },
    scheduledStartAt: { type: Date, required: true, index: true },
    scheduledEndAt: { type: Date, required: true },
    durationMinutes: { type: Number, default: 60 },

    serviceDetails: {
      hospitalName: String,
      department: String,
      doctorPreference: String,
      appointmentDateTime: Date,
      patientName: String,
      patientPhone: String,
      notes: String,
      pickupAddressText: String,
      dropoffAddressText: String,
      itemDescription: String,
      itemPhotoAttachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment' },
      ownedItemDeclared: Boolean,
      woundType: String,
      doctorsNoteAttachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment' },
      medicalConsentGranted: Boolean,
      conditionNotes: String,
      taskDescription: String,
    },

    addressSnapshot: {
      addressId: { type: Schema.Types.ObjectId, ref: 'Address' },
      label: String,
      line1: String,
      area: String,
      city: String,
      pincode: String,
      coordinates: { type: [Number], default: [78.4071, 17.4326] },
    },

    preferences: {
      providerGender: {
        type: String,
        enum: ['MEN', 'WOMEN', 'OTHERS', 'NO_PREFERENCE'],
        default: 'NO_PREFERENCE',
      },
      accessibilityNeeds: [{ type: String }],
      preferredLanguage: { type: String, enum: ['en', 'te', 'hi'], default: 'en' },
    },

    pricing: {
      currency: { type: String, default: 'INR' },
      baseAmountPaise: { type: Number, required: true, default: 0 },
      durationChargePaise: { type: Number, default: 0 },
      equipmentAmountPaise: { type: Number, default: 0 },
      equipmentDepositPaise: { type: Number, default: 0 },
      platformFeePaise: { type: Number, default: 0 },
      discountPaise: { type: Number, default: 0 },
      taxPaise: { type: Number, default: 0 },
      totalPaise: { type: Number, required: true, default: 0 },
      providerEarningPaise: { type: Number, default: 0 },
      promoCode: { type: String, default: '' },
    },

    paymentStatus: { type: String, default: 'PENDING' },
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', default: null },
    refundStatus: { type: String, default: 'NONE' },

    matchingState: {
      searchStartedAt: Date,
      searchExpiresAt: Date,
      attempts: { type: Number, default: 0 },
      outcome: { type: String, default: '' },
    },

    serviceStartedAt: { type: Date, default: null },
    serviceCompletedAt: { type: Date, default: null },
    completionConfirmedAt: { type: Date, default: null },
    completionNotes: { type: String, default: '' },
    completionProofAttachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment', default: null },
    cancellationReason: { type: String, default: '' },
    cancelledByRole: { type: String, default: null },
    shareToken: { type: String, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ customerId: 1, createdAt: -1 });
bookingSchema.index({ assignedProviderId: 1, status: 1, scheduledStartAt: 1 });
bookingSchema.index({ status: 1, scheduledStartAt: 1 });

const bookingEventSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    eventType: { type: String, required: true },
    fromStatus: { type: String, default: null },
    toStatus: { type: String, default: null },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: 'SYSTEM' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const providerRequestSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'TAKEN_BY_OTHER', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    estimatedEarningPaise: { type: Number, required: true },
    distanceKm: { type: Number, default: 2.4 },
    expiresAt: { type: Date, required: true, index: true },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

providerRequestSchema.index({ providerId: 1, status: 1, expiresAt: 1 });
providerRequestSchema.index({ bookingId: 1, providerId: 1 }, { unique: true });

const providerAvailabilitySchema = new Schema(
  {
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    isOnline: { type: Boolean, default: false },
    workingHours: [
      {
        dayOfWeek: Number,
        startHour: String,
        endHour: String,
      },
    ],
    lastOnlineAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const scheduledJobSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['RESERVED', 'ACTIVE', 'COMPLETED', 'CANCELLED'],
      default: 'RESERVED',
    },
  },
  { timestamps: true }
);

scheduledJobSchema.index({ providerId: 1, status: 1, startAt: 1, endAt: 1 });

const providerLocationSchema = new Schema(
  {
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null, index: true },
    coordinates: { type: [Number], required: true }, // [lng, lat]
    heading: { type: Number, default: 0 },
    etaMinutes: { type: Number, default: 12 },
    distanceRemainingKm: { type: Number, default: 3.2 },
    routeIndex: { type: Number, default: 0 },
    isStale: { type: Boolean, default: false },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const serviceTaskSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    serviceCode: { type: String, enum: Object.values(SERVICE_CODES), required: true },
    checklist: [
      {
        itemId: String,
        label: String,
        completed: { type: Boolean, default: false },
        completedAt: { type: Date, default: null },
      },
    ],
    notes: { type: String, default: '' },
    proofAttachments: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
    appointmentConfirmedRef: { type: String, default: '' },
  },
  { timestamps: true }
);

const serviceVerificationSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    assignedProviderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: {
      type: String,
      enum: ['SERVICE_START', 'SERVICE_END'],
      default: 'SERVICE_START',
    },
    otpPlainDemo: { type: String, select: false }, // Only shown to booking's authorized customer via dedicated endpoint
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    used: { type: Boolean, default: false },
    verifiedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

serviceVerificationSchema.index({ bookingId: 1, purpose: 1, used: 1 });

const reviewSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    tags: [{ type: String }],
    comment: { type: String, default: '', maxlength: 500 },
    tipPaise: { type: Number, default: 0 },
    tipConfirmed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const ServiceCategory = mongoose.model('ServiceCategory', serviceCategorySchema);
export const ServiceConfiguration = mongoose.model('ServiceConfiguration', serviceConfigurationSchema);
export const Booking = mongoose.model('Booking', bookingSchema);
export const BookingEvent = mongoose.model('BookingEvent', bookingEventSchema);
export const ProviderRequest = mongoose.model('ProviderRequest', providerRequestSchema);
export const ProviderAvailability = mongoose.model('ProviderAvailability', providerAvailabilitySchema);
export const ScheduledJob = mongoose.model('ScheduledJob', scheduledJobSchema);
export const ProviderLocation = mongoose.model('ProviderLocation', providerLocationSchema);
export const ServiceTask = mongoose.model('ServiceTask', serviceTaskSchema);
export const ServiceVerification = mongoose.model('ServiceVerification', serviceVerificationSchema);
export const Review = mongoose.model('Review', reviewSchema);

