import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  EQUIPMENT_ORDER_STATUS,
  ROLES,
} from '../constants/enums.js';
import { HYDERABAD_ROUTES, interpolateStep } from '../integrations/maps/maps.adapter.js';
import { getOtpAdapter } from '../integrations/otp/otp.adapter.js';
import {
  Booking,
  DamageReport,
  Equipment,
  EquipmentOrder,
  LedgerEntry,
  PartnerApplication,
  ProviderLocation,
  ProviderProfile,
  Refund,
  SupportTicket,
  User,
} from '../models/index.js';
import { AppError } from '../utils/errors.js';
import {
  confirmCompletionByCustomer,
  dispatchMatchingRequests,
  handleNoProviderFound,
} from './booking.service.js';
import {
  approveOrRejectRefund,
  runSimulatedPayout,
  verifyClientPaymentAndTriggerWebhook,
} from './payment.service.js';
import {
  completeJobByProvider,
  markProviderArrived,
  updateProviderLocation,
} from './provider.service.js';
import {
  arriveEquipmentOrder,
  collectEquipmentOrder,
  dispatchEquipmentOrder,
  recordConditionInspection,
  submitDamageReport,
} from './vendor.service.js';
import { handleCrmWebhookUpdate } from './communication.service.js';

export async function approvePartnerApplication({ applicationId, staffUserId, status, reviewerNotes = '' }) {
  const app = await PartnerApplication.findById(applicationId);
  if (!app) throw new AppError('Partner application not found', 404, 'APPLICATION_NOT_FOUND');

  app.status = status;
  app.reviewerNotes = reviewerNotes;
  app.reviewedBy = staffUserId;
  app.reviewedAt = new Date();
  await app.save();

  const updateFields = { approvalStatus: status };
  if (status === APPROVAL_STATUS.APPROVED && app.targetRole === ROLES.PROVIDER && app.proposedSubtype) {
    updateFields.providerSubtype = app.proposedSubtype;
  }
  await User.updateOne({ _id: app.userId }, { $set: updateFields });
  return app;
}

export async function runDemoSimulationAction({ action, payload = {}, staffUser }) {
  switch (action) {
    case 'GET_DEMO_OTP': {
      return getOtpAdapter().getDemoOtp(payload.phone, payload.purpose || 'LOGIN');
    }
    case 'TRIGGER_PROVIDER_REQUESTS': {
      return dispatchMatchingRequests(payload.bookingId);
    }
    case 'TRIGGER_NO_PROVIDER_FOUND': {
      return handleNoProviderFound(payload.bookingId, staffUser._id);
    }
    case 'SIMULATE_PAYMENT_SUCCESS': {
      return verifyClientPaymentAndTriggerWebhook({
        userId: payload.customerId,
        paymentOrderId: payload.paymentOrderId,
        outcome: 'SUCCESS',
      });
    }
    case 'SIMULATE_PAYMENT_FAILURE': {
      return verifyClientPaymentAndTriggerWebhook({
        userId: payload.customerId,
        paymentOrderId: payload.paymentOrderId,
        outcome: 'FAILED',
      });
    }
    case 'SIMULATE_PROVIDER_MOVEMENT': {
      const booking = await Booking.findById(payload.bookingId);
      if (!booking || !booking.assignedProviderId) {
        throw new AppError('Assigned booking required', 400, 'INVALID_BOOKING');
      }
      const lastLoc = await ProviderLocation.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }).lean();
      const fromCoords = lastLoc?.coordinates || HYDERABAD_ROUTES.jubileeToApollo[0];
      const toCoords = booking.addressSnapshot?.coordinates || [78.4071, 17.4326];
      const step = interpolateStep(fromCoords, toCoords, 0.35);
      return updateProviderLocation({
        providerId: booking.assignedProviderId,
        bookingId: booking._id,
        coordinates: step.coordinates,
        etaMinutes: step.etaMinutes,
        distanceRemainingKm: step.distanceRemainingKm,
      });
    }
    case 'SIMULATE_PROVIDER_ARRIVAL': {
      const booking = await Booking.findById(payload.bookingId);
      if (!booking || !booking.assignedProviderId) {
        throw new AppError('Assigned booking required', 400, 'INVALID_BOOKING');
      }
      return markProviderArrived({
        providerId: booking.assignedProviderId,
        bookingId: booking._id,
      });
    }
    case 'SIMULATE_SERVICE_COMPLETION': {
      const booking = await Booking.findById(payload.bookingId);
      if (!booking || !booking.assignedProviderId) {
        throw new AppError('Assigned booking required', 400, 'INVALID_BOOKING');
      }
      if (booking.status === BOOKING_STATUS.IN_PROGRESS) {
        await completeJobByProvider({
          providerId: booking.assignedProviderId,
          bookingId: booking._id,
          completionNotes: 'Completed via demo operator simulation',
        });
      }
      return confirmCompletionByCustomer({
        customerId: booking.customerId,
        bookingId: booking._id,
      });
    }
    case 'APPROVE_PARTNER': {
      return approvePartnerApplication({
        applicationId: payload.applicationId,
        staffUserId: staffUser._id,
        status: payload.status || APPROVAL_STATUS.APPROVED,
        reviewerNotes: payload.notes || 'Approved via Demo Control Panel',
      });
    }
    case 'SIMULATE_EQUIPMENT_DELIVERY': {
      const ord = await EquipmentOrder.findById(payload.orderId);
      if (!ord) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      if (ord.status === EQUIPMENT_ORDER_STATUS.ACCEPTED) {
        await dispatchEquipmentOrder({ vendorId: ord.vendorId, orderId: ord._id });
      }
      return arriveEquipmentOrder({ vendorId: ord.vendorId, orderId: ord._id });
    }
    case 'SIMULATE_EQUIPMENT_COLLECTION': {
      const ord = await EquipmentOrder.findById(payload.orderId);
      if (!ord) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      await collectEquipmentOrder({ vendorId: ord.vendorId, orderId: ord._id });
      return recordConditionInspection({
        vendorId: ord.vendorId,
        orderId: ord._id,
        stage: 'RETURN',
        condition: 'OK',
        notes: 'Returned in good condition via demo simulation',
      });
    }
    case 'SIMULATE_EQUIPMENT_DAMAGE': {
      const ord = await EquipmentOrder.findById(payload.orderId);
      if (!ord) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      return submitDamageReport({
        vendorId: ord.vendorId,
        orderId: ord._id,
        payload: {
          severity: 'MEDIUM',
          description: payload.description || 'Simulated wheel lock wear for demo review',
          proposedChargePaise: 45000,
        },
      });
    }
    case 'PROCESS_REFUND': {
      return approveOrRejectRefund({
        refundId: payload.refundId,
        approverUserId: staffUser._id,
        approve: payload.approve !== false,
        notes: payload.notes || 'Processed via Demo Control Panel',
      });
    }
    case 'UPDATE_CRM_TICKET': {
      return handleCrmWebhookUpdate({
        ticketRef: payload.ticketRef,
        status: payload.status || 'IN_PROGRESS',
        agentMessage: payload.agentMessage || 'Demo CRM support team is reviewing your request.',
      });
    }
    case 'SIMULATE_PAYOUT': {
      return runSimulatedPayout({
        partnerUserId: payload.partnerUserId,
        partnerRole: payload.partnerRole || 'PROVIDER',
      });
    }
    case 'GET_SNAPSHOT': {
      const [pendingApps, activeBookings, pendingRefunds, openTickets, eqOrders, damageReports, providers] =
        await Promise.all([
          PartnerApplication.find({ status: { $ne: APPROVAL_STATUS.APPROVED } }).populate('userId', 'name phone role').lean(),
          Booking.find().sort({ createdAt: -1 }).limit(15).lean(),
          Refund.find().sort({ createdAt: -1 }).limit(15).lean(),
          SupportTicket.find().sort({ createdAt: -1 }).limit(15).lean(),
          EquipmentOrder.find().sort({ createdAt: -1 }).limit(15).lean(),
          DamageReport.find().sort({ createdAt: -1 }).limit(15).lean(),
          User.find({ role: { $in: [ROLES.PROVIDER, ROLES.VENDOR] }, approvalStatus: APPROVAL_STATUS.APPROVED })
            .select('name phone role providerSubtype')
            .limit(15)
            .lean(),
        ]);
      return {
        pendingApps,
        activeBookings,
        pendingRefunds,
        openTickets,
        eqOrders,
        damageReports,
        providers,
      };
    }
    default:
      throw new AppError(`Unknown demo action: ${action}`, 400, 'INVALID_DEMO_ACTION');
  }
}

