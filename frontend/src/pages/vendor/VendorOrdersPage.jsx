import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

export default function VendorOrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [filter, setFilter] = useState('ALL');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['vendor-orders'],
    queryFn: () => unwrap(api.get('/vendors/me/orders')),
    refetchInterval: 5000,
  });

  const acceptMutation = useMutation({
    mutationFn: (id) => unwrap(api.post(`/equipment-orders/${id}/accept`)),
    onSuccess: (ord) => {
      addToast({ tone: 'success', message: `Accepted ${ord.orderRef}` });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
      navigate(`/vendor/orders/${ord._id}/deliver`);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => unwrap(api.post(`/equipment-orders/${id}/reject`)),
    onSuccess: () => {
      addToast({ tone: 'info', message: 'Equipment request rejected' });
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const filtered = orders.filter((o) => {
    if (filter === 'REQUESTED') return o.status === 'REQUESTED';
    if (filter === 'DELIVERY') return ['ACCEPTED', 'OUT_FOR_DELIVERY', 'AWAITING_HANDOVER'].includes(o.status);
    if (filter === 'COLLECTION') return ['DELIVERED', 'COLLECTION_PENDING', 'COLLECTING'].includes(o.status);
    return true;
  });

  return (
    <AppShell bottomNavRole="VENDOR" header={<AppBar title="Equipment orders" showNotifications showHelp />}>
      <div className="flex-1 flex flex-col gap-md px-lg py-lg">
        <div className="flex gap-xs overflow-x-auto">
          {[
            { id: 'ALL', label: `All (${orders.length})` },
            { id: 'REQUESTED', label: 'Incoming (V3)' },
            { id: 'DELIVERY', label: 'Deliver (V4)' },
            { id: 'COLLECTION', label: 'Collect (V5)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`min-h-[40px] px-md rounded-pill font-caption text-caption whitespace-nowrap ${
                filter === t.id ? 'bg-primary text-on-primary' : 'bg-surface border border-border text-text-secondary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <SkeletonCard lines={3} />
        ) : !filtered.length ? (
          <EmptyState icon={ClipboardList} title="No matching equipment orders" description="New customer equipment requests will appear here." />
        ) : (
          filtered.map((ord) => (
            <Card key={ord._id} className="flex flex-col gap-sm">
              <div className="flex items-start justify-between gap-sm">
                <div>
                  <span className="font-label text-label text-text block">{ord.equipmentName} (x{ord.quantity})</span>
                  <span className="font-caption text-caption text-text-secondary tabular-nums">
                    {ord.orderRef} • Booking {ord.bookingId?.bookingRef || '—'}
                  </span>
                </div>
                <StatusChip status={ord.status} />
              </div>

              <span className="font-caption text-caption text-text-secondary">
                {ord.deliveryAddress?.line1}, {ord.deliveryAddress?.area}
              </span>

              <div className="flex items-center justify-between pt-xs border-t border-border">
                <span className="font-label text-label text-primary tabular-nums">{formatInrPaise(ord.vendorEarningPaise)}</span>
                {ord.status === 'REQUESTED' ? (
                  <div className="flex gap-xs">
                    <Button variant="outline" className="min-h-[40px] px-sm text-caption" onClick={() => rejectMutation.mutate(ord._id)}>
                      Reject
                    </Button>
                    <Button className="min-h-[40px] px-md text-caption" onClick={() => acceptMutation.mutate(ord._id)}>
                      Accept
                    </Button>
                  </div>
                ) : ['ACCEPTED', 'OUT_FOR_DELIVERY', 'AWAITING_HANDOVER'].includes(ord.status) ? (
                  <Button variant="secondary" className="min-h-[40px] px-md text-caption" onClick={() => navigate(`/vendor/orders/${ord._id}/deliver`)}>
                    Deliver item (V4)
                  </Button>
                ) : ['DELIVERED', 'COLLECTION_PENDING', 'COLLECTING'].includes(ord.status) ? (
                  <Button variant="secondary" className="min-h-[40px] px-md text-caption" onClick={() => navigate(`/vendor/orders/${ord._id}/collect`)}>
                    Collect item (V5)
                  </Button>
                ) : null}
              </div>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}

