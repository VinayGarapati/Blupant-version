import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

const REASONS = [
  'Change in schedule',
  'Doctor appointment postponed',
  'Booked by mistake',
  'Taking too long to assign provider',
  'Other',
];

export default function CancelBookingPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [reason, setReason] = useState(REASONS[0]);

  const { data: quote, isLoading } = useQuery({
    queryKey: ['cancel-quote', bookingId],
    queryFn: () => unwrap(api.post(`/bookings/${bookingId}/cancel-quote`)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => unwrap(api.post(`/bookings/${bookingId}/cancel`, { reason })),
    onSuccess: (res) => {
      addToast({
        tone: 'info',
        message: res.refund
          ? `Booking cancelled. Refund ${res.refund.refundRef} initiated.`
          : 'Booking cancelled.',
      });
      navigate('/customer/bookings', { replace: true });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Unable to cancel booking' });
    },
  });

  return (
    <AppShell header={<AppBar title="Cancel booking" backTo={-1} />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : (
          <div className="flex flex-col gap-lg">
            <Card className="flex flex-col gap-sm">
              <h2 className="font-section text-section text-text">Server refund quote</h2>
              <div className="flex justify-between font-body text-body">
                <span className="text-text-secondary">Amount paid</span>
                <span className="tabular-nums">{formatInrPaise(quote?.totalPaidPaise || 0)}</span>
              </div>
              <div className="flex justify-between font-body text-body">
                <span className="text-text-secondary">Cancellation fee (demo policy)</span>
                <span className="tabular-nums text-error">-{formatInrPaise(quote?.cancellationFeePaise || 0)}</span>
              </div>
              <div className="border-t border-border pt-sm flex justify-between font-section text-section">
                <span>Estimated refund</span>
                <span className="tabular-nums text-success">{formatInrPaise(quote?.estimatedRefundPaise || 0)}</span>
              </div>
              <span className="font-caption text-caption text-text-secondary">{quote?.policyNote}</span>
            </Card>

            <Card className="flex flex-col gap-sm">
              <h3 className="font-label text-label text-text">Reason for cancellation</h3>
              {REASONS.map((r) => (
                <label key={r} className="flex items-center gap-sm min-h-[44px]">
                  <input
                    type="radio"
                    name="cancel-reason"
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="w-5 h-5 text-primary"
                  />
                  <span className="font-body text-body text-text">{r}</span>
                </label>
              ))}
            </Card>
          </div>
        )}

        <div className="flex flex-col gap-sm">
          <Button variant="destructive" loading={cancelMutation.isPending} onClick={() => cancelMutation.mutate()}>
            Confirm cancellation
          </Button>
          <Button variant="outline" onClick={() => navigate(-1)}>
            Go back
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

