import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, SkeletonCard } from '../../components/feedback/Feedback';
import { Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => unwrap(api.get('/notifications')),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markOneMutation = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const handleOpen = (n) => {
    if (!n.isRead) markOneMutation.mutate(n._id);
    if (n.linkRoute && n.linkRoute !== '/notifications') {
      navigate(n.linkRoute);
    }
  };

  return (
    <AppShell
      header={
        <AppBar
          title="Notifications"
          backTo={-1}
          rightAction={
            items.some((i) => !i.isRead) && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-primary px-sm py-xs rounded-md hover:bg-primary-container"
              >
                <CheckCheck className="w-4 h-4" />
                Mark all read
              </button>
            )
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-md px-lg py-lg">
        {isLoading ? (
          <>
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </>
        ) : isError ? (
          <ErrorState description="Unable to load notifications." onRetry={refetch} />
        ) : !items.length ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="Updates about bookings, payments, and support tickets will appear here."
          />
        ) : (
          items.map((n) => (
            <Card
              key={n._id}
              onClick={() => handleOpen(n)}
              className={`flex items-start justify-between gap-md ${!n.isRead ? 'border-l-4 border-l-primary' : ''}`}
            >
              <div className="flex flex-col gap-xs">
                <div className="flex items-center gap-sm">
                  {!n.isRead && <span className="w-2 h-2 rounded-pill bg-primary shrink-0" />}
                  <span className="font-label text-label text-text">{n.title}</span>
                </div>
                <p className="font-body text-body text-text-secondary">{n.preview}</p>
                <span className="font-caption text-caption text-text-secondary">{formatDateTime(n.createdAt)}</span>
              </div>
              <span className="px-sm py-xs rounded-pill bg-background font-caption text-caption text-text-secondary shrink-0">
                {n.category}
              </span>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}

