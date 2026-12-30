import { router } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Button, Card, ErrorBox, H2, Loading, P, Screen } from '@/components/ui';
import { dateTime } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePalette } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

type Item = { id: string; title: string; scheduledFor: string };
type Overview = { approvals: { kind: string; name: string; link: string }[]; upcoming: Item[]; overdue: Item[]; failed: Item[]; tasks: { mine: number; overdue: number; unassigned: number }; unstaffed: number; responsibilities: number };

function Marketing() {
  const c = usePalette();
  const { api, can } = useSession();
  const state = useApi(() => api.request<Overview>('GET', '/api/v1/marketing/overview'), [api]);
  const d = state.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button small variant="secondary" title="Calendar" onPress={() => router.push('/marketing/calendar')} />
        <Button small variant="secondary" title="Campaigns" onPress={() => router.push('/marketing/campaigns')} />
        <Button small variant="secondary" title="Tasks" onPress={() => router.push('/marketing/tasks')} />
        {can('marketing:report') && <Button small variant="secondary" title="Results" onPress={() => router.push('/marketing/results')} />}
        {can('ai:use') && <Button small variant="secondary" title="AI assistant" onPress={() => router.push('/marketing/assistant')} />}
      </View>
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {!d && state.loading && <Loading />}
      {d && <>
        {d.unstaffed > 0 && <P muted>Nobody holds {d.unstaffed} of the {d.responsibilities} marketing responsibilities yet.</P>}
        <Card><H2>Waiting for approval</H2>{d.approvals.length ? d.approvals.map((a, i) => <P key={i}>{a.kind}: {a.name}</P>) : <P muted>Nothing is waiting.</P>}</Card>
        <Card><H2>Needs attention</H2>{d.failed.length + d.overdue.length ? <>{d.failed.map((p) => <P key={p.id}>Not published: {p.title}</P>)}{d.overdue.map((p) => <P key={p.id}>Due now: {p.title}</P>)}</> : <P muted>No failed or overdue posts.</P>}</Card>
        <Card><H2>Next 7 days</H2>{d.upcoming.length ? d.upcoming.map((p) => <P key={p.id}>{dateTime(p.scheduledFor)}: {p.title}</P>) : <P muted>No approved posts in the next 7 days.</P>}</Card>
        <Card><H2>Tasks</H2><P>{d.tasks.mine} for you, {d.tasks.overdue} overdue, {d.tasks.unassigned} with no owner</P></Card>
      </>}
    </ScrollView>
  );
}
export default function Page() { return <Screen><RequireAuth><Marketing /></RequireAuth></Screen>; }
