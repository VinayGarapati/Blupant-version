import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Info } from 'lucide-react';
import { AppBar, AppShell } from '../../components/layout/AppShell';
import { SkeletonCard } from '../../components/feedback/Feedback';
import { Button, Card } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useBookingStore } from '../../stores/bookingStore';
import { formatInrPaise } from '../../utils/format';

export default function ChooseServicePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const draft = useBookingStore((s) => s.draft);
  const setServiceCode = useBookingStore((s) => s.setServiceCode);
  const [selected, setSelected] = useState(draft.serviceCode || 'HOSPITAL_APPOINTMENT');

  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services-catalog'],
    queryFn: () => unwrap(api.get('/services')),
  });

  const handleContinue = () => {
    setServiceCode(selected);
    navigate(`/customer/service-details/${selected}`);
  };

  return (
    <AppShell
      header={<AppBar title="Choose service" backTo="/customer" />}
      footer={
        <div className="bg-surface border-t border-border p-lg">
          <Button onClick={handleContinue} className="w-full">
            Continue
          </Button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col gap-lg px-lg py-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-caption text-caption text-primary font-semibold">Step 1 of 6 • Service selection</span>
          <div className="h-1.5 w-full rounded-pill bg-disabled overflow-hidden">
            <div className="h-full w-1/6 bg-primary rounded-pill" />
          </div>
        </div>

        {location.state?.highlightEquipment && (
          <div className="p-md rounded-md bg-primary-container border border-primary/20 flex items-start gap-sm">
            <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <p className="font-caption text-caption text-text">
              Equipment (wheelchair, stretcher, eligible ambulance) is added during Step 4 after choosing your care assistance service. Standalone equipment-only checkout is not enabled in this prototype.
            </p>
          </div>
        )}

        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : (
          <div className="flex flex-col gap-md">
            {services.map((svc) => {
              const isSelected = selected === svc.code;
              return (
                <Card
                  key={svc.code}
                  selected={isSelected}
                  onClick={() => setSelected(svc.code)}
                  className="flex items-center justify-between gap-md"
                >
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label text-text">{svc.name}</span>
                    <span className="font-caption text-caption text-text-secondary">{svc.shortDescription}</span>
                    <span className="font-caption text-caption text-primary font-semibold tabular-nums">
                      Starts at {formatInrPaise(svc.basePricePaise)} • {svc.eligibleSubtype}
                    </span>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-pill flex items-center justify-center border shrink-0 ${
                      isSelected ? 'bg-primary border-primary text-on-primary' : 'border-control-border'
                    }`}
                  >
                    {isSelected && <Check className="w-4 h-4" />}
                  </span>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

