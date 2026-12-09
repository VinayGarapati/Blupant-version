import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertOctagon, MessageSquare, PhoneCall, PlusCircle, Send } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { EmptyState, Modal, SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card, InputField, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap, uploadFile } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { formatDateTime } from '../../utils/format';

export default function HelpSupportPage() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const addToast = useAuthStore((s) => s.addToast);

  const prefillBookingId = location.state?.bookingId || '';
  const prefillRef = location.state?.bookingRef || '';

  const [tab, setTab] = useState(prefillBookingId ? 'new' : 'tickets');
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [redirectSession, setRedirectSession] = useState(null);

  const [category, setCategory] = useState('BOOKING');
  const [subject, setSubject] = useState(prefillRef ? `Help with booking ${prefillRef}` : '');
  const [description, setDescription] = useState('');
  const [attachmentIds, setAttachmentIds] = useState([]);

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['support-tickets'],
    queryFn: () => unwrap(api.get('/support/tickets')),
  });

  const { data: ticketDetail } = useQuery({
    queryKey: ['support-ticket', selectedTicketId],
    queryFn: () => unwrap(api.get(`/support/tickets/${selectedTicketId}`)),
    enabled: Boolean(selectedTicketId),
  });

  const createTicketMutation = useMutation({
    mutationFn: (payload) => unwrap(api.post('/support/tickets', payload)),
    onSuccess: (created) => {
      addToast({ tone: 'success', message: `Ticket ${created.ticketRef} created` });
      setSubject('');
      setDescription('');
      setAttachmentIds([]);
      setTab('tickets');
      setSelectedTicketId(created._id);
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    onError: (err) => {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not submit ticket' });
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ ticketId, body }) => unwrap(api.post(`/support/tickets/${ticketId}/messages`, { body })),
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['support-ticket', selectedTicketId] });
    },
  });

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadFile(file, 'SUPPORT_ATTACHMENT');
      setAttachmentIds((prev) => [...prev, uploaded.id]);
      addToast({ tone: 'success', message: `Attached ${uploaded.originalName}` });
    } catch {
      addToast({ tone: 'error', message: 'Attachment upload failed' });
    }
  };

  const handleSupportRedirect = async (channel) => {
    try {
      const res = await unwrap(
        api.post('/support/redirect', {
          channel,
          bookingId: prefillBookingId || null,
          ticketId: selectedTicketId || null,
        })
      );
      const exchanged = await unwrap(
        api.post('/support/redirect/exchange', { redirectToken: res.redirectToken })
      );
      setRedirectSession(exchanged);
    } catch {
      addToast({ tone: 'error', message: 'Unable to open support session' });
    }
  };

  return (
    <AppShell
      bottomNavRole={user?.role === 'CUSTOMER' || user?.role === 'VENDOR' ? user.role : undefined}
      header={
        <AppBar
          title="Help & Support"
          backTo={-1}
          rightAction={
            <button
              type="button"
              onClick={() => setSosModalOpen(true)}
              className="inline-flex items-center gap-xs px-sm py-xs rounded-pill bg-error-container text-error font-label text-caption font-semibold"
            >
              <AlertOctagon className="w-4 h-4" />
              SOS
            </button>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        {/* Call / Chat quick actions (Dummy CRM Redirect Session) */}
        <div className="grid grid-cols-2 gap-md">
          <Button variant="secondary" onClick={() => handleSupportRedirect('CALL')}>
            <PhoneCall className="w-4 h-4" />
            Call support
          </Button>
          <Button onClick={() => handleSupportRedirect('CHAT')}>
            <MessageSquare className="w-4 h-4" />
            Chat support
          </Button>
        </div>

        {redirectSession && (
          <Card className="bg-primary-container border-primary flex flex-col gap-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label text-primary">
                {redirectSession.supportAgent} ({redirectSession.channel})
              </span>
              <button
                type="button"
                onClick={() => setRedirectSession(null)}
                className="font-caption text-caption text-text-secondary underline"
              >
                Close
              </button>
            </div>
            <p className="font-caption text-caption text-text">
              Scoped one-time redirect token verified. Context attached securely server-side (no PII or JWT in URL).
            </p>
          </Card>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-sm bg-surface p-xs rounded-md border border-border">
          <button
            type="button"
            onClick={() => {
              setTab('tickets');
              setSelectedTicketId(null);
            }}
            className={`min-h-[44px] rounded-sm font-label text-label ${
              tab === 'tickets' ? 'bg-primary text-on-primary' : 'text-text-secondary'
            }`}
          >
            My tickets ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`min-h-[44px] rounded-sm font-label text-label inline-flex items-center justify-center gap-xs ${
              tab === 'new' ? 'bg-primary text-on-primary' : 'text-text-secondary'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            Raise a query
          </button>
        </div>

        {tab === 'new' ? (
          <Card className="flex flex-col gap-md">
            <h2 className="font-section text-section text-text">Submit support query</h2>
            <div className="flex flex-col gap-xs">
              <label htmlFor="support-cat" className="font-label text-label text-text">
                Category
              </label>
              <select
                id="support-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[52px] rounded-md border border-control-border bg-surface px-md"
              >
                <option value="BOOKING">Booking</option>
                <option value="PAYMENT_REFUND">Payment &amp; Refund</option>
                <option value="SERVICE_ISSUE">Service Issue</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="ACCOUNT">Account</option>
                <option value="SAFETY">Safety</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <InputField
              label="Subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe your issue"
            />

            <div className="flex flex-col gap-xs">
              <label htmlFor="support-desc" className="font-label text-label text-text">
                Description <span className="text-error">*</span>
              </label>
              <textarea
                id="support-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share details so our team can assist you"
                className="rounded-md border border-control-border bg-surface p-md font-body text-body"
              />
            </div>

            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Optional photo/document</label>
              <input type="file" accept="image/*,.pdf" onChange={handleUpload} className="text-caption" />
              {attachmentIds.length > 0 && (
                <span className="font-caption text-caption text-success">{attachmentIds.length} file(s) attached</span>
              )}
            </div>

            <Button
              loading={createTicketMutation.isPending}
              onClick={() =>
                createTicketMutation.mutate({
                  category,
                  subject,
                  description,
                  bookingId: prefillBookingId || null,
                  attachments: attachmentIds,
                })
              }
            >
              Submit ticket
            </Button>
          </Card>
        ) : selectedTicketId && ticketDetail ? (
          <div className="flex flex-col gap-md">
            <button
              type="button"
              onClick={() => setSelectedTicketId(null)}
              className="text-left font-label text-label text-primary hover:underline"
            >
              ← Back to all tickets
            </button>
            <Card className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-caption text-caption text-text-secondary tabular-nums">
                  {ticketDetail.ticket.ticketRef}
                </span>
                <StatusChip
                  tone={
                    ticketDetail.ticket.status === 'RESOLVED'
                      ? 'success'
                      : ticketDetail.ticket.status === 'IN_PROGRESS'
                        ? 'warning'
                        : 'info'
                  }
                  label={ticketDetail.ticket.status}
                />
              </div>
              <h2 className="font-section text-section text-text">{ticketDetail.ticket.subject}</h2>
              <div className="flex flex-col gap-sm pt-sm border-t border-border">
                {ticketDetail.messages.map((m) => (
                  <div
                    key={m._id}
                    className={`p-md rounded-md ${
                      m.senderType === 'CRM_AGENT' ? 'bg-primary-container text-text' : 'bg-background text-text'
                    }`}
                  >
                    <span className="font-caption text-caption text-text-secondary block mb-1">
                      {m.senderType === 'CRM_AGENT' ? 'Support Team' : 'You'} • {formatDateTime(m.createdAt)}
                    </span>
                    <p className="font-body text-body">{m.body}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-sm pt-sm">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 min-h-[48px] px-md rounded-md border border-control-border"
                />
                <Button
                  loading={replyMutation.isPending}
                  onClick={() => replyText.trim() && replyMutation.mutate({ ticketId: selectedTicketId, body: replyText })}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          </div>
        ) : isLoading ? (
          <SkeletonCard lines={3} />
        ) : !tickets.length ? (
          <EmptyState
            title="No support tickets yet"
            description="Raise a query if you need help with a booking, payment, or partner application."
            actionLabel="Raise a query"
            onAction={() => setTab('new')}
          />
        ) : (
          <div className="flex flex-col gap-md">
            {tickets.map((t) => (
              <Card key={t._id} onClick={() => setSelectedTicketId(t._id)} className="flex flex-col gap-xs">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-caption text-caption text-text-secondary tabular-nums">{t.ticketRef}</span>
                  <StatusChip
                    tone={t.status === 'RESOLVED' ? 'success' : t.status === 'IN_PROGRESS' ? 'warning' : 'info'}
                    label={t.status}
                  />
                </div>
                <span className="font-label text-label text-text">{t.subject}</span>
                <span className="font-caption text-caption text-text-secondary">{formatDateTime(t.createdAt)}</span>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={sosModalOpen} onClose={() => setSosModalOpen(false)} title="Emergency guidance (SOS)">
        <div className="flex flex-col gap-md">
          <p className="font-body text-body text-text">
            Blupant is an assistance coordination prototype and does not dispatch live emergency medical ambulances.
          </p>
          <div className="p-md rounded-md bg-error-container border border-error text-text">
            <p className="font-label text-label text-error">In a medical emergency in India:</p>
            <p className="font-body text-body mt-1">Call 112 (National Emergency) or 108 (Ambulance) immediately.</p>
          </div>
          <a href="tel:112" className="w-full">
            <Button variant="destructive" className="w-full">
              Call 112 Emergency
            </Button>
          </a>
        </div>
      </Modal>
    </AppShell>
  );
}

