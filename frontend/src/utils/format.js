export function formatInrPaise(paise) {
  const rupees = (Number(paise || 0) / 100);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatDateTime(iso, timeZone = 'Asia/Kolkata') {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString('en-IN');
  }
}

export const SERVICE_META = {
  HOSPITAL_APPOINTMENT: {
    title: 'Hospital Appointment',
    short: 'OPD booking & visit help',
    subtype: 'ASSISTANT',
    colorBg: 'bg-primary-container',
    colorText: 'text-primary',
  },
  MEDICINES_REPORTS: {
    title: 'Medicines & Reports',
    short: 'Customer-owned item pickup & drop',
    subtype: 'ASSISTANT',
    colorBg: 'bg-secondary-container',
    colorText: 'text-secondary',
  },
  NURSE_WOUND_DRESSING: {
    title: 'Nurse / Wound Dressing',
    short: 'Home nursing & dressing',
    subtype: 'NURSE',
    colorBg: 'bg-secondary-container',
    colorText: 'text-secondary',
  },
  PHYSIOTHERAPIST: {
    title: 'Physiotherapy',
    short: 'Guided mobility sessions',
    subtype: 'PHYSIO',
    colorBg: 'bg-primary-container',
    colorText: 'text-primary',
  },
  HOURLY_ASSISTANCE: {
    title: 'Hourly Assistance',
    short: '1–8 hr care companion',
    subtype: 'ASSISTANT',
    colorBg: 'bg-warning-container',
    colorText: 'text-warning',
  },
};

export const STATUS_LABELS = {
  DRAFT: { label: 'Draft', tone: 'info' },
  PAYMENT_PENDING: { label: 'Payment pending', tone: 'warning' },
  PAID: { label: 'Payment received', tone: 'success' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  SEARCHING_PROVIDER: { label: 'Finding provider', tone: 'warning' },
  PROVIDER_ASSIGNED: { label: 'Provider assigned', tone: 'info' },
  PROVIDER_EN_ROUTE: { label: 'On the way', tone: 'info' },
  PROVIDER_ARRIVED: { label: 'Arrived', tone: 'success' },
  AWAITING_START_OTP: { label: 'Awaiting start OTP', tone: 'warning' },
  IN_PROGRESS: { label: 'Service in progress', tone: 'info' },
  COMPLETION_REQUESTED: { label: 'Confirm completion', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'error' },
  NO_PROVIDER_FOUND: { label: 'No provider found — Refunded', tone: 'error' },
  DISPUTED: { label: 'Disputed', tone: 'error' },
};

