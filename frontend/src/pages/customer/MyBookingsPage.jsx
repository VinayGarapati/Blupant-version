import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ClipboardList } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, Modal, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, InputField, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime, formatInrPaise, SERVICE_META } from '../../utils/format';

export default function MyBookingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [tab, setTab] = useState('upcoming');
  const [rescheduleBooking, setRescheduleBooking] = useState(null);
  const [newTime, setNewTime] = useState('');

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['customer-bookings', tab],
    queryFn: () => unwrap(api.get('/bookings', { params: { tab, limit: 30 } })),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, scheduledStartAt }) => unwrap(api.post(`/bookings/${id}/reschedule`, { scheduledStartAt })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Booking rescheduled' });
      setRescheduleBooking(null);
      queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Reschedule failed' });
    },
  });

  const openDetailAction = (b) => {
    if (b.status === 'DRAFT' || b.status === 'PAYMENT_PENDING') return `/customer/bookings/${b._id}/payment`;
    if (b.status === 'SEARCHING_PROVIDER') return `/customer/bookings/${b._id}/finding`;
    if (b.status === 'PROVIDER_ASSIGNED') return `/customer/bookings/${b._id}/assigned`;
    if (b.status === 'PROVIDER_EN_ROUTE') return `/customer/bookings/${b._id}/tracking`;
    if (b.status === 'AWAITING_START_OTP' || b.status === 'PROVIDER_ARRIVED') return `/customer/bookings/${b._id}/start-otp`;
    if (b.status === 'IN_PROGRESS') return `/customer/bookings/${b._id}/in-progress`;
    if (b.status === 'COMPLETION_REQUESTED') return `/customer/bookings/${b._id}/confirm-completion`;
    return `/customer/bookings/${b._id}/invoice`;
  };

  return (
    <AppShell
      bottomNavRole="CUSTOMER"
      header={<AppBar title="My bookings" showNotifications showHelp />}
    >
      <div className="flex-1 flex flex-col gap-md px-lg py-lg">
        <div className="grid grid-cols-3 gap-xs bg-surface p-xs rounded-md border border-border">
          {['upcoming', 'completed', 'cancelled'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[44px] rounded-sm font-label text-label capitalize ${
                tab === t ? 'bg-primary text-on-primary' : 'text-text-secondary'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {isLoading ? (
          <>
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </>
        ) : !bookings.length ? (
          <EmptyState
            icon={ClipboardList}
            title={`No ${tab} bookings`}
            description="Your healthcare assistance bookings will appear here."
            actionLabel="Book assistance"
            onAction={() => navigate('/customer/choose-service')}
          />
        ) : (
          <div className="flex flex-col gap-md">
            {bookings.map((b) => (
              <Card key={b._id} className="flex flex-col gap-sm">
                <div className="flex items-start justify-between gap-sm">
                  <div>
                    <span className="font-label text-label text-text block">
                      {SERVICE_META[b.serviceCode]?.title || b.serviceCode}
                    </span>
                    <span className="font-caption text-caption text-text-secondary tabular-nums">
                      {b.bookingRef} • {formatDateTime(b.scheduledStartAt)}
                    </span>
                  </div>
                  <StatusChip status={b.status} />
                </div>

                <div className="flex items-center justify-between pt-xs border-t border-border">
                  <span className="font-label text-label text-primary tabular-nums">
                    {formatInrPaise(b.pricing?.totalPaise || 0)}
                  </span>
                  <div className="flex items-center gap-xs">
                    {b.bookingMode === 'SCHEDULED' && ['SCHEDULED', 'PAID'].includes(b.status) && (
                      <Button
                        variant="outline"
                        className="min-h-[40px] px-sm text-caption"
                        onClick={() => {
                          setRescheduleBooking(b);
                          setNewTime(new Date(Date.now() + 7200000).toISOString().slice(0, 16));
                        }}
                      >
                        <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                      </Button>
                    )}
                    {tab === 'upcoming' && !['COMPLETED', 'CANCELLED'].includes(b.status) && (
                      <Button
                        variant="outline"
                        className="min-h-[40px] px-sm text-caption text-error"
                        onClick={() => navigate(`/customer/bookings/${b._id}/cancel`)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      className="min-h-[40px] px-md text-caption"
                      onClick={() => navigate(openDetailAction(b))}
                    >
                      {b.status === 'COMPLETED' ? 'Invoice' : 'Open'}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={Boolean(rescheduleBooking)} onClose={() => setRescheduleBooking(null)} title="Reschedule booking">
        <div className="flex flex-col gap-md">
          <InputField
            label="New date and time"
            type="datetime-local"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
          />
          <Button
            loading={rescheduleMutation.isPending}
            onClick={() =>
              rescheduleMutation.mutate({
                id: rescheduleBooking._id,
                scheduledStartAt: new Date(newTime).toISOString(),
              })
            }
          >
            Confirm new slot
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}

