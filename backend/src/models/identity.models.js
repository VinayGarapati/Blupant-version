import mongoose from 'mongoose';
import {
  APPROVAL_STATUS,
  PROVIDER_SUBTYPES,
  ROLES,
  STAFF_PERMISSIONS,
} from '../constants/enums.js';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    gender: {
      type: String,
      enum: ['MEN', 'WOMEN', 'OTHERS', 'PREFER_NOT_TO_SAY'],
      default: 'PREFER_NOT_TO_SAY',
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'te', 'hi'],
      default: 'en',
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
      default: ROLES.CUSTOMER,
    },
    providerSubtype: {
      type: String,
      enum: [...Object.values(PROVIDER_SUBTYPES), null],
      default: null,
    },
    approvalStatus: {
      type: String,
      enum: Object.values(APPROVAL_STATUS),
      default: APPROVAL_STATUS.APPROVED,
    },
    isInternalStaff: { type: Boolean, default: false },
    staffPermissions: [
      { type: String, enum: Object.values(STAFF_PERMISSIONS) },
    ],
    passwordHash: { type: String, select: false, default: null },
    isActive: { type: Boolean, default: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    demoAccount: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, approvalStatus: 1 });

const authSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    revoked: { type: Boolean, default: false },
    revokedReason: { type: String, default: null },
    replacedByHash: { type: String, default: null },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const otpChallengeSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    purpose: {
      type: String,
      enum: ['LOGIN', 'REGISTER', 'STAFF_LOGIN'],
      default: 'LOGIN',
    },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    used: { type: Boolean, default: false },
    resendAvailableAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpChallengeSchema.index({ phone: 1, purpose: 1, createdAt: -1 });

const customerProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    city: { type: String, default: 'Hyderabad, Telangana' },
    defaultAddressId: { type: Schema.Types.ObjectId, ref: 'Address', default: null },
    medicalNotesConsent: { type: Boolean, default: false },
    medicalNotesSummary: { type: String, default: '', maxlength: 500 },
    notificationPrefs: {
      inApp: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      whatsapp: { type: Boolean, default: true },
      email: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

const providerProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    subtype: {
      type: String,
      enum: Object.values(PROVIDER_SUBTYPES),
      required: true,
    },
    serviceCompatibility: [{ type: String }],
    languagesSpoken: [{ type: String }],
    gender: {
      type: String,
      enum: ['MEN', 'WOMEN', 'OTHERS'],
      default: 'MEN',
    },
    ratingAvg: { type: Number, default: 4.8 },
    ratingCount: { type: Number, default: 0 },
    completedJobsCount: { type: Number, default: 0 },
    isOnline: { type: Boolean, default: false, index: true },
    locationPermissionGranted: { type: Boolean, default: true },
    maskedAadhaar: { type: String, default: 'XXXX-XXXX-1234' },
    maskedPan: { type: String, default: 'XXXXX1234X' },
    maskedBankAccount: { type: String, default: 'XXXX-5678' },
    upiHandle: { type: String, default: 'partner@demoupi' },
    registrationNumber: { type: String, default: '' },
    vehicleType: { type: String, default: 'Two-Wheeler' },
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [78.4867, 17.385], // [lng, lat] Hyderabad
      },
    },
  },
  { timestamps: true }
);

providerProfileSchema.index({ currentLocation: '2dsphere' });
providerProfileSchema.index({ subtype: 1, isOnline: 1 });

const vendorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    gstNumber: { type: String, default: '' },
    city: { type: String, default: 'Hyderabad' },
    addressLine: { type: String, default: 'Banjara Hills, Hyderabad' },
    maskedBankAccount: { type: String, default: 'XXXX-9012' },
    upiHandle: { type: String, default: 'vendor@demoupi' },
    ambulancePermitVerified: { type: Boolean, default: false },
    ratingAvg: { type: Number, default: 4.7 },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [78.4483, 17.4156],
      },
    },
  },
  { timestamps: true }
);

vendorProfileSchema.index({ location: '2dsphere' });

const partnerApplicationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    targetRole: { type: String, enum: [ROLES.PROVIDER, ROLES.VENDOR], required: true },
    proposedSubtype: {
      type: String,
      enum: [...Object.values(PROVIDER_SUBTYPES), null],
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(APPROVAL_STATUS),
      default: APPROVAL_STATUS.UNDER_REVIEW,
    },
    steps: {
      personalDetails: { type: Boolean, default: true },
      documentsUploaded: { type: Boolean, default: false },
      bankDetails: { type: Boolean, default: false },
      submitted: { type: Boolean, default: false },
    },
    documents: [
      {
        docType: String,
        maskedRef: String,
        attachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment' },
        status: { type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED'], default: 'PENDING' },
      },
    ],
    reviewerNotes: { type: String, default: '' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const addressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, required: true, default: 'Home' },
    line1: { type: String, required: true },
    landmark: { type: String, default: '' },
    area: { type: String, default: 'Jubilee Hills' },
    city: { type: String, default: 'Hyderabad' },
    pincode: { type: String, default: '500033' },
    coordinates: {
      type: [Number],
      default: [78.4071, 17.4326], // [lng, lat]
    },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const consentRecordSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
    consentType: {
      type: String,
      enum: ['TERMS_PRIVACY', 'MEDICAL_INFO', 'OWNED_ITEMS_DECLARATION', 'LOCATION_SHARING'],
      required: true,
    },
    granted: { type: Boolean, required: true },
    version: { type: String, default: 'demo-v1.0' },
    grantedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const emergencyContactSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    relation: { type: String, default: 'Family' },
    phone: { type: String, required: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
export const AuthSession = mongoose.model('AuthSession', authSessionSchema);
export const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);
export const CustomerProfile = mongoose.model('CustomerProfile', customerProfileSchema);
export const ProviderProfile = mongoose.model('ProviderProfile', providerProfileSchema);
export const VendorProfile = mongoose.model('VendorProfile', vendorProfileSchema);
export const PartnerApplication = mongoose.model('PartnerApplication', partnerApplicationSchema);
export const Address = mongoose.model('Address', addressSchema);
export const ConsentRecord = mongoose.model('ConsentRecord', consentRecordSchema);
export const EmergencyContact = mongoose.model('EmergencyContact', emergencyContactSchema);

