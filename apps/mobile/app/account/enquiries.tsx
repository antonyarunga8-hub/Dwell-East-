import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Badge, Empty, ErrorBox, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';
import { dateTime } from '@/lib/format';

const LABEL: Record<string, string> = { NEW: 'Sent', ASSIGNED: 'With an agent', CONTACTED: 'Agent in touch', QUALIFIED: 'In progress', VIEWING_REQUESTED: 'Viewing requested', VIEWING_SCHEDULED: 'Viewing booked', VIEWING_COMPLETED: 'Viewed', NEGOTIATION: 'In negotiation', CONVERTED: 'Completed', LOST: 'Closed' };

function Enquiries() {
  const c = usePalette();
  const { api } = useSession();
  const state = useApi(() => api.me.enquiries(), [api]);
  const [open, setOpen] = useState<string | null>(null);
  const detail = useApi(() => (open ? api.me.enquiry(open) : Promise.resolve(null)), [api, open]);
  return (
    <FlatList
      contentContainerStyle={{ padding: 16, gap: 10 }}
      data={state.data ?? []}
      keyExtractor={(e) => e.id}
      refreshControl={<RefreshControl refreshing={state.loading} onRefresh={state.reload} tintColor={c.primary} />}
      ListHeaderComponent={state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : undefined}
      renderItem={({ item: e }) => (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === e.id }} onPress={() => setOpen(open === e.id ? null : e.id)} style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 6 }}>
          <Text style={{ fontWeight: '700', color: c.text }}>{e.property?.title ?? 'Enquiry'}</Text>
          <Badge tone="mint" label={LABEL[e.stage] ?? e.stage} />
          {open === e.id && detail.data && (
            <View style={{ gap: 8, marginTop: 8 }}>
              {detail.data.history.map((h) => <View key={h.id}><Text style={{ color: c.text, fontWeight: '600' }}>{h.summary}</Text>{h.body ? <Text style={{ color: c.muted }}>{h.body}</Text> : null}<Text style={{ color: c.muted, fontSize: 12 }}>{dateTime(h.at)}</Text></View>)}
              {detail.data.history.length === 0 && <Text style={{ color: c.muted }}>No updates yet.</Text>}
            </View>
          )}
        </Pressable>
      )}
      ListEmptyComponent={state.data ? <Empty title="No enquiries yet" body="Ask an agent about any home and follow the conversation here." /> : undefined}
    />
  );
}
export default function Page() { return <Screen><RequireAuth><Enquiries /></RequireAuth></Screen>; }
