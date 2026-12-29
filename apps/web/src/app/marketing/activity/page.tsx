'use client';

import { DataState, PageHeader } from '@/components/layout/portal';
import { ActivityList, type Activity } from '@/components/marketing/activity';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

export default function MarketingActivityPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<Activity[]>('GET', '/api/v1/marketing/activity'), [api]);
  return <><PageHeader title="Activity" subtitle="The last 200 changes to campaigns, posts, emails, tasks and connections." /><DataState state={state}>{(d) => <section className="card p-5"><ActivityList rows={d} /></section>}</DataState></>;
}
