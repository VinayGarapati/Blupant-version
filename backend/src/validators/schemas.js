import { z } from 'zod';
import {
  EQUIPMENT_CATEGORIES,
  PROVIDER_SUBTYPES,
  SERVICE_CODES,
  TICKET_STATUS,
} from '../constants/enums.js';

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, ''))
  .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number');

export const requestOtpSchema = z.object({
  phone: phoneSchema,
  purpose: z.enum(['LOGIN', 'REGISTER']).default('LOGIN'),
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  purpose: z.enum(['LOGIN', 'REGISTER']).default('LOGIN'),
});

export const staffLoginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(6),
});

export const registerSchema = z.object({
  phone: phoneSchema,
  registrationToken: z.string().min(10),
  name: z.string().trim().min(2).max(120),
  gender: z.enum(['MEN', 'WOMEN', 'OTHERS', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
  preferredLanguage: z.enum(['en', 'te', 'hi']).default('en'),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept Terms & Privacy policy' }),
  }),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  gender: z.enum(['MEN', 'WOMEN', 'OTHERS', 'PREFER_NOT_TO_SAY']).optional(),
  preferredLanguage: z.enum(['en', 'te', 'hi']).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  medicalNotesConsent: z.boolean().optional(),
  medicalNotesSummary: z.string().max(500).optional(),
  notificationPrefs: z
    .object({
      inApp: z.boolean().optional(),
      sms: z.boolean().optional(),
      whatsapp: z.boolean().optional(),
      email: z.boolean().optional(),
    })
    .optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  line1: z.string().trim().min(4).max(240),
  landmark: z.string().trim().max(120).optional().default(''),
  area: z.string().trim().min(2).max(80).default('Jubilee Hills'),
  city: z.string().trim().min(2).max(80).default('Hyderabad'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit pincode').default('500033'),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
  isDefault: z.boolean().optional(),
});

export const createBookingSchema = z.object({
  serviceCode: z.enum(Object.values(SERVICE_CODES)),
  bookingMode: z.enum(['IMMEDIATE', 'SCHEDULED']).default('IMMEDIATE'),
  scheduledStartAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(30).max(480).default(60),
  addressId: z.string().optional(),
  addressSnapshot: z
    .object({
      label: z.string().optional(),
      line1: z.string().min(4),
      area: z.string().default('Jubilee Hills'),
      city: z.string().default('Hyderabad'),
      pincode: z.string().default('500033'),
      coordinates: z.tuple([z.number(), z.number()]).optional(),
    })
    .optional(),
  serviceDetails: z.record(z.any()).default({}),
  preferences: z
    .object({
      providerGender: z.enum(['MEN', 'WOMEN', 'OTHERS', 'NO_PREFERENCE']).default('NO_PREFERENCE'),
      accessibilityNeeds: z.array(z.string()).default([]),
      preferredLanguage: z.enum(['en', 'te', 'hi']).default('en'),
    })
    .optional(),
});

export const attachEquipmentSchema = z.object({
  items: z
    .array(
      z.object({
        equipmentId: z.string().regex(/^[a-fA-F0-9]{24}$/),
        quantity: z.number().int().min(1).max(5).default(1),
        durationUnits: z.number().int().min(1).max(30).default(1),
      })
    )
    .max(5),
});

export const quoteBookingSchema = z.object({
  promoCode: z.string().trim().max(24).optional().default(''),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3).max(240),
});

export const rescheduleBookingSchema = z.object({
  scheduledStartAt: z.string().datetime(),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string().max(40)).max(6).default([]),
  comment: z.string().trim().max(500).optional().default(''),
  tipPaise: z.number().int().min(0).max(50000).optional().default(0),
  tipConfirmed: z.boolean().optional().default(false),
});

export const createPaymentOrderSchema = z.object({
  bookingId: z.string().regex(/^[a-fA-F0-9]{24}$/),
  paymentMethod: z.enum(['UPI', 'CARD', 'NETBANKING', 'WALLET']).default('UPI'),
  maskedInstrument: z.string().max(40).optional().default('demo@upi'),
});

export const verifyPaymentSchema = z.object({
  paymentOrderId: z.string().regex(/^[a-fA-F0-9]{24}$/),
  outcome: z.enum(['SUCCESS', 'FAILED', 'CANCELLED', 'PENDING']).default('SUCCESS'),
  providerTxnId: z.string().optional(),
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
});

export const providerOnboardingSchema = z.object({
  phone: phoneSchema.optional(),
  name: z.string().trim().min(2).max(120),
  subtype: z.enum(Object.values(PROVIDER_SUBTYPES)),
  gender: z.enum(['MEN', 'WOMEN', 'OTHERS']).default('MEN'),
  languagesSpoken: z.array(z.string()).default(['English']),
  maskedAadhaar: z.string().default('XXXX-XXXX-4321'),
  maskedPan: z.string().default('XXXXX4321X'),
  maskedBankAccount: z.string().default('XXXX-7890'),
  upiHandle: z.string().default('partner@demoupi'),
  registrationNumber: z.string().optional().default(''),
});

export const verifyStartOtpSchema = z.object({
  otp: z.string().trim().regex(/^\d{4}$/, 'Service start OTP must be 4 digits'),
});

export const updateTasksSchema = z.object({
  checklist: z
    .array(
      z.object({
        itemId: z.string(),
        label: z.string(),
        completed: z.boolean(),
      })
    )
    .optional(),
  notes: z.string().max(1000).optional(),
  proofAttachmentId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),
  appointmentConfirmedRef: z.string().max(120).optional(),
});

export const vendorOnboardingSchema = z.object({
  phone: phoneSchema.optional(),
  name: z.string().trim().min(2).max(120),
  businessName: z.string().trim().min(2).max(120),
  gstNumber: z.string().max(30).optional().default(''),
  city: z.string().default('Hyderabad'),
  addressLine: z.string().min(4).max(200).default('Banjara Hills, Hyderabad'),
  maskedBankAccount: z.string().default('XXXX-9012'),
  upiHandle: z.string().default('vendor@demoupi'),
});

export const equipmentCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(Object.values(EQUIPMENT_CATEGORIES)),
  description: z.string().max(400).optional().default(''),
  priceUnit: z.enum(['PER_HOUR', 'PER_DAY', 'PER_TRIP']).default('PER_DAY'),
  rentalPricePaise: z.number().int().min(5000).max(5000000),
  depositEnabled: z.boolean().default(false),
  depositPaise: z.number().int().min(0).max(5000000).default(0),
  totalQuantity: z.number().int().min(1).max(200),
  isAvailable: z.boolean().default(true),
  imageUrl: z.string().optional(),
});

export const equipmentUpdateSchema = equipmentCreateSchema.partial();

export const verifyHandoverSchema = z.object({
  otp: z.string().trim().regex(/^\d{4}$/, 'Handover OTP must be 4 digits'),
});

export const conditionSchema = z.object({
  stage: z.enum(['HANDOVER', 'RETURN']),
  condition: z.enum(['OK', 'MINOR_WEAR', 'DAMAGED']),
  notes: z.string().max(400).optional().default(''),
  photoAttachmentId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),
});

export const damageReportSchema = z.object({
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  description: z.string().trim().min(5).max(800),
  proposedChargePaise: z.number().int().min(0).max(1000000).default(0),
  evidenceAttachmentIds: z.array(z.string().regex(/^[a-fA-F0-9]{24}$/)).optional().default([]),
});

export const createTicketSchema = z.object({
  category: z.enum(['BOOKING', 'PAYMENT_REFUND', 'SERVICE_ISSUE', 'EQUIPMENT', 'ACCOUNT', 'SAFETY', 'OTHER']),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  bookingId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().nullable(),
  paymentOrderId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional().nullable(),
  attachments: z.array(z.string().regex(/^[a-fA-F0-9]{24}$/)).optional().default([]),
});

export const crmUpdateTicketSchema = z.object({
  status: z.enum(Object.values(TICKET_STATUS)).optional(),
  staffNotes: z.string().max(2000).optional(),
  agentMessage: z.string().max(2000).optional(),
});

