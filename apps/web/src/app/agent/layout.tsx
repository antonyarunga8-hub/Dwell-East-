'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/agent', label: 'Dashboard', exact: true },
  { href: '/agent/leads', label: 'Leads' },
  { href: '/agent/viewings', label: 'Viewings' },
  { href: '/agent/tasks', label: 'Tasks' },
  { href: '/agent/listings', label: 'Listings' },
  { href: '/agent/performance', label: 'Performance' },
  { href: '/agent/availability', label: 'Time off' },
  { href: '/agent/team', label: 'Team', permission: 'agency:members:manage' },
  { href: '/agent/profile', label: 'Profile' },
];

export default function AgentLayout({ children }: { children: ReactNode }) {
  return <Portal title="Agent workspace" nav={NAV} requirePermission={['lead:read:own', 'lead:read:agency']}>{children}</Portal>;
}
