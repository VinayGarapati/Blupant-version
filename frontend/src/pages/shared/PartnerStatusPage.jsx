import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, LogOut } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip, Timeline } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function PartnerStatusPage() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((s) => s.clearSession);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['auth-me-status'],
    queryFn: () => unwrap(api.get('/auth/me')),
  });

  const user = data?.user;
  const app = data?.partnerApplication;
  const status = user?.approvalStatus || app?.status || 'UNDER_REVIEW';

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    clearSession();
    navigate('/login', { replace: true });
  };

  const timelineSteps = [
    { key: 'submit', title: 'Application submitted', subtitle: 'Profile & fictional KYC details received', done: true },
    {
      key: 'review',
      title: 'Verification in progress',
      subtitle: status === 'MORE_INFO_NEEDED' ? 'Additional document requested' : 'Background & credential check',
      done: status === 'APPROVED',
      active: ['UNDER_REVIEW', 'MORE_INFO_NEEDED'].includes(status),
    },
    {
      key: 'decision',
      title: status === 'REJECTED' ? 'Application rejected' : 'Partner approval',
      subtitle: status === 'APPROVED' ? 'Operational access unlocked' : 'Blocked until Admin approval',
      done: status === 'APPROVED',
      active: status === 'REJECTED',
    },
  ];

  return (
    <AppShell header={<AppBar title="Partner application status" showHelp />}>
      <div className="flex-1 flex flex-col justify-between px-lg py-lg gap-lg">
        <div className="flex flex-col gap-lg">
          <Card className="flex flex-col gap-md">
            <div className="flex items-center justify-between gap-sm">
              <div>
                <h2 className="font-section text-section text-text">{user?.name || 'Partner applicant'}</h2>
                <span className="font-caption text-caption text-text-secondary">
                  Role: {user?.role} {user?.providerSubtype ? `(${user.providerSubtype})` : ''}
                </span>
              </div>
              <StatusChip
                tone={
                  status === 'APPROVED'
                    ? 'success'
                    : status === 'REJECTED'
                      ? 'error'
                      : 'warning'
                }
                label={status.replaceAll('_', ' ')}
              />
            </div>
            {app?.reviewerNotes && (
              <p className="font-body text-body text-text-secondary bg-background p-md rounded-md border border-border">
                Reviewer note: {app.reviewerNotes}
              </p>
            )}
          </Card>

          <Card>
            <Timeline steps={timelineSteps} />
          </Card>

          {status !== 'APPROVED' && (
            <div className="p-lg rounded-lg bg-warning-container border border-warning/30 flex items-start gap-md">
              <ShieldAlert className="w-6 h-6 text-warning shrink-0" />
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label text-warning">Operational access restricted</span>
                <span className="font-caption text-caption text-text">
                  Pending or unapproved partners cannot view incoming requests, jobs, or equipment orders until an approver verifies your application.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-sm">
          {status === 'APPROVED' ? (
            <Button onClick={() => navigate(user?.role === 'VENDOR' ? '/vendor' : '/provider')} className="w-full">
              Go to partner home
            </Button>
          ) : (
            <Button variant="secondary" loading={isLoading} onClick={() => refetch()} className="w-full">
              Refresh approval status
            </Button>
          )}
          <Link to="/support" className="w-full">
            <Button variant="outline" className="w-full">
              Contact support
            </Button>
          </Link>
          <Button variant="ghost" onClick={handleLogout} className="w-full text-error">
            <LogOut className="w-4 h-4" />
            Sign out
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

