import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { Button, Card, InputField } from '../../components/ui/Primitives';
import { api, unwrap, uploadFile } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useBookingStore } from '../../stores/bookingStore';
import { SERVICE_META } from '../../utils/format';

export default function ServiceDetailsPage() {
  const { serviceCode = 'HOSPITAL_APPOINTMENT' } = useParams();
  const navigate = useNavigate();
  const addToast = useAuthStore((s) => s.addToast);
  const draft = useBookingStore((s) => s.draft);
  const updateDraft = useBookingStore((s) => s.updateDraft);
  const updateServiceDetails = useBookingStore((s) => s.updateServiceDetails);
  const updatePreferences = useBookingStore((s) => s.updatePreferences);

  const { data: addresses = [] } = useQuery({
    queryKey: ['customer-addresses'],
    queryFn: () => unwrap(api.get('/customers/me/addresses')),
  });

  const [bookingMode, setBookingMode] = useState(draft.bookingMode || 'IMMEDIATE');
  const [scheduledDate, setScheduledDate] = useState(
    draft.scheduledStartAt ? draft.scheduledStartAt.slice(0, 16) : new Date(Date.now() + 3600000).toISOString().slice(0, 16)
  );
  const [durationMinutes, setDurationMinutes] = useState(draft.durationMinutes || 60);
  const [selectedAddressId, setSelectedAddressId] = useState(draft.addressId || '');
  const [details, setDetails] = useState({
    hospitalName: draft.serviceDetails.hospitalName || 'Apollo Hospitals, Jubilee Hills',
    department: draft.serviceDetails.department || 'General Medicine',
    doctorPreference: draft.serviceDetails.doctorPreference || '',
    patientName: draft.serviceDetails.patientName || 'Priya Sharma',
    patientPhone: draft.serviceDetails.patientPhone || '9000000001',
    notes: draft.serviceDetails.notes || '',
    pickupAddressText: draft.serviceDetails.pickupAddressText || 'Plot 12, Jubilee Hills, Hyderabad',
    dropoffAddressText: draft.serviceDetails.dropoffAddressText || 'Care Clinic, Banjara Hills, Hyderabad',
    itemDescription: draft.serviceDetails.itemDescription || '',
    ownedItemDeclared: Boolean(draft.serviceDetails.ownedItemDeclared),
    woundType: draft.serviceDetails.woundType || 'Post-surgical dressing',
    medicalConsentGranted: Boolean(draft.serviceDetails.medicalConsentGranted),
    conditionNotes: draft.serviceDetails.conditionNotes || '',
    taskDescription: draft.serviceDetails.taskDescription || '',
  });
  const [nurseGender, setNurseGender] = useState(draft.preferences.providerGender || 'NO_PREFERENCE');
  const [error, setError] = useState('');

  const handleFileUpload = async (e, fieldName, purpose) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadFile(file, purpose);
      setDetails((d) => ({ ...d, [fieldName]: uploaded.id }));
      addToast({ tone: 'success', message: `Uploaded ${uploaded.originalName}` });
    } catch {
      addToast({ tone: 'error', message: 'Upload failed' });
    }
  };

  const handleContinue = (e) => {
    e.preventDefault();
    setError('');
    if (serviceCode === 'HOSPITAL_APPOINTMENT' && (!details.hospitalName || !details.patientName)) {
      setError('Please enter hospital name and patient name.');
      return;
    }
    if (serviceCode === 'MEDICINES_REPORTS') {
      if (!details.pickupAddressText || !details.dropoffAddressText || !details.itemDescription) {
        setError('Please complete pickup, drop-off, and item description.');
        return;
      }
      if (!details.ownedItemDeclared) {
        setError('You must confirm these are customer-owned items only (no prescription purchase).');
        return;
      }
    }
    if (serviceCode === 'NURSE_WOUND_DRESSING') {
      if (!details.patientName || !details.woundType) {
        setError('Patient name and wound type are required.');
        return;
      }
      if (!details.medicalConsentGranted) {
        setError('Medical information consent is required before proceeding.');
        return;
      }
    }
    if (serviceCode === 'PHYSIOTHERAPIST' && !details.conditionNotes) {
      setError('Please describe the condition or mobility goal.');
      return;
    }
    if (serviceCode === 'HOURLY_ASSISTANCE' && !details.taskDescription) {
      setError('Please describe the tasks needed.');
      return;
    }

    const chosenAddr = addresses.find((a) => a._id === selectedAddressId) || addresses[0];
    updateDraft({
      serviceCode,
      bookingMode,
      scheduledStartAt: bookingMode === 'SCHEDULED' ? new Date(scheduledDate).toISOString() : undefined,
      durationMinutes: Number(durationMinutes),
      addressId: chosenAddr?._id || '',
      addressSnapshot: chosenAddr || draft.addressSnapshot,
    });
    updateServiceDetails(details);
    if (serviceCode === 'NURSE_WOUND_DRESSING') {
      updatePreferences({ providerGender: nurseGender });
    }
    navigate('/customer/preferences');
  };

  return (
    <AppShell
      header={<AppBar title={SERVICE_META[serviceCode]?.title || 'Service details'} backTo="/customer/choose-service" />}
      footer={
        <div className="bg-surface border-t border-border p-lg">
          <Button type="submit" form="c2-form" className="w-full">
            Continue to preferences
          </Button>
        </div>
      }
    >
      <form id="c2-form" onSubmit={handleContinue} className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-caption text-caption text-primary font-semibold">Step 2 of 6 • Service details</span>
          <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
            <div className="h-full w-2/6 bg-primary rounded-pill" />
          </div>
        </div>

        {/* Immediate vs Scheduled */}
        <Card className="flex flex-col gap-sm">
          <span className="font-label text-label text-text">When do you need assistance?</span>
          <div className="grid grid-cols-2 gap-sm">
            {['IMMEDIATE', 'SCHEDULED'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBookingMode(mode)}
                className={`min-h-[48px] rounded-md border font-label text-label ${
                  bookingMode === mode
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface border-border text-text-secondary'
                }`}
              >
                {mode === 'IMMEDIATE' ? 'Immediate now' : 'Schedule later'}
              </button>
            ))}
          </div>
          {bookingMode === 'SCHEDULED' && (
            <InputField
              label="Preferred date & time"
              type="datetime-local"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
            />
          )}
        </Card>

        {/* Address Picker */}
        {addresses.length > 0 && (
          <div className="flex flex-col gap-xs">
            <label htmlFor="saved-address" className="font-label text-label text-text">
              Service address
            </label>
            <select
              id="saved-address"
              value={selectedAddressId || addresses[0]?._id}
              onChange={(e) => setSelectedAddressId(e.target.value)}
              className="min-h-[52px] rounded-md border border-control-border bg-surface px-md"
            >
              {addresses.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.label} — {a.line1}, {a.area}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Service-specific dynamic form variants (C2-A to C2-E) */}
        {serviceCode === 'HOSPITAL_APPOINTMENT' && (
          <Card className="flex flex-col gap-md">
            <InputField
              label="Hospital name"
              required
              value={details.hospitalName}
              onChange={(e) => setDetails({ ...details, hospitalName: e.target.value })}
            />
            <InputField
              label="Department"
              value={details.department}
              onChange={(e) => setDetails({ ...details, department: e.target.value })}
            />
            <InputField
              label="Doctor preference (optional)"
              value={details.doctorPreference}
              onChange={(e) => setDetails({ ...details, doctorPreference: e.target.value })}
            />
            <InputField
              label="Patient name"
              required
              value={details.patientName}
              onChange={(e) => setDetails({ ...details, patientName: e.target.value })}
            />
            <InputField
              label="Additional notes"
              value={details.notes}
              onChange={(e) => setDetails({ ...details, notes: e.target.value })}
            />
          </Card>
        )}

        {serviceCode === 'MEDICINES_REPORTS' && (
          <Card className="flex flex-col gap-md">
            <InputField
              label="Pickup address"
              required
              value={details.pickupAddressText}
              onChange={(e) => setDetails({ ...details, pickupAddressText: e.target.value })}
            />
            <InputField
              label="Drop-off address"
              required
              value={details.dropoffAddressText}
              onChange={(e) => setDetails({ ...details, dropoffAddressText: e.target.value })}
            />
            <InputField
              label="Item description"
              required
              placeholder="e.g. Lab reports folder & home medicine kit"
              value={details.itemDescription}
              onChange={(e) => setDetails({ ...details, itemDescription: e.target.value })}
            />
            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Optional item photo</label>
              <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'itemPhotoAttachmentId', 'ITEM_PHOTO')} />
            </div>
            <label className="flex items-start gap-sm min-h-[48px]">
              <input
                type="checkbox"
                checked={details.ownedItemDeclared}
                onChange={(e) => setDetails({ ...details, ownedItemDeclared: e.target.checked })}
                className="mt-1 w-5 h-5"
              />
              <span className="font-body text-body text-text">
                Customer-owned items only; no prescription medicine purchase requested.
              </span>
            </label>
          </Card>
        )}

        {serviceCode === 'NURSE_WOUND_DRESSING' && (
          <Card className="flex flex-col gap-md">
            <InputField
              label="Patient name"
              required
              value={details.patientName}
              onChange={(e) => setDetails({ ...details, patientName: e.target.value })}
            />
            <InputField
              label="Wound / dressing type"
              required
              value={details.woundType}
              onChange={(e) => setDetails({ ...details, woundType: e.target.value })}
            />
            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Nurse gender preference</label>
              <select
                value={nurseGender}
                onChange={(e) => setNurseGender(e.target.value)}
                className="min-h-[52px] rounded-md border border-control-border px-md"
              >
                <option value="NO_PREFERENCE">No preference</option>
                <option value="WOMEN">Women</option>
                <option value="MEN">Men</option>
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Doctor note placeholder (optional)</label>
              <input type="file" accept="image/*,.pdf" onChange={(e) => handleFileUpload(e, 'doctorsNoteAttachmentId', 'DOCTOR_NOTE')} />
            </div>
            <label className="flex items-start gap-sm min-h-[48px]">
              <input
                type="checkbox"
                checked={details.medicalConsentGranted}
                onChange={(e) => setDetails({ ...details, medicalConsentGranted: e.target.checked })}
                className="mt-1 w-5 h-5"
              />
              <span className="font-body text-body text-text">
                I consent to sharing these wound care notes with the assigned nurse for assistance only (not diagnosis).
              </span>
            </label>
          </Card>
        )}

        {serviceCode === 'PHYSIOTHERAPIST' && (
          <Card className="flex flex-col gap-md">
            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Session duration</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[52px] rounded-md border border-control-border px-md"
              >
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
              </select>
            </div>
            <InputField
              label="Condition & mobility notes"
              required
              placeholder="e.g. Post knee surgery walking support"
              value={details.conditionNotes}
              onChange={(e) => setDetails({ ...details, conditionNotes: e.target.value })}
            />
          </Card>
        )}

        {serviceCode === 'HOURLY_ASSISTANCE' && (
          <Card className="flex flex-col gap-md">
            <div className="flex flex-col gap-xs">
              <label className="font-label text-label text-text">Duration (1–8 hours)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[52px] rounded-md border border-control-border px-md"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((hr) => (
                  <option key={hr} value={hr * 60}>
                    {hr} {hr === 1 ? 'hour' : 'hours'}
                  </option>
                ))}
              </select>
            </div>
            <InputField
              label="Task description"
              required
              placeholder="e.g. Accompany elderly parent & assist with meal/walk"
              value={details.taskDescription}
              onChange={(e) => setDetails({ ...details, taskDescription: e.target.value })}
            />
          </Card>
        )}

        {error && (
          <div role="alert" className="p-md rounded-md bg-error-container text-error font-caption text-caption">
            {error}
          </div>
        )}
      </form>
    </AppShell>
  );
}

