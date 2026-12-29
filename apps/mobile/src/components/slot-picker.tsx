import { FlatList, Pressable, Text, View } from 'react-native';
import { useState } from 'react';
import { upcomingViewingDates } from '@dwell-east/domain';
import { ErrorBox, Loading, P } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';

/** Day and time picker showing only times the agent is really free (asked from the server, not computed on the phone). */
export function SlotPicker({ propertyId, value, onChange }: { propertyId: string; value: string; onChange: (slot: string) => void }) {
  const c = usePalette();
  const { api } = useSession();
  const days = upcomingViewingDates(14);
  const [date, setDate] = useState(days[0]!);
  const state = useApi(() => api.slots(propertyId, date), [api, propertyId, date]);
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontWeight: '600', color: c.text }}>Day</Text>
      <FlatList horizontal data={days} keyExtractor={(d) => d} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} renderItem={({ item }) => (
        <Pressable accessibilityRole="button" accessibilityState={{ selected: item === date }} onPress={() => { setDate(item); onChange(''); }} style={{ padding: 10, borderRadius: 14, borderWidth: 1, borderColor: item === date ? c.primary : c.border, backgroundColor: item === date ? c.primary : c.surface }}>
          <Text style={{ color: item === date ? c.onPrimary : c.text, fontWeight: '700' }}>{new Date(`${item}T12:00:00+03:00`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' })}</Text>
        </Pressable>
      )} />
      <Text style={{ fontWeight: '600', color: c.text }}>Time (Nairobi)</Text>
      {state.loading ? <Loading /> : state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : !state.data?.slots.length ? <P muted>No free times on this day. Please choose another.</P> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {state.data.slots.map((s) => (
            <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: s === value }} onPress={() => onChange(s)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: s === value ? c.primary : c.border, backgroundColor: s === value ? c.mint : c.surface }}>
              <Text style={{ color: c.text }}>{new Date(s).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
