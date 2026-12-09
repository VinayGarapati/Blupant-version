import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertOctagon, Clock, Send } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Modal } from '../../components/feedback/Feedback';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap, uploadFile } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { SERVICE_META } from '../../utils/format';

export default function ServiceTaskPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useAuthStore((s) => s.addToast);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [notes, setNotes] = useState('');
  const [apptRef, setApptRef] = useState('');
  const [sosOpen, setSosOpen] = useState(false);
  const [chatMsg, setChatMsg] = useState('');

  const { data } = useQuery({
    queryKey: ['booking-detail', jobId],
    queryFn: () => unwrap(api.get(`/bookings/${jobId}`)),
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => unwrap(api.get('/conversations')),
  });
  const activeConv = conversations.find((c) => String(c.bookingId?._id || c.bookingId) === jobId);

  const { data: chatData } = useQuery({
    queryKey: ['conv-messages', activeConv?._id],
    queryFn: () => unwrap(api.get(`/conversations/${activeConv._id}/messages`)),
    enabled: Boolean(activeConv?._id),
    refetchInterval: 4000,
  });

  const taskMutation = useMutation({
    mutationFn: (payload) => unwrap(api.patch(`/jobs/${jobId}/tasks`, payload)),
    onSuccess: () => {
      addToast({ tone: 'success', message: 'Task updated' });
      queryClient.invalidateQueries({ queryKey: ['booking-detail', jobId] });
    },
  });

  const sendMsgMutation = useMutation({
    mutationFn: (body) => unwrap(api.post(`/conversations/${activeConv._id}/messages`, { body })),
    onSuccess: () => {
      setChatMsg('');
      queryClient.invalidateQueries({ queryKey: ['conv-messages', activeConv?._id] });
    },
  });

  const booking = data?.booking;
  const task = data?.task;

  useEffect(() => {
    if (!booking?.serviceStartedAt) return;
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(booking.serviceStartedAt).getTime()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [booking?.serviceStartedAt]);

  const toggleChecklist = (itemId) => {
    if (!task?.checklist) return;
    const updated = task.checklist.map((item) =>
      item.itemId === itemId ? { ...item, completed: !item.completed } : item
    );
    taskMutation.mutate({ checklist: updated });
  };

  const handleUploadProof = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await uploadFile(file, 'SERVICE_PROOF');
    taskMutation.mutate({ proofAttachmentId: uploaded.id });
  };

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <AppShell
      header={
        <AppBar
          title={SERVICE_META[booking?.serviceCode]?.title || 'Service task'}
          backTo="/provider"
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
      footer={
        <div className="bg-surface border-t border-border p-lg">
          <Button onClick={() => navigate(`/provider/jobs/${jobId}/complete`)} className="w-full">
            Proceed to complete job
          </Button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="bg-primary-container border-primary/20 flex items-center justify-between">
          <div>
            <span className="font-caption text-caption text-text-secondary block">Server-verified timer</span>
            <span className="font-amount text-amount text-primary tabular-nums inline-flex items-center gap-xs">
              <Clock className="w-5 h-5" /> {mins}:{secs}
            </span>
          </div>
          <span className="font-caption text-caption text-text-secondary tabular-nums">{booking?.bookingRef}</span>
        </Card>

        {/* Task checklist (covers all 5 service task variants P6-A..P6-E) */}
        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">Service checklist</h2>
          {(task?.checklist || []).map((item) => (
            <label key={item.itemId} className="flex items-center gap-sm min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => toggleChecklist(item.itemId)}
                className="w-5 h-5 rounded border-control-border text-primary"
              />
              <span className={`font-body text-body ${item.completed ? 'line-through text-text-secondary' : 'text-text'}`}>
                {item.label}
              </span>
            </label>
          ))}
        </Card>

        {booking?.serviceCode === 'HOSPITAL_APPOINTMENT' && (
          <Card className="flex flex-col gap-sm">
            <InputField
              label="Confirmed OPD Token / Receipt Ref"
              value={apptRef}
              onChange={(e) => setApptRef(e.target.value)}
              placeholder="e.g. OPD-TOKEN-42"
            />
            <Button variant="secondary" onClick={() => taskMutation.mutate({ appointmentConfirmedRef: apptRef })}>
              Save appointment receipt ref
            </Button>
          </Card>
        )}

        <Card className="flex flex-col gap-sm">
          <label className="font-label text-label text-text">Task notes &amp; proof photo</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record service observations..."
            className="rounded-md border border-control-border p-sm"
          />
          <input type="file" accept="image/*" onChange={handleUploadProof} className="text-caption" />
          <Button variant="secondary" onClick={() => taskMutation.mutate({ notes })}>
            Save notes
          </Button>
        </Card>

        {activeConv && (
          <Card className="flex flex-col gap-sm">
            <h3 className="font-label text-label text-text">Chat with customer</h3>
            <div className="flex flex-col gap-xs max-h-32 overflow-y-auto">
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
                placeholder="Message customer..."
                className="flex-1 min-h-[44px] px-sm rounded-md border border-control-border"
              />
              <Button className="min-h-[44px]" onClick={() => chatMsg.trim() && sendMsgMutation.mutate(chatMsg)}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}
      </div>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Safety & Emergency">
        <p className="font-body text-body text-text">Call 112 for urgent emergencies or use Help for Blupant safety support.</p>
        <a href="tel:112"><Button variant="destructive" className="w-full">Call 112</Button></a>
      </Modal>
    </AppShell>
  );
}

