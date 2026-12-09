import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  HeartPulse,
  Hospital,
  MapPin,
  Package,
  Stethoscope,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Card, StatusChip } from '../../components/ui/Primitives';
import { api, unwrap } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useBookingStore } from '../../stores/bookingStore';
import { formatDateTime, SERVICE_META } from '../../utils/format';

const CITIES = ['Hyderabad, Telangana', 'Bengaluru, Karnataka', 'Vijayawada, Andhra Pradesh'];

const SERVICE_TILES = [
  {
    code: 'HOSPITAL_APPOINTMENT',
    title: 'Hospital Appointment',
    desc: 'OPD booking & visit help',
    icon: Hospital,
    plate: 'bg-primary-container text-primary',
  },
  {
    code: 'MEDICINES_REPORTS',
    title: 'Medicines & Reports',
    desc: 'Owned item pickup & drop',
    icon: Package,
    plate: 'bg-secondary-container text-secondary',
  },
  {
    code: 'NURSE_WOUND_DRESSING',
    title: 'Nurse / Wound Dressing',
    desc: 'Home nursing & dressing',
    icon: Stethoscope,
    plate: 'bg-secondary-container text-secondary',
  },
  {
    code: 'PHYSIOTHERAPIST',
    title: 'Physiotherapy',
    desc: 'Guided mobility sessions',
    icon: HeartPulse,
    plate: 'bg-primary-container text-primary',
  },
  {
    code: 'HOURLY_ASSISTANCE',
    title: 'Hourly Assistance',
    desc: '1–8 hr care companion',
    icon: Clock,
    plate: 'bg-warning-container text-warning',
  },
  {
    code: 'EQUIPMENT_ENTRY',
    title: 'Wheelchair & Ambulance',
    desc: 'Add to a care booking',
    icon: Accessibility,
    plate: 'bg-primary-container text-primary',
  },
];

export default function CustomerHomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const selectedCity = useAuthStore((s) => s.selectedCity);
  const setSelectedCity = useAuthStore((s) => s.setSelectedCity);
  const setServiceCode = useBookingStore((s) => s.setServiceCode);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);

  const { data: bookingsData } = useQuery({
    queryKey: ['customer-bookings', 'upcoming'],
    queryFn: () => unwrap(api.get('/bookings', { params: { tab: 'upcoming', limit: 3 } })),
  });

  const upcomingBooking = bookingsData?.[0];

  const handleTileClick = (code) => {
    if (code === 'EQUIPMENT_ENTRY') {
      navigate('/customer/choose-service', { state: { highlightEquipment: true } });
      return;
    }
    setServiceCode(code);
    navigate(`/customer/service-details/${code}`);
  };

  const nextRouteForBooking = (b) => {
    if (!b) return '/customer/bookings';
    switch (b.status) {
      case 'SEARCHING_PROVIDER':
        return `/customer/bookings/${b._id}/finding`;
      case 'PROVIDER_ASSIGNED':
        return `/customer/bookings/${b._id}/assigned`;
      case 'PROVIDER_EN_ROUTE':
        return `/customer/bookings/${b._id}/tracking`;
      case 'PROVIDER_ARRIVED':
      case 'AWAITING_START_OTP':
        return `/customer/bookings/${b._id}/start-otp`;
      case 'IN_PROGRESS':
        return `/customer/bookings/${b._id}/in-progress`;
      case 'COMPLETION_REQUESTED':
        return `/customer/bookings/${b._id}/confirm-completion`;
      default:
        return '/customer/bookings';
    }
  };

  return (
    <AppShell
      bottomNavRole="CUSTOMER"
      header={
        <header className="bg-surface border-b border-border px-lg pt-lg pb-md flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm min-h-[48px]">
            <button
              type="button"
              onClick={() => setCityMenuOpen((o) => !o)}
              aria-expanded={cityMenuOpen}
              className="inline-flex items-center gap-xs min-h-[48px] pr-sm rounded-md text-left hover:bg-background"
            >
              <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </span>
              <div className="flex flex-col">
                <span className="font-caption text-caption text-text-secondary">Current location</span>
                <span className="inline-flex items-center gap-xs">
                  <span className="font-label text-label text-text">{selectedCity}</span>
                  <ChevronDown className="w-4 h-4 text-text-secondary" />
                </span>
              </div>
            </button>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center w-12 h-12 rounded-md bg-background border border-border text-text hover:bg-primary-container"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-pill bg-primary border-2 border-surface" />
            </Link>
          </div>

          {cityMenuOpen && (
            <div className="flex flex-col gap-xs p-sm rounded-md bg-background border border-border">
              {CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setSelectedCity(c);
                    setCityMenuOpen(false);
                  }}
                  className={`w-full text-left px-md py-sm rounded-sm font-label text-label ${
                    selectedCity === c ? 'bg-surface text-primary' : 'text-text-secondary hover:bg-surface'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-xs">
            <span className="font-section text-section text-text">Hello, {user?.name || 'Guest'}</span>
            <span className="font-body text-body text-text-secondary">How can we assist your family today?</span>
          </div>
        </header>
      }
    >
      <div className="flex-1 flex flex-col gap-xl px-lg py-lg pb-xxl">
        {/* Hero Card matching Stitch C0 */}
        <section className="bg-primary-container border border-border rounded-lg p-lg flex items-center justify-between gap-md">
          <div className="flex-1 flex flex-col gap-sm">
            <h1 className="font-section text-section text-text">
              Healthcare assistance, wherever you need it.
            </h1>
            <p className="font-caption text-caption text-text-secondary">
              Verified assistants, nurses, physiotherapists, and equipment support for hospital visits and home care.
            </p>
            <div className="pt-xs">
              <Link
                to="/customer/choose-service"
                className="inline-flex items-center justify-center gap-xs min-h-[48px] px-lg rounded-md bg-primary text-on-primary font-label text-label hover:bg-primary-pressed"
              >
                <span>Book assistance</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="w-24 h-28 shrink-0 flex items-center justify-center" aria-hidden="true">
            <svg className="w-24 h-28" viewBox="0 0 96 112" fill="none">
              <rect x="8" y="12" width="80" height="88" rx="16" fill="#FFFFFF" stroke="#D5DFEC" strokeWidth="1.5" />
              <circle cx="48" cy="40" r="14" fill="#E8F1FF" stroke="#1456C0" strokeWidth="2" />
              <path d="M48 34V46M42 40H54" stroke="#08766D" strokeWidth="2.25" strokeLinecap="round" />
              <path d="M26 78C26 67 35.8 60 48 60C60.2 60 70 67 70 78" stroke="#1456C0" strokeWidth="2" strokeLinecap="round" />
              <circle cx="72" cy="24" r="9" fill="#E4F5F1" stroke="#08766D" strokeWidth="1.5" />
              <path d="M68.5 24L71 26.5L75.5 22" stroke="#08766D" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </section>

        {/* Upcoming booking quick status card */}
        {upcomingBooking && (
          <section className="flex flex-col gap-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label text-text-secondary">Active / upcoming booking</h2>
              <Link to="/customer/bookings" className="font-caption text-caption text-primary font-semibold hover:underline">
                View all
              </Link>
            </div>
            <Card onClick={() => navigate(nextRouteForBooking(upcomingBooking))} className="flex flex-col gap-sm border-primary/40">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label text-text">
                  {SERVICE_META[upcomingBooking.serviceCode]?.title || upcomingBooking.serviceCode}
                </span>
                <StatusChip status={upcomingBooking.status} />
              </div>
              <div className="flex items-center justify-between font-caption text-caption text-text-secondary">
                <span className="tabular-nums">{upcomingBooking.bookingRef}</span>
                <span>{formatDateTime(upcomingBooking.scheduledStartAt)}</span>
              </div>
            </Card>
          </section>
        )}

        {/* 2-Column Service Grid matching Stitch C0 */}
        <section className="flex flex-col gap-md" aria-labelledby="services-heading">
          <div className="flex items-center justify-between">
            <h2 id="services-heading" className="font-section text-section text-text">
              Our services
            </h2>
            <Link to="/customer/choose-service" className="font-label text-label text-primary hover:underline py-xs">
              See all
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-md items-stretch">
            {SERVICE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.code}
                  type="button"
                  onClick={() => handleTileClick(tile.code)}
                  className="bg-surface border border-border hover:border-primary rounded-lg p-md flex flex-col justify-between gap-md min-h-[144px] text-left transition-colors"
                >
                  <div className="flex items-start justify-between gap-xs w-full">
                    <span className={`w-11 h-11 rounded-md flex items-center justify-center shrink-0 ${tile.plate}`}>
                      <Icon className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <ChevronRight className="w-5 h-5 text-text-secondary" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-xs">
                    <h3 className="font-label text-label text-text">{tile.title}</h3>
                    <p className="font-caption text-caption text-text-secondary">{tile.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}

