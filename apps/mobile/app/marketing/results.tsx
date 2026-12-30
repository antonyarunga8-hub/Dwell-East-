import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { NICHES, type NicheId } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { Segments } from '@/components/segments';
import { Card, ErrorBox, H2, Loading, P, Screen } from '@/components/ui';
import { humanise, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

type Row = { key: string; leads: number; qualified: number; converted: number };
type Report = { totals: { leads: number; qualified: number; viewings: number; converted: number; spendMinor: number; revenueMinor: number }; response: { contacted: number; medianHours: number | null }; bySource: Row[]; byNiche: Row[]; published: { key: string; count: number }[] };
const day = (ms: number) => new Date(ms + 3 * 3600_000).toISOString().slice(0, 10); // Nairobi has no daylight saving

function Results() {
  const c = usePalette();
  const { api } = useSession();
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const state = useApi(() => api.request<Report>('GET', '/api/v1/marketing/report', undefined, { from: day(Date.now() - (Number(days) - 1) * 86400_000), to: day(Date.now()) }), [api, days]);
  const d = state.data;
  const list = (title: string, rows: Row[], name: (k: string) => string) => <Card><H2>{title}</H2>{rows.length ? rows.map((r) => <P key={r.key}>{name(r.key)}: {r.leads} leads, {r.qualified} qualified, {r.converted} customers</P>) : <P muted>No leads in this period.</P>}</Card>;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}>
      <Segments value={days} onChange={setDays} items={[['7', '7 days'], ['30', '30 days'], ['90', '90 days']]} />
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {!d && state.loading && <Loading />}
      {d && <>
        <Card><H2>Leads</H2><P>{d.totals.leads} leads, {d.totals.qualified} qualified, {d.totals.viewings} asked for a viewing, {d.totals.converted} customers</P><P muted>{d.response.medianHours === null ? 'No first contact recorded yet.' : `Half of contacted leads heard from us within ${d.response.medianHours} hours.`}</P></Card>
        <Card><H2>Money</H2><P>Recorded spend: {money(d.totals.spendMinor)}</P><P>Commission earned: {money(d.totals.revenueMinor)}</P></Card>
        {list('By niche', d.byNiche, (k) => NICHES[k as NicheId]?.name ?? 'Not classified yet')}
        {list('How they got in touch', d.bySource, humanise)}
        <Card><H2>Published posts</H2>{d.published.length ? d.published.map((p) => <P key={p.key}>{humanise(p.key)}: {p.count}</P>) : <P muted>No posts were recorded as published.</P>}</Card>
      </>}
    </ScrollView>
  );
}
export default function Page() { return <Screen><RequireAuth><Results /></RequireAuth></Screen>; }
