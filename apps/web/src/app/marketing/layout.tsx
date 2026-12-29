'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/marketing', label: 'Results', exact: true, permission: 'marketing:report' },
  { href: '/marketing/campaigns', label: 'Campaigns' },
  { href: '/marketing/calendar', label: 'Content calendar' },
  { href: '/admin/cms', label: 'Pages and articles', permission: 'cms:edit' },
];
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <Portal title="Marketing" nav={NAV} requirePermission="marketing:work">{children}</Portal>;
}
