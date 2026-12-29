'use client';

import type { ReactNode } from 'react';
import { Portal } from '@/components/layout/portal';

const NAV = [
  { href: '/admin', label: 'Overview', exact: true, permission: 'reports:platform' },
  { href: '/admin/moderation', label: 'Listing review', permission: 'property:moderate' },
  { href: '/admin/listings', label: 'Featured listings', permission: 'property:feature' },
  { href: '/admin/cms', label: 'Content (CMS)', permission: 'cms:edit' },
  { href: '/marketing', label: 'Marketing', permission: 'marketing:work' },
  { href: '/admin/payments', label: 'Payments', permission: 'payment:read:any' },
  { href: '/admin/users', label: 'Users & roles', permission: 'user:read' },
  { href: '/admin/agencies', label: 'Agencies & agents', permission: 'agency:approve' },
  { href: '/admin/support', label: 'Support', permission: 'support:manage' },
  { href: '/admin/notifications', label: 'Notifications', permission: 'notification:monitor' },
  { href: '/admin/automation', label: 'Automation', permission: 'crm:configure' },
  { href: '/admin/jobs', label: 'Scheduled jobs', permission: 'crm:configure' },
  { href: '/admin/erasure', label: 'Deletion requests', permission: 'user:manage' },
  { href: '/admin/audit', label: 'Audit log', permission: 'audit:read' },
  { href: '/admin/settings', label: 'Settings', permission: 'settings:manage' },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Portal title="Admin" nav={NAV} requirePermission={['property:moderate', 'cms:edit', 'user:read']}>{children}</Portal>;
}
