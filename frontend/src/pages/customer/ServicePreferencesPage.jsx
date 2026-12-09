import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useBookingStore } from '../../stores/bookingStore';

const GENDERS = [
  { id: 'NO_PREFERENCE', label: 'No preference' },
  { id: 'WOMEN', label: 'Women' },
  { id: 'MEN', label: 'Men' },
  { id: 'OTHERS', label: 'Others' },
];

const ACCESSIBILITY_OPTIONS = [
  'Wheelchair assistance',
  'Hearing / slow speech support',
  'Elderly mobility support',
];

export default function ServicePreferencesPage() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const addToast = useAuthStore((s) => s.addToast);
  const draft = useBookingStore((s) => s.draft);
  const updatePreferences = useBookingStore((s) => s.updatePreferences);
  const updateDraft = useBookingStore((s) => s.updateDraft);

  const [gender, setGender] = useState(draft.preferences.providerGender || 'NO_PREFERENCE');
  const [needs, setNeeds] = useState(draft.preferences.accessibilityNeeds || []);
  const [lang, setLang] = useState(draft.preferences.preferredLanguage || i18n.language || 'en');
  const [loading, setLoading] = useState(false);

  const toggleNeed = (item) => {
    setNeeds((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleContinue = async () => {
    setLoading(true);
    try {
      const prefs = { providerGender: gender, accessibilityNeeds: needs, preferredLanguage: lang };
      updatePreferences(prefs);

      const booking = await unwrap(
        api.post(
          '/bookings',
          {
            serviceCode: draft.serviceCode,
            bookingMode: draft.bookingMode,
            scheduledStartAt: draft.scheduledStartAt,
            durationMinutes: draft.durationMinutes,
            addressId: draft.addressId || undefined,
            addressSnapshot: draft.addressSnapshot,
            serviceDetails: draft.serviceDetails,
            preferences: prefs,
          },
          { headers: { 'Idempotency-Key': `create_${Date.now()}` } }
        )
      );
      updateDraft({ activeBookingId: booking._id });
      navigate(`/customer/bookings/${booking._id}/equipment`);
    } catch (err) {
      addToast({ tone: 'error', message: err.response?.data?.error?.message || 'Could not save booking draft' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      header={<AppBar title="Service preferences" backTo={-1} />}
      footer={
        <div className="bg-surface border-t border-border p-lg">
          <Button loading={loading} onClick={handleContinue} className="w-full">
            Continue to optional equipment
          </Button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-caption text-caption text-primary font-semibold">Step 3 of 6 • Matching preferences</span>
          <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
            <div className="h-full w-3/6 bg-primary rounded-pill" />
          </div>
        </div>

        <p className="font-caption text-caption text-text-secondary bg-primary-container/60 p-md rounded-md border border-border">
          These are matching preferences and not guaranteed if nearby partners are unavailable.
        </p>

        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">Provider gender preference</h2>
          <div className="grid grid-cols-2 gap-sm">
            {GENDERS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGender(g.id)}
                className={`min-h-[48px] px-sm rounded-md border font-label text-label ${
                  gender === g.id
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface border-border text-text'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">Accessibility &amp; physical support</h2>
          {ACCESSIBILITY_OPTIONS.map((opt) => (
            <label key={opt} className="flex items-center gap-sm min-h-[48px]">
              <input
                type="checkbox"
                checked={needs.includes(opt)}
                onChange={() => toggleNeed(opt)}
                className="w-5 h-5 rounded border-control-border text-primary"
              />
              <span className="font-body text-body text-text">{opt}</span>
            </label>
          ))}
        </Card>

        <Card className="flex flex-col gap-sm">
          <h2 className="font-section text-section text-text">Preferred spoken language</h2>
          <div className="grid grid-cols-3 gap-sm">
            {[
              { id: 'en', label: 'English' },
              { id: 'te', label: 'Telugu' },
              { id: 'hi', label: 'Hindi' },
            ].map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLang(l.id)}
                className={`min-h-[48px] rounded-md border font-label text-label ${
                  lang === l.id
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface border-border text-text'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

