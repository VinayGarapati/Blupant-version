import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Check, Sliders, X } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatInrPaise } from '../../utils/format';

export default function DemoCrmPage() {
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);
  const [tab, setTab] = useState('tickets');
  const [replyByTicket, setReplyByTicket] = useState({});

  const { data: tickets = [] } = useQuery({
    queryKey: ['crm-tickets'],
    queryFn: () => unwrap(api.get('/crm/tickets')),
  });

  const { data: refunds = [] } = useQuery({
    queryKey: ['crm-refunds'],
    queryFn: () => unwrap(api.get('/crm/refunds')),
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['crm-applications'],
    queryFn: () => unwrap(api.get('/crm/applications')),
  });

  const { data: damageReports = [] } = useQuery({
    queryKey: ['crm-damage'],
    queryFn: () => unwrap(api.get('/crm/damage-reports')),
  });

  const updateTicketMutation = useMutation({
    mutationFn: ({ id, payload }) => unwrap(api.patch(`/crm/tickets/${id}`, payload)),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'CRM ticket synchronized' });
      queryClient.invalidateQueries({ queryKey: ['crm-tickets'] });
    },
  });

  const refundDecisionMutation = useMutation({
    mutationFn: ({ id, approve }) => unwrap(api.post(`/crm/refunds/${id}/decision`, { approve })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Refund decision recorded' });
      queryClient.invalidateQueries({ queryKey: ['crm-refunds'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Refund decision failed' });
    },
  });

  const appDecisionMutation = useMutation({
    mutationFn: ({ id, status }) => unwrap(api.post(`/crm/applications/${id}/decision`, { status })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Partner application updated' });
      queryClient.invalidateQueries({ queryKey: ['crm-applications'] });
    },
  });

  const damageDecisionMutation = useMutation({
    mutationFn: ({ id, restore }) =>
      unwrap(api.post(`/crm/damage-reports/${id}/decision`, { reviewStatus: 'RESOLVED', restoreEquipmentAvailability: restore })),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Damage review resolved' });
      queryClient.invalidateQueries({ queryKey: ['crm-damage'] });
    },
  });

  return (
    <AppShell
      header={
        <AppBar
          title="Demo CRM Portal"
          rightAction={
            <Link
              to="/demo-control"
              className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-primary-container text-primary font-label text-caption font-semibold"
            >
              <Sliders className="w-4 h-4" />
              Demo Control
            </Link>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-md px-lg py-lg">
        <div className="grid grid-cols-4 gap-xs bg-surface p-xs rounded-md border border-border">
          {[
            { id: 'tickets', label: `Tickets (${tickets.length})` },
            { id: 'refunds', label: `Refunds (${refunds.length})` },
            { id: 'partners', label: `Partners (${applications.length})` },
            { id: 'damage', label: `Damage (${damageReports.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] rounded-sm font-caption text-caption font-semibold ${
                tab === t.id ? 'bg-primary text-on-primary' : 'text-text-secondary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'tickets' &&
          tickets.map((t) => (
            <Card key={t._id} className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-caption text-caption text-text-secondary">{t.ticketRef} • {t.userId?.name}</span>
                <StatusChip label={t.status} tone={t.status === 'RESOLVED' ? 'success' : 'warning'} />
              </div>
              <span className="font-label text-label text-text">{t.subject}</span>
              <p className="font-caption text-caption text-text-secondary">{t.description}</p>
              <input
                type="text"
                placeholder="Agent reply message..."
                value={replyByTicket[t._id] || ''}
                onChange={(e) => setReplyByTicket((prev) => ({ ...prev, [t._id]: e.target.value }))}
                className="min-h-[44px] px-sm rounded-md border border-control-border text-caption"
              />
              <div className="grid grid-cols-2 gap-sm">
                <Button
                  variant="secondary"
                  className="min-h-[42px]"
                  onClick={() =>
                    updateTicketMutation.mutate({
                      id: t._id,
                      payload: { status: 'IN_PROGRESS', agentMessage: replyByTicket[t._id] || 'Reviewing your request.' },
                    })
                  }
                >
                  Mark In Progress
                </Button>
                <Button
                  className="min-h-[42px]"
                  onClick={() =>
                    updateTicketMutation.mutate({
                      id: t._id,
                      payload: { status: 'RESOLVED', agentMessage: replyByTicket[t._id] || 'Issue resolved.' },
                    })
                  }
                >
                  Resolve Ticket
                </Button>
              </div>
            </Card>
          ))}

        {tab === 'refunds' &&
          refunds.map((r) => (
            <Card key={r._id} className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label text-text">{r.refundRef}</span>
                <StatusChip label={r.status} tone={r.status === 'REFUNDED' ? 'success' : 'warning'} />
              </div>
              <span className="font-section text-section text-primary tabular-nums">{formatInrPaise(r.amountPaise)}</span>
              <span className="font-caption text-caption text-text-secondary">{r.reason}</span>
              {['REQUESTED', 'APPROVAL_PENDING'].includes(r.status) && (
                <div className="grid grid-cols-2 gap-sm">
                  <Button variant="secondary" onClick={() => refundDecisionMutation.mutate({ id: r._id, approve: false })}>
                    <X className="w-4 h-4" /> Reject
                  </Button>
                  <Button onClick={() => refundDecisionMutation.mutate({ id: r._id, approve: true })}>
                    <Check className="w-4 h-4" /> Approve
                  </Button>
                </div>
              )}
            </Card>
          ))}

        {tab === 'partners' &&
          applications.map((a) => (
            <Card key={a._id} className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label text-text">{a.userId?.name || 'Applicant'}</span>
                <StatusChip label={a.status} tone={a.status === 'APPROVED' ? 'success' : 'warning'} />
              </div>
              <span className="font-caption text-caption text-text-secondary">
                Target: {a.targetRole} {a.proposedSubtype ? `(${a.proposedSubtype})` : ''} • {a.userId?.phone}
              </span>
              {a.status !== 'APPROVED' && (
                <div className="grid grid-cols-2 gap-sm">
                  <Button variant="secondary" onClick={() => appDecisionMutation.mutate({ id: a._id, status: 'REJECTED' })}>
                    Reject
                  </Button>
                  <Button onClick={() => appDecisionMutation.mutate({ id: a._id, status: 'APPROVED' })}>
                    Approve
                  </Button>
                </div>
              )}
            </Card>
          ))}

        {tab === 'damage' &&
          damageReports.map((d) => (
            <Card key={d._id} className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label text-text">{d.orderId?.orderRef} • {d.orderId?.equipmentName}</span>
                <StatusChip label={d.reviewStatus} tone={d.reviewStatus === 'RESOLVED' ? 'success' : 'warning'} />
              </div>
              <p className="font-caption text-caption text-text-secondary">{d.description}</p>
              {d.reviewStatus === 'UNDER_REVIEW' && (
                <Button onClick={() => damageDecisionMutation.mutate({ id: d._id, restore: true })}>
                  Resolve &amp; Restore Unit
                </Button>
              )}
            </Card>
          ))}
      </div>
    </AppShell>
  );
}

