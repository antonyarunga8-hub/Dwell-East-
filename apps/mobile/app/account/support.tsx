import { useState } from 'react';
import { Alert, FlatList, Linking, RefreshControl, Text, View } from 'react-native';
import type { SupportReply, SupportTicket } from '@dwell-east/domain';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Button, Empty, ErrorBox, Input, Screen } from '@/components/ui';
import { SITE_URL } from '@/lib/env';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime } from '@/lib/format';

type Ticket = Pick<SupportTicket, 'id' | 'subject' | 'message' | 'status' | 'createdAt'> & { replies: Pick<SupportReply, 'id' | 'from' | 'body' | 'at'>[] };
const LABEL = { OPEN: 'Received', IN_PROGRESS: 'Being handled', RESOLVED: 'Resolved', CLOSED: 'Closed' } as const;

function Reply({ id, onSent }: { id: string; onSent: () => Promise<void> }) {
  const { api } = useSession();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try { await api.request('POST', `/api/v1/support/${id}/replies`, { body }); setBody(''); await onSent(); } catch (e) { Alert.alert('Could not send', errorMessage(e)); } finally { setBusy(false); }
  }
  return <View style={{ gap: 8 }}><Input label="Your reply" value={body} onChangeText={setBody} multiline /><Button small title="Send reply" loading={busy} disabled={body.trim().length < 2} onPress={send} /></View>;
}

function Support() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.request<Ticket[]>('GET', '/api/v1/me/support'), [api]);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      data={state.data ?? []}
      keyExtractor={(t) => t.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: t }) => (
        <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 10 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 17 }}>{t.subject}</Text>
          <Badge tone={t.status === 'RESOLVED' ? 'green' : t.status === 'CLOSED' ? 'neutral' : 'orange'} label={LABEL[t.status]} />
          <Text style={{ color: c.text }}>{t.message}</Text>
          {t.replies.map((r) => <View key={r.id} style={{ borderLeftWidth: 2, borderColor: r.from === 'STAFF' ? c.primary : c.border, paddingLeft: 10 }}><Text style={{ color: c.text }}>{r.body}</Text><Text style={{ color: c.muted, fontSize: 12 }}>{r.from === 'STAFF' ? 'Dwell East' : 'You'} · {dateTime(r.at)}</Text></View>)}
          {t.status !== 'CLOSED' && <Reply id={t.id} onSent={state.reload} />}
        </View>
      )}
      ListEmptyComponent={state.data ? <Empty title="No requests" body="Ask for help on our website while signed in, and our replies appear here." action={SITE_URL ? <Button small title="Get help" onPress={() => Linking.openURL(`${SITE_URL}/support`)} /> : undefined} /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Support /></RequireAuth></Screen>; }
