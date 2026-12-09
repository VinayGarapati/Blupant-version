import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertOctagon, CheckCircle2, Clock, Send } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Modal } from '../../components/feedback/Feedback';
import { Button, Card, StatusChip, Timeline } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { getSocket } from '../../services/socket';

export default function ServiceInProgressPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sosOpen, setSosOpen] = useState(false);
  const [chatMsg, setChatMsg] = useState('');

  const { data, refetch } = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: () => unwrap(api.get(`/bookings/${bookingId}`)),
    refetchInterval: 4000,
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => unwrap(api.get('/conversations')),
  });
  const activeConv = conversations.find((c) => String(c.bookingId?._id || c.bookingId) === bookingId);

  const { data: chatData } = useQuery({
    queryKey: ['conv-messages', activeConv?._id],
    queryFn: () => unwrap(api.get(`/conversations/${activeConv._id}/messages`)),
    enabled: Boolean(activeConv?._id),
    refetchInterval: 4000,
  });

  const sendMsgMutation = useMutation({
    mutationFn: (body) => unwrap(api.post(`/conversations/${activeConv._id}/messages`, { body })),
    onSuccess: () => {
      setChatMsg('');
      queryClient.invalidateQueries({ queryKey: ['conv-messages', activeConv?._id] });
    },
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('join:booking', bookingId);
    const refresh = () => refetch();
    socket.on('service.completed', refresh);
    socket.on('booking.status.updated', refresh);
    return () => {
      socket.off('service.completed', refresh);
      socket.off('booking.status.updated', refresh);
    };
  }, [bookingId, refetch]);

  const booking = data?.booking;

  // Derive elapsed time strictly from backend-recorded serviceStartedAt timestamp
  useEffect(() => {
    if (!booking?.serviceStartedAt) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(booking.serviceStartedAt).getTime()) / 1000));
      setElapsedSec(diff);
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [booking?.serviceStartedAt]);

  useEffect(() => {
    if (booking?.status === 'COMPLETION_REQUESTED') {
      navigate(`/customer/bookings/${bookingId}/confirm-completion`, { replace: true });
    }
  }, [booking?.status, bookingId, navigate]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <AppShell
      header={
        <AppBar
          title="Service in progress"
          backTo="/customer/bookings"
          showHelp
          rightAction={
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="px-sm py-xs rounded-pill bg-error-container text-error font-caption text-caption font-semibold inline-flex items-center gap-1"
            >
              <AlertOctagon className="w-4 h-4" /> SOS
            </button>
          }
        />
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="bg-primary-container border-primary/20 flex items-center justify-between">
          <div>
            <StatusChip status={booking?.status || 'IN_PROGRESS'} />
            <div className="flex items-center gap-xs mt-sm">
              <Clock className="w-5 h-5 text-primary" />
              <span className="font-amount text-amount text-primary tabular-nums">{mins}:{secs}</span>
            </div>
            <span className="font-caption text-caption text-text-secondary">Elapsed time (from server start)</span>
          </div>
          <span className="font-caption text-caption text-text-secondary tabular-nums">{booking?.bookingRef}</span>
        </Card>

        {data?.task?.checklist && (
          <Card className="flex flex-col gap-sm">
            <h2 className="font-section text-section text-text">Task progress</h2>
            {data.task.checklist.map((item) => (
              <div key={item.itemId} className="flex items-center gap-sm">
                <CheckCircle2 className={`w-5 h-5 shrink-0 ${item.completed ? 'text-success' : 'text-border'}`} />
                <span className={`font-body text-body ${item.completed ? 'text-text line-through' : 'text-text-secondary'}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </Card>
        )}

        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">Timeline</h2>
          <Timeline
            steps={[
              { title: 'Payment confirmed', done: true },
              { title: 'Provider assigned & start OTP verified', done: Boolean(booking?.serviceStartedAt) },
              { title: 'Service underway', active: booking?.status === 'IN_PROGRESS', done: booking?.status === 'COMPLETED' },
              { title: 'Customer confirmation', active: booking?.status === 'COMPLETION_REQUESTED' },
            ]}
          />
        </Card>

        {activeConv && (
          <Card className="flex flex-col gap-sm">
            <h2 className="font-label text-label text-text">In-app chat with provider</h2>
            <div className="flex flex-col gap-xs max-h-40 overflow-y-auto">
              {(chatData?.messages || []).map((m) => (
                <div key={m._id} className="p-sm rounded-md bg-background text-caption">
                  <strong>{m.senderRole}:</strong> {m.body}
                </div>
              ))}
            </div>
            <div className="flex gap-xs">
              <input
                type="text"
                value={chatMsg}
                onChange={(e) => setChatMsg(e.target.value)}
                placeholder="Message assigned provider..."
                className="flex-1 min-h-[44px] px-sm rounded-md border border-control-border text-body"
              />
              <Button
                className="min-h-[44px]"
                onClick={() => chatMsg.trim() && sendMsgMutation.mutate(chatMsg)}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}
      </div>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Emergency guidance">
        <p className="font-body text-body text-text">
          If there is an urgent medical emergency, dial 112 or 108 immediately.
        </p>
        <a href="tel:112">
          <Button variant="destructive" className="w-full">Call 112</Button>
        </a>
      </Modal>
    </AppShell>
  );
}

