import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Bell, Globe, Shield, Trash2 } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Modal } from '../../components/feedback/Feedback';
import { Button, Card } from '../../components/ui/Primitives';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

export default function SettingsPage() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const [deleteModal, setDeleteModal] = useState(false);
  const [notifInApp, setNotifInApp] = useState(true);
  const [notifSms, setNotifSms] = useState(true);

  const changeLang = (lang) => {
    i18n.changeLanguage(lang);
    window.localStorage.setItem('blupant_lang', lang);
    addToast({ tone: 'success', message: 'Language preference updated.' });
  };

  const handleRequestDeletion = async () => {
    try {
      await api.post('/support/tickets', {
        category: 'ACCOUNT',
        subject: 'Account deletion request',
        description: 'User requested account deletion review subject to financial/booking record retention.',
      });
      setDeleteModal(false);
      addToast({ tone: 'info', message: 'Deletion request submitted to Support.' });
      navigate('/support');
    } catch {
      addToast({ tone: 'error', message: 'Could not submit deletion request.' });
    }
  };

  return (
    <AppShell header={<AppBar title="Settings" backTo={-1} />}>
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <Card className="flex flex-col gap-md">
          <div className="flex items-center gap-sm">
            <Globe className="w-5 h-5 text-primary" />
            <h2 className="font-section text-section text-text">App language</h2>
          </div>
          <div className="grid grid-cols-3 gap-sm">
            {[
              { code: 'en', label: 'English' },
              { code: 'te', label: 'తెలుగు' },
              { code: 'hi', label: 'हिंदी' },
            ].map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => changeLang(l.code)}
                className={`min-h-[48px] rounded-md border font-label text-label ${
                  i18n.language === l.code
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface border-border text-text'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-md">
          <div className="flex items-center gap-sm">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="font-section text-section text-text">Notifications</h2>
          </div>
          <label className="flex items-center justify-between min-h-[48px]">
            <span className="font-body text-body text-text">In-app booking updates</span>
            <input type="checkbox" checked={notifInApp} onChange={(e) => setNotifInApp(e.target.checked)} className="w-5 h-5" />
          </label>
          <label className="flex items-center justify-between min-h-[48px]">
            <span className="font-body text-body text-text">Simulated SMS &amp; WhatsApp alerts</span>
            <input type="checkbox" checked={notifSms} onChange={(e) => setNotifSms(e.target.checked)} className="w-5 h-5" />
          </label>
        </Card>

        <Card className="flex flex-col gap-sm">
          <div className="flex items-center gap-sm">
            <Shield className="w-5 h-5 text-secondary" />
            <h2 className="font-section text-section text-text">Legal &amp; Privacy</h2>
          </div>
          <p className="font-caption text-caption text-text-secondary">
            Blupant stores fictional demonstration data only. Sensitive financial and medical fields are masked and protected behind consent controls.
          </p>
        </Card>

        <Button variant="outline" className="text-error border-error/40" onClick={() => setDeleteModal(true)}>
          <Trash2 className="w-4 h-4" />
          Request account deletion
        </Button>
      </div>

      <Modal open={deleteModal} onClose={() => setDeleteModal(false)} title="Request account deletion">
        <div className="flex flex-col gap-md">
          <p className="font-body text-body text-text-secondary">
            Account deletion creates a verified support request so active bookings, pending refunds, and financial ledger obligations can be reviewed first.
          </p>
          <Button variant="destructive" onClick={handleRequestDeletion}>
            Submit deletion request
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}

