import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertOctagon, MapPin, MessageCircle, PhoneCall, Share2, ShieldCheck, Star } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Modal, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function ProviderAssignedPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [sosOpen, setSosOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
    refetchInterval: 5000,
  });

  const booking = data?.booking;
  const provider = booking?.assignedProviderId;
  const profile = data?.providerProfile;

  const handleShareTrip = () => {
    const shareText = `Blupant trip tracking ref ${booking?.bookingRef} (status: ${booking?.status}).`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    addToast({ tone: 'info', message: 'Limited trip status copied (no patient details or OTP included).' });
  };

  return (
    <AppShell
      header={
        <AppBar
          title="Provider assigned"
          backTo="/customer/bookings"
          rightAction={
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="px-sm py-xs rounded-pill bg-error-container text-error font-label text-caption font-semibold inline-flex items-center gap-1"
            >
              <AlertOctagon className="w-4 h-4" /> SOS
            </button>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        {isLoading || !booking ? (
          <SkeletonCard lines={4} />
        ) : (
          <div className="flex flex-col gap-lg">
            <Card className="border-2 border-primary flex flex-col gap-md">
              <div className="flex items-start justify-between gap-md">
                <div className="flex items-center gap-md">
                  <div className="w-14 h-14 rounded-pill bg-primary-container text-primary flex items-center justify-center font-heading text-heading">
                    {(provider?.name || 'P').charAt(0)}
                  </div>
                  <div className="flex flex-col">
                    <h2 className="font-section text-section text-text">{provider?.name || 'Assigned Partner'}</h2>
                    <span className="font-caption text-caption text-secondary inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified {profile?.subtype || provider?.providerSubtype || 'Partner'}
                    </span>
                    <span className="font-caption text-caption text-text-secondary inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                      {profile?.ratingAvg || 4.8} ({profile?.ratingCount || 12} reviews) • {profile?.vehicleType || 'Two-Wheeler'}
                    </span>
                  </div>
                </div>
                <StatusChip status={booking.status} />
              </div>

              <div className="grid grid-cols-3 gap-sm pt-sm border-t border-border">
                <Button
                  variant="outline"
                  className="min-h-[44px] px-sm text-caption"
                  onClick={() => addToast({ tone: 'info', message: 'Masked call bridge initiated (demo).' })}
                >
                  <PhoneCall className="w-4 h-4" /> Call
                </Button>
                <Button
                  variant="outline"
                  className="min-h-[44px] px-sm text-caption"
                  onClick={() => navigate(`/customer/bookings/${bookingId}/in-progress`, { state: { openChat: true } })}
                >
                  <MessageCircle className="w-4 h-4" /> Chat
                </Button>
                <Button variant="outline" className="min-h-[44px] px-sm text-caption" onClick={handleShareTrip}>
                  <Share2 className="w-4 h-4" /> Share
                </Button>
              </div>
            </Card>

            {data?.serviceStartOtp && (
              <Card className="bg-primary-container border-primary/20 flex items-center justify-between">
                <div>
                  <span className="font-caption text-caption text-text-secondary block">Start service OTP</span>
                  <span className="font-amount text-amount text-primary tabular-nums">{data.serviceStartOtp}</span>
                </div>
                <Button variant="secondary" onClick={() => navigate(`/customer/bookings/${bookingId}/start-otp`)}>
                  View OTP screen
                </Button>
              </Card>
            )}
          </div>
        )}

        <div className="flex flex-col gap-sm">
          <Button onClick={() => navigate(`/customer/bookings/${bookingId}/tracking`)} className="w-full">
            <MapPin className="w-4 h-4" />
            Live tracking
          </Button>
          <Button
            variant="outline"
            className="text-error border-error/40"
            onClick={() => navigate(`/customer/bookings/${bookingId}/cancel`)}
          >
            Cancel booking
          </Button>
        </div>
      </div>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Emergency guidance (SOS)">
        <p className="font-body text-body text-text">
          For urgent medical emergencies, dial <strong>112</strong> or <strong>108</strong> immediately. Blupant safety support can also be reached via Help.
        </p>
        <a href="tel:112" className="w-full">
          <Button variant="destructive" className="w-full">Call 112</Button>
        </a>
      </Modal>
    </AppShell>
  );
}

