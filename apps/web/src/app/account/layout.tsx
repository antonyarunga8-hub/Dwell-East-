'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/account', label: 'Overview', exact: true },
  { href: '/account/saved', label: 'Saved' },
  { href: '/account/enquiries', label: 'Enquiries' },
  { href: '/account/viewings', label: 'Viewings' },
  { href: '/account/payments', label: 'Payments' },
  { href: '/account/notifications', label: 'Notifications' },
  { href: '/account/support', label: 'Support' },
  { href: '/account/settings', label: 'Settings & privacy' },
];

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <Portal title="My account" nav={NAV}>{children}</Portal>;
}
