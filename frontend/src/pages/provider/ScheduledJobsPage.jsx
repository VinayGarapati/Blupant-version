import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Briefcase } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { formatDateTime, formatInrPaise, SERVICE_META } from '../../utils/format';

export default function ScheduledJobsPage() {
  const navigate = useNavigate();

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['provider-jobs'],
    queryFn: () => unwrap(api.get('/providers/me/jobs')),
  });

  const actionRoute = (job) => {
    if (job.status === 'PROVIDER_ASSIGNED' || job.status === 'PROVIDER_EN_ROUTE') return `/provider/jobs/${job._id}/navigate`;
    if (job.status === 'AWAITING_START_OTP' || job.status === 'PROVIDER_ARRIVED') return `/provider/jobs/${job._id}/start-otp`;
    if (job.status === 'IN_PROGRESS') return `/provider/jobs/${job._id}/task`;
    return `/provider/jobs/${job._id}/complete`;
  };

  return (
    <AppShell bottomNavRole="PROVIDER" header={<AppBar title="Jobs & schedule" showNotifications showHelp />}>
      <div className="flex-1 flex flex-col gap-md px-lg py-lg">
        {isLoading ? (
          <SkeletonCard lines={3} />
        ) : !jobs.length ? (
          <EmptyState icon={Briefcase} title="No assigned jobs yet" description="Go online on Home to accept incoming requests." />
        ) : (
          jobs.map((j) => (
            <Card key={j._id} className="flex flex-col gap-sm">
              <div className="flex items-start justify-between gap-sm">
                <div>
                  <span className="font-label text-label text-text block">
                    {SERVICE_META[j.serviceCode]?.title || j.serviceCode}
                  </span>
                  <span className="font-caption text-caption text-text-secondary">
                    {j.bookingRef} • {formatDateTime(j.scheduledStartAt)}
                  </span>
                </div>
                <StatusChip status={j.status} />
              </div>
              <div className="flex items-center justify-between pt-xs border-t border-border">
                <span className="font-label text-label text-primary tabular-nums">
                  {formatInrPaise(j.pricing?.providerEarningPaise || 0)}
                </span>
                {!['COMPLETED', 'CANCELLED'].includes(j.status) && (
                  <Button variant="secondary" className="min-h-[40px] px-md text-caption" onClick={() => navigate(actionRoute(j))}>
                    Open job
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}

