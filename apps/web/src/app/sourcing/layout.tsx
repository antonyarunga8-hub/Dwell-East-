'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/sourcing', label: 'Opportunities', exact: true },
  { href: '/sourcing/report', label: 'Report', permission: 'sourcing:read:any' },
];
export default function SourcingLayout({ children }: { children: ReactNode }) {
  return <Portal title="Property sourcing" nav={NAV} requirePermission="sourcing:work">{children}</Portal>;
}
