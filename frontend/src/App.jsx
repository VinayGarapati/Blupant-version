import React, { Suspense, lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SkeletonCard } from './components/feedback/Feedback';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { api } from './services/api';
import { connectSocket, disconnectSocket } from './services/socket';
import { useAuthStore } from './stores/authStore';

// Lazy-loaded pages for route-based code splitting
const SplashPage = lazy(() => import('./pages/shared/SplashPage'));
const LanguageSelectionPage = lazy(() => import('./pages/shared/LanguageSelectionPage'));
const LoginPage = lazy(() => import('./pages/shared/LoginPage'));
const OtpVerificationPage = lazy(() => import('./pages/shared/OtpVerificationPage'));
const CreateAccountPage = lazy(() => import('./pages/shared/CreateAccountPage'));
const PartnerStatusPage = lazy(() => import('./pages/shared/PartnerStatusPage'));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage'));
const HelpSupportPage = lazy(() => import('./pages/shared/HelpSupportPage'));
const SettingsPage = lazy(() => import('./pages/shared/SettingsPage'));
const StaffLoginPage = lazy(() => import('./pages/shared/StaffLoginPage'));
const DemoCrmPage = lazy(() => import('./pages/shared/DemoCrmPage'));
const DemoControlPage = lazy(() => import('./pages/shared/DemoControlPage'));

// Customer pages (C0-C17)
const CustomerHomePage = lazy(() => import('./pages/customer/CustomerHomePage'));
const ChooseServicePage = lazy(() => import('./pages/customer/ChooseServicePage'));
const ServiceDetailsPage = lazy(() => import('./pages/customer/ServiceDetailsPage'));
const ServicePreferencesPage = lazy(() => import('./pages/customer/ServicePreferencesPage'));
const AddEquipmentPage = lazy(() => import('./pages/customer/AddEquipmentPage'));
const PriceSummaryPage = lazy(() => import('./pages/customer/PriceSummaryPage'));
const PaymentPage = lazy(() => import('./pages/customer/PaymentPage'));
const FindingProviderPage = lazy(() => import('./pages/customer/FindingProviderPage'));
const ProviderAssignedPage = lazy(() => import('./pages/customer/ProviderAssignedPage'));
const LiveTrackingPage = lazy(() => import('./pages/customer/LiveTrackingPage'));
const StartServiceOtpPage = lazy(() => import('./pages/customer/StartServiceOtpPage'));
const ServiceInProgressPage = lazy(() => import('./pages/customer/ServiceInProgressPage'));
const ConfirmCompletionPage = lazy(() => import('./pages/customer/ConfirmCompletionPage'));
const RateReviewPage = lazy(() => import('./pages/customer/RateReviewPage'));
const InvoicePage = lazy(() => import('./pages/customer/InvoicePage'));
const MyBookingsPage = lazy(() => import('./pages/customer/MyBookingsPage'));
const CancelBookingPage = lazy(() => import('./pages/customer/CancelBookingPage'));
const CustomerProfilePage = lazy(() => import('./pages/customer/CustomerProfilePage'));

// Provider pages (P1-P11)
const ProviderOnboardingPage = lazy(() => import('./pages/provider/ProviderOnboardingPage'));
const ProviderHomePage = lazy(() => import('./pages/provider/ProviderHomePage'));
const IncomingRequestPage = lazy(() => import('./pages/provider/IncomingRequestPage'));
const NavigateLocationPage = lazy(() => import('./pages/provider/NavigateLocationPage'));
const ProviderStartOtpPage = lazy(() => import('./pages/provider/ProviderStartOtpPage'));
const ServiceTaskPage = lazy(() => import('./pages/provider/ServiceTaskPage'));
const CompleteJobPage = lazy(() => import('./pages/provider/CompleteJobPage'));
const ScheduledJobsPage = lazy(() => import('./pages/provider/ScheduledJobsPage'));
const ProviderEarningsPage = lazy(() => import('./pages/provider/ProviderEarningsPage'));
const ProviderProfilePage = lazy(() => import('./pages/provider/ProviderProfilePage'));
const CancelJobPage = lazy(() => import('./pages/provider/CancelJobPage'));

// Vendor pages (V1-V6)
const VendorOnboardingPage = lazy(() => import('./pages/vendor/VendorOnboardingPage'));
const VendorInventoryPage = lazy(() => import('./pages/vendor/VendorInventoryPage'));
const VendorOrdersPage = lazy(() => import('./pages/vendor/VendorOrdersPage'));
const DeliverEquipmentPage = lazy(() => import('./pages/vendor/DeliverEquipmentPage'));
const CollectEquipmentPage = lazy(() => import('./pages/vendor/CollectEquipmentPage'));
const VendorEarningsPage = lazy(() => import('./pages/vendor/VendorEarningsPage'));
const VendorAccountPage = lazy(() => import('./pages/vendor/VendorAccountPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      retry: 1,
    },
  },
});

function PageLoader() {
  return (
    <AppShell>
      <div className="p-lg flex flex-col gap-md">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </div>
    </AppShell>
  );
}

function AppLifecycle() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);
  const setOffline = useAuthStore((s) => s.setOffline);

  useEffect(() => {
    if (!sessionChecked) {
      api
        .post('/auth/refresh')
        .then((res) => {
          const { accessToken: tok, user } = res.data.data;
          setSession({ accessToken: tok, user });
        })
        .catch(() => {
          clearSession();
        });
    }
  }, [sessionChecked, setSession, clearSession]);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOffline]);

  useEffect(() => {
    if (accessToken) {
      connectSocket();
    } else {
      disconnectSocket();
    }
  }, [accessToken]);

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AppLifecycle />
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Shared (S1-S9) */}
              <Route path="/" element={<SplashPage />} />
              <Route path="/language" element={<LanguageSelectionPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/verify-otp" element={<OtpVerificationPage />} />
              <Route path="/create-account" element={<CreateAccountPage />} />
              <Route path="/staff-login" element={<StaffLoginPage />} />
              <Route
                path="/partner-status"
                element={
                  <ProtectedRoute requireApproved={false}>
                    <PartnerStatusPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute requireApproved={false}>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/support"
                element={
                  <ProtectedRoute requireApproved={false}>
                    <HelpSupportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute requireApproved={false}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Internal Staff CRM & Demo Control */}
              <Route
                path="/demo-crm"
                element={
                  <ProtectedRoute requireStaff>
                    <DemoCrmPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/demo-control"
                element={
                  <ProtectedRoute requireStaff>
                    <DemoControlPage />
                  </ProtectedRoute>
                }
              />

              {/* Customer (C0-C17) */}
              <Route path="/customer" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerHomePage /></ProtectedRoute>} />
              <Route path="/customer/choose-service" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ChooseServicePage /></ProtectedRoute>} />
              <Route path="/customer/service-details/:serviceCode" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ServiceDetailsPage /></ProtectedRoute>} />
              <Route path="/customer/preferences" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ServicePreferencesPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/equipment" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><AddEquipmentPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/summary" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><PriceSummaryPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/payment" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><PaymentPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/finding" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><FindingProviderPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/assigned" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ProviderAssignedPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/tracking" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><LiveTrackingPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/start-otp" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><StartServiceOtpPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/in-progress" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ServiceInProgressPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/confirm-completion" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ConfirmCompletionPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/review" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><RateReviewPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/invoice" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><InvoicePage /></ProtectedRoute>} />
              <Route path="/customer/bookings" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><MyBookingsPage /></ProtectedRoute>} />
              <Route path="/customer/bookings/:bookingId/cancel" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CancelBookingPage /></ProtectedRoute>} />
              <Route path="/customer/profile" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerProfilePage /></ProtectedRoute>} />

              {/* Provider (P1-P11) */}
              <Route path="/provider/onboarding" element={<ProviderOnboardingPage />} />
              <Route path="/provider" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ProviderHomePage /></ProtectedRoute>} />
              <Route path="/provider/requests" element={<ProtectedRoute allowedRoles={['PROVIDER']}><IncomingRequestPage /></ProtectedRoute>} />
              <Route path="/provider/jobs/:jobId/navigate" element={<ProtectedRoute allowedRoles={['PROVIDER']}><NavigateLocationPage /></ProtectedRoute>} />
              <Route path="/provider/jobs/:jobId/start-otp" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ProviderStartOtpPage /></ProtectedRoute>} />
              <Route path="/provider/jobs/:jobId/task" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ServiceTaskPage /></ProtectedRoute>} />
              <Route path="/provider/jobs/:jobId/complete" element={<ProtectedRoute allowedRoles={['PROVIDER']}><CompleteJobPage /></ProtectedRoute>} />
              <Route path="/provider/jobs" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ScheduledJobsPage /></ProtectedRoute>} />
              <Route path="/provider/earnings" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ProviderEarningsPage /></ProtectedRoute>} />
              <Route path="/provider/profile" element={<ProtectedRoute allowedRoles={['PROVIDER']}><ProviderProfilePage /></ProtectedRoute>} />
              <Route path="/provider/jobs/:jobId/cancel" element={<ProtectedRoute allowedRoles={['PROVIDER']}><CancelJobPage /></ProtectedRoute>} />

              {/* Vendor (V1-V6) */}
              <Route path="/vendor/onboarding" element={<VendorOnboardingPage />} />
              <Route path="/vendor" element={<ProtectedRoute allowedRoles={['VENDOR']}><VendorInventoryPage /></ProtectedRoute>} />
              <Route path="/vendor/orders" element={<ProtectedRoute allowedRoles={['VENDOR']}><VendorOrdersPage /></ProtectedRoute>} />
              <Route path="/vendor/orders/:orderId/deliver" element={<ProtectedRoute allowedRoles={['VENDOR']}><DeliverEquipmentPage /></ProtectedRoute>} />
              <Route path="/vendor/orders/:orderId/collect" element={<ProtectedRoute allowedRoles={['VENDOR']}><CollectEquipmentPage /></ProtectedRoute>} />
              <Route path="/vendor/earnings" element={<ProtectedRoute allowedRoles={['VENDOR']}><VendorEarningsPage /></ProtectedRoute>} />
              <Route path="/vendor/account" element={<ProtectedRoute allowedRoles={['VENDOR']}><VendorAccountPage /></ProtectedRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}

