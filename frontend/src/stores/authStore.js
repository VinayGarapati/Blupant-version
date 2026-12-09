import { create } from 'zustand';

// Access token lives strictly in memory (never localStorage!)
export const useAuthStore = create((set) => ({
  accessToken: null,
  user: null,
  partnerApplication: null,
  sessionChecked: false,
  selectedCity: 'Hyderabad, Telangana',
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  toasts: [],

  setSession: ({ accessToken, user, partnerApplication = null }) =>
    set({
      accessToken: accessToken || null,
      user: user || null,
      partnerApplication,
      sessionChecked: true,
    }),

  setAccessToken: (accessToken) => set({ accessToken }),
  setUser: (user) => set({ user }),
  setSessionChecked: (sessionChecked) => set({ sessionChecked }),
  setSelectedCity: (selectedCity) => set({ selectedCity }),
  setOffline: (isOffline) => set({ isOffline }),

  clearSession: () =>
    set({
      accessToken: null,
      user: null,
      partnerApplication: null,
      sessionChecked: true,
    }),

  addToast: (toast) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, tone: 'info', ...toast }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },

  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

