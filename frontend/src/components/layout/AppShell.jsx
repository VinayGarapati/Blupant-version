import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  ClipboardList,
  HelpCircle,
  Home,
  Package,
  User,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { OfflineBanner, ToastContainer } from '../feedback/Feedback';

export function AppBar({
  title,
  backTo,
  rightAction,
  showNotifications = false,
  showHelp = false,
}) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-20 bg-surface border-b border-border px-lg min-h-[56px] py-sm flex items-center justify-between gap-sm">
      <div className="flex items-center gap-sm min-w-0">
        {backTo !== undefined ? (
          <button
            type="button"
            onClick={() => (typeof backTo === 'string' ? navigate(backTo) : navigate(-1))}
            aria-label="Go back"
            className="inline-flex items-center justify-center w-12 h-12 -ml-sm rounded-md text-text hover:bg-background"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        ) : null}
        {title && (
          <h1 className="font-section text-section text-text truncate">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-xs shrink-0">
        {rightAction}
        {showNotifications && (
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="inline-flex items-center justify-center w-12 h-12 rounded-md text-text hover:bg-primary-container"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
          </Link>
        )}
        {showHelp && (
          <Link
            to="/support"
            aria-label="Help and support"
            className="inline-flex items-center justify-center w-12 h-12 rounded-md text-primary hover:bg-primary-container"
          >
            <HelpCircle className="w-5 h-5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  );
}

export function BottomNav({ role }) {
  const { t } = useTranslation();
  const location = useLocation();

  const navConfig = {
    CUSTOMER: [
      { to: '/customer', label: t('home'), icon: Home, exact: true },
      { to: '/customer/bookings', label: t('bookings'), icon: ClipboardList },
      { to: '/support', label: t('help'), icon: HelpCircle },
      { to: '/customer/profile', label: t('profile'), icon: User },
    ],
    PROVIDER: [
      { to: '/provider', label: t('home'), icon: Home, exact: true },
      { to: '/provider/jobs', label: t('jobs'), icon: Briefcase },
      { to: '/provider/earnings', label: t('earnings'), icon: Wallet },
      { to: '/provider/profile', label: t('profile'), icon: User },
    ],
    VENDOR: [
      { to: '/vendor', label: t('inventory'), icon: Package, exact: true },
      { to: '/vendor/orders', label: t('orders'), icon: ClipboardList },
      { to: '/vendor/earnings', label: t('earnings'), icon: Wallet },
      { to: '/support', label: t('help'), icon: HelpCircle },
    ],
  };

  const items = navConfig[role] || [];
  if (!items.length) return null;

  return (
    <nav
      aria-label={`${role.toLowerCase()} navigation`}
      className="sticky bottom-0 z-20 bg-surface border-t border-border min-h-[72px] px-sm py-xs grid grid-cols-4 items-center"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? location.pathname === item.to
          : location.pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-xs min-h-[48px] transition-colors ${
              active ? 'text-primary' : 'text-text-secondary hover:text-text'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center px-md py-xs rounded-pill ${
                active ? 'bg-primary-container text-primary' : ''
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className={`font-caption text-caption ${active ? 'text-primary font-semibold' : 'text-text-secondary'}`}>
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({
  children,
  header,
  footer,
  bottomNavRole,
  bgClass = 'bg-background',
}) {
  const isOffline = useAuthStore((s) => s.isOffline);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background/80 md:py-lg flex justify-center">
      <div
        className={`w-full max-w-[430px] md:max-w-[520px] min-h-screen md:min-h-[844px] md:rounded-xl md:border md:border-border md:shadow-sm ${bgClass} flex flex-col justify-between overflow-x-clip relative`}
      >
        <div>
          {header}
          {isOffline && <OfflineBanner message={t('offlineBanner')} />}
        </div>

        <motion.main
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="flex-1 flex flex-col"
        >
          {children}
        </motion.main>

        <div>
          {footer}
          {bottomNavRole && <BottomNav role={bottomNavRole} />}
        </div>

        <ToastContainer />
      </div>
    </div>
  );
}

