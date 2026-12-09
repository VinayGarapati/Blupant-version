import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Calendar, CheckCircle2, HelpCircle, Hospital, Wallet } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime, formatInrPaise, SERVICE_META } from '../../utils/format';

export default function ProviderHomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['provider-me'],
    queryFn: () => unwrap(api.get('/providers/me')),
    refetchInterval: 6000,
  });

  const { data: requests = [] } = useQuery({
    queryKey: ['provider-requests'],
    queryFn: () => unwrap(api.get('/providers/me/requests')),
    refetchInterval: 4000,
  });

  const toggleMutation = useMutation({
    mutationFn: (isOnline) => unwrap(api.patch('/providers/me/availability', { isOnline })),
    onSuccess: (profile) => {
      addToast({ tone: 'info', message: profile.isOnline ? 'You are now online' : 'You are now offline' });
      queryClient.invalidateQueries({ queryKey: ['provider-me'] });
    },
  });

  const user = data?.user;
  const profile = data?.profile;
  const activeJob = data?.activeJobs?.[0];
  const scheduledJobs = data?.scheduledJobs || [];
  const isOnline = Boolean(profile?.isOnline);
  const todayEarnings = (data?.earnings?.totals?.availablePaise || 0) + (data?.earnings?.totals?.paidPaise || 0);

  const activeJobRoute = (job) => {
    if (!job) return '/provider/jobs';
    if (job.status === 'PROVIDER_ASSIGNED' || job.status === 'PROVIDER_EN_ROUTE') return `/provider/jobs/${job._id}/navigate`;
    if (job.status === 'AWAITING_START_OTP' || job.status === 'PROVIDER_ARRIVED') return `/provider/jobs/${job._id}/start-otp`;
    if (job.status === 'IN_PROGRESS') return `/provider/jobs/${job._id}/task`;
    if (job.status === 'COMPLETION_REQUESTED') return `/provider/jobs/${job._id}/complete`;
    return '/provider/jobs';
  };

  return (
    <AppShell
      bottomNavRole="PROVIDER"
      header={
        <header className="bg-surface border-b border-border px-lg py-md flex items-center justify-between gap-sm sticky top-0 z-20">
          <div className="flex items-center gap-md">
            <div className="w-12 h-12 rounded-pill bg-primary-container text-primary flex items-center justify-center border border-border font-heading text-section">
              {(user?.name || 'P').charAt(0)}
            </div>
            <div className="flex flex-col">
              <span className="font-caption text-caption text-text-secondary">Welcome back</span>
              <h1 className="font-label text-label text-text">{user?.name || 'Provider'}</h1>
              <span className="font-caption text-caption text-secondary">
                {profile?.subtype || user?.providerSubtype || 'Partner'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-xs">
            <Link to="/notifications" aria-label="Notifications" className="inline-flex items-center justify-center w-11 h-11 rounded-md text-text hover:bg-primary-container">
              <Bell className="w-5 h-5" />
            </Link>
            <Link to="/support" aria-label="Help and support" className="inline-flex items-center justify-center w-11 h-11 rounded-md text-primary hover:bg-primary-container">
              <HelpCircle className="w-5 h-5" />
            </Link>
          </div>
        </header>
      }
    >
      <div className="flex-1 flex flex-col gap-xl px-lg py-lg pb-xxl">
        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : (
          <>
            {/* Availability Toggle Card (Stitch P2) */}
            <section
              className={`border rounded-lg p-lg flex flex-col gap-sm ${
                isOnline ? 'bg-success-container border-success' : 'bg-surface border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-md">
                <div className="flex items-center gap-sm">
                  <span className={`w-3 h-3 rounded-pill inline-block ${isOnline ? 'bg-success' : 'bg-disabled-text'}`} />
                  <h2 className="font-section text-section text-text">
                    {isOnline ? "You're online" : "You're offline"}
                  </h2>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOnline}
                  aria-label="Availability status"
                  onClick={() => toggleMutation.mutate(!isOnline)}
                  className={`relative inline-flex items-center w-14 h-8 rounded-pill transition-colors ${
                    isOnline ? 'bg-success' : 'bg-disabled border border-control-border'
                  }`}
                >
                  <span
                    className={`inline-block w-6 h-6 rounded-pill transition-transform ${
                      isOnline ? 'translate-x-7 bg-on-primary' : 'translate-x-1 bg-surface border border-control-border'
                    }`}
                  />
                </button>
              </div>
              <p className="font-caption text-caption text-text">
                {isOnline
                  ? 'You can receive new service requests. Demo location sharing is active for matching.'
                  : 'Go online to receive service requests. Location sharing is paused while offline.'}
              </p>
            </section>

            {/* Incoming Request Alert Banner */}
            {requests.length > 0 && (
              <Card className="bg-warning-container border-warning flex items-center justify-between gap-md">
                <div>
                  <span className="font-label text-label text-warning block">
                    {requests.length} incoming request(s)!
                  </span>
                  <span className="font-caption text-caption text-text">
                    Tap to review and accept before timeout.
                  </span>
                </div>
                <Button onClick={() => navigate('/provider/requests')} className="min-h-[44px]">
                  Review
                </Button>
              </Card>
            )}

            {/* Today's performance */}
            <section className="flex flex-col gap-sm">
              <h2 className="font-label text-label text-text-secondary">Performance summary</h2>
              <div className="grid grid-cols-2 gap-md">
                <div className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-xs">
                  <Wallet className="w-5 h-5 text-primary" />
                  <span className="font-caption text-caption text-text-secondary">Total earnings</span>
                  <span className="font-section text-section text-text tabular-nums">
                    {formatInrPaise(todayEarnings)}
                  </span>
                </div>
                <div className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-xs">
                  <CheckCircle2 className="w-5 h-5 text-secondary" />
                  <span className="font-caption text-caption text-text-secondary">Completed jobs</span>
                  <span className="font-section text-section text-text tabular-nums">
                    {String(profile?.completedJobsCount || 0).padStart(2, '0')}
                  </span>
                </div>
              </div>
            </section>

            {/* Active Job */}
            <section className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-label text-label text-text-secondary">Active job</h2>
                <Link to="/provider/requests" className="font-caption text-caption text-primary hover:underline">
                  Check requests ({requests.length})
                </Link>
              </div>
              {activeJob ? (
                <Card className="border-2 border-primary flex flex-col gap-md">
                  <div className="flex items-start justify-between gap-sm">
                    <div className="flex items-center gap-md">
                      <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center">
                        <Hospital className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="font-label text-label text-text">
                          {SERVICE_META[activeJob.serviceCode]?.title || activeJob.serviceCode}
                        </h3>
                        <span className="font-caption text-caption text-text-secondary tabular-nums">
                          {activeJob.bookingRef}
                        </span>
                      </div>
                    </div>
                    <StatusChip status={activeJob.status} />
                  </div>
                  <div className="flex items-center justify-between font-caption text-caption text-text-secondary">
                    <span>{activeJob.addressSnapshot?.area || 'Hyderabad'}</span>
                    <span className="font-label text-label text-text tabular-nums">
                      {formatInrPaise(activeJob.pricing?.providerEarningPaise || 0)}
                    </span>
                  </div>
                  <Button onClick={() => navigate(activeJobRoute(activeJob))} className="w-full">
                    Continue job
                  </Button>
                </Card>
              ) : (
                <Card className="text-center text-text-secondary font-body text-body">
                  No active job right now. Stay online to receive nearby requests.
                </Card>
              )}
            </section>

            {/* Upcoming Scheduled Jobs */}
            <section className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-label text-label text-text-secondary">Upcoming scheduled jobs</h2>
                <Link to="/provider/jobs" className="font-label text-label text-primary hover:underline">
                  View all
                </Link>
              </div>
              {scheduledJobs.slice(0, 2).map((sj) => (
                <Link
                  key={sj._id}
                  to="/provider/jobs"
                  className="bg-surface border border-border rounded-lg p-lg flex items-center justify-between gap-md"
                >
                  <div className="flex items-center gap-md">
                    <Calendar className="w-5 h-5 text-primary" />
                    <div>
                      <span className="font-label text-label text-text block">
                        {SERVICE_META[sj.bookingId?.serviceCode]?.title || 'Scheduled job'}
                      </span>
                      <span className="font-caption text-caption text-text-secondary">
                        {formatDateTime(sj.startAt)} • {sj.bookingId?.bookingRef}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

