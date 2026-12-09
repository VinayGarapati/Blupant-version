import { create } from 'zustand';

const initialDraft = {
  serviceCode: 'HOSPITAL_APPOINTMENT',
  bookingMode: 'IMMEDIATE',
  scheduledStartAt: '',
  durationMinutes: 60,
  addressId: '',
  addressSnapshot: {
    label: 'Home',
    line1: 'Plot 12, Road No 36, Jubilee Hills',
    area: 'Jubilee Hills',
    city: 'Hyderabad',
    pincode: '500033',
    coordinates: [78.4071, 17.4326],
  },
  serviceDetails: {},
  preferences: {
    providerGender: 'NO_PREFERENCE',
    accessibilityNeeds: [],
    preferredLanguage: 'en',
  },
  equipmentItems: [],
  activeBookingId: null,
  promoCode: '',
};

export const useBookingStore = create((set) => ({
  draft: initialDraft,
  setServiceCode: (serviceCode) =>
    set((s) => ({ draft: { ...s.draft, serviceCode } })),
  updateDraft: (patch) =>
    set((s) => ({ draft: { ...s.draft, ...patch } })),
  updateServiceDetails: (patch) =>
    set((s) => ({
      draft: {
        ...s.draft,
        serviceDetails: { ...s.draft.serviceDetails, ...patch },
      },
    })),
  updatePreferences: (patch) =>
    set((s) => ({
      draft: {
        ...s.draft,
        preferences: { ...s.draft.preferences, ...patch },
      },
    })),
  setEquipmentItems: (equipmentItems) =>
    set((s) => ({ draft: { ...s.draft, equipmentItems } })),
  resetDraft: () => set({ draft: initialDraft }),
}));

