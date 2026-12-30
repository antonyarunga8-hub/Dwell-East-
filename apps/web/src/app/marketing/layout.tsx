'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/marketing', label: 'Overview', exact: true },
  { href: '/marketing/plan', label: '90-day plan' },
  { href: '/marketing/campaigns', label: 'Campaigns' },
  { href: '/marketing/pipeline', label: 'Pipeline' },
  { href: '/marketing/calendar', label: 'Calendar' },
  { href: '/marketing/tasks', label: 'Tasks' },
  { href: '/marketing/assistant', label: 'AI assistant', permission: 'ai:use' },
  { href: '/marketing/niches', label: 'Niches' },
  { href: '/marketing/results', label: 'Results', permission: 'marketing:report' },
  { href: '/marketing/team', label: 'Responsibilities' },
  { href: '/marketing/brand', label: 'Brand and images' },
  { href: '/marketing/connections', label: 'Connections' },
  { href: '/marketing/activity', label: 'Activity', permission: 'marketing:report' },
  { href: '/admin/cms', label: 'Pages and articles', permission: 'cms:edit' },
];
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <Portal title="Marketing" nav={NAV} requirePermission="marketing:work">{children}</Portal>;
}
