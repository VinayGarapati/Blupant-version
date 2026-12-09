import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import '../locales/i18n';
import { BottomNav } from '../components/layout/AppShell';
import { ErrorState, Modal, SkeletonCard } from '../components/feedback/Feedback';
import { PriceBreakdown, RatingStars, StatusChip } from '../components/ui/Primitives';
import LoginPage from '../pages/shared/LoginPage';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { useAuthStore } from '../stores/authStore';

describe('Blupant Frontend Component & Guard Suite', () => {
  it('validates Indian mobile numbers on LoginPage', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    const input = screen.getByLabelText(/mobile number/i);
    fireEvent.change(input, { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: /send otp/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid 10-digit Indian mobile number/i);
  });

  it('redirects unauthenticated or pending partner routes via ProtectedRoute', () => {
    useAuthStore.getState().clearSession();
    render(
      <MemoryRouter initialEntries={['/provider']}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route path="/partner-status" element={<div>Pending Status</div>} />
          <Route
            path="/provider"
            element={
              <ProtectedRoute allowedRoles={['PROVIDER']}>
                <div>Provider Home</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();

    useAuthStore.getState().setSession({
      accessToken: 'tok',
      user: { id: '1', role: 'PROVIDER', approvalStatus: 'UNDER_REVIEW' },
    });
    render(
      <MemoryRouter initialEntries={['/provider']}>
        <Routes>
          <Route path="/partner-status" element={<div>Pending Status</div>} />
          <Route
            path="/provider"
            element={
              <ProtectedRoute allowedRoles={['PROVIDER']}>
                <div>Provider Home</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Pending Status')).toBeInTheDocument();
  });

  it('renders role-specific navigation, skeletons, error states, status chips, price breakdown, rating stars, and accessible modal', () => {
    const onRetry = () => {};
    let chosenRating = 0;
    const { rerender } = render(
      <MotionConfig reducedMotion="always">
        <MemoryRouter initialEntries={['/customer']}>
          <BottomNav role="CUSTOMER" />
          <SkeletonCard lines={3} />
          <ErrorState description="Network timeout" onRetry={onRetry} />
          <StatusChip status="SEARCHING_PROVIDER" />
          <PriceBreakdown pricing={{ baseAmountPaise: 45000, taxPaise: 8100, totalPaise: 53100 }} />
          <RatingStars value={3} onChange={(v) => { chosenRating = v; }} />
          <Modal open onClose={() => {}} title="Accessible Modal">
            <p>Modal content</p>
          </Modal>
        </MemoryRouter>
      </MotionConfig>
    );

    expect(screen.getByText('Bookings')).toBeInTheDocument();
    expect(screen.getByText('Finding provider')).toBeInTheDocument();
    expect(screen.getByText('Network timeout')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Accessible Modal' })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('5 stars'));
    expect(chosenRating).toBe(5);

    rerender(
      <MemoryRouter initialEntries={['/vendor']}>
        <BottomNav role="VENDOR" />
      </MemoryRouter>
    );
    expect(screen.getByText('Inventory')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
  });
});

