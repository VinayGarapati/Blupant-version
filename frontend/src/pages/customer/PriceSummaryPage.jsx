import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { ErrorState, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, PriceBreakdown } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime, SERVICE_META } from '../../utils/format';

export default function PriceSummaryPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [promoCode, setPromoCode] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
  });

  const promoMutation = useMutation({
    mutationFn: (code) => unwrap(api.post(`/bookings/${bookingId}/quote`, { promoCode: code })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Quote updated from server' });
      queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });
    },
  });

  const booking = data?.booking;

  return (
    <AppShell
      header={<AppBar title="Price summary" backTo={-1} />}
      footer={
        booking && (
          <div className="bg-surface border-t border-border p-lg">
            <Button onClick={() => navigate(`/customer/bookings/${bookingId}/payment`)} className="w-full">
              Proceed to pay
            </Button>
          </div>
        )
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-caption text-caption text-primary font-semibold">Step 5 of 6 • Review &amp; quote</span>
          <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
            <div className="h-full w-5/6 bg-primary rounded-pill" />
          </div>
        </div>

        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : isError || !booking ? (
          <ErrorState description="Unable to load booking summary." onRetry={refetch} />
        ) : (
          <>
            <Card className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-section text-section text-text">
                  {SERVICE_META[booking.serviceCode]?.title || booking.serviceCode}
                </span>
                <span className="font-caption text-caption text-text-secondary tabular-nums">{booking.bookingRef}</span>
              </div>
              <span className="font-body text-body text-text-secondary">
                {booking.addressSnapshot?.line1}, {booking.addressSnapshot?.area}
              </span>
              <span className="font-caption text-caption text-text-secondary">
                Schedule: {formatDateTime(booking.scheduledStartAt)} ({booking.durationMinutes} min)
              </span>
            </Card>

            <Card className="flex flex-col gap-sm">
              <label htmlFor="promo-code" className="font-label text-label text-text">
                Promo code (try BLUPANT50 or CARE10)
              </label>
              <div className="flex gap-sm">
                <input
                  id="promo-code"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Enter demo promo code"
                  className="flex-1 min-h-[48px] px-md rounded-md border border-control-border"
                />
                <Button
                  variant="secondary"
                  loading={promoMutation.isPending}
                  onClick={() => promoMutation.mutate(promoCode)}
                >
                  Apply
                </Button>
              </div>
            </Card>

            <PriceBreakdown pricing={booking.pricing} />
          </>
        )}
      </div>
    </AppShell>
  );
}

