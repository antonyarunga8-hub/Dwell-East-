import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FEATURED_SEARCH_NEIGHBOURHOODS } from '@dwell-east/domain';
import { PropertyCard } from '@/components/property-card';
import { Empty, ErrorBox, H1, Loading, P } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';

/** Discover: the latest genuinely available listings (no placeholder inventory). */
export default function Discover() {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'RENT' | 'SALE'>('RENT');
  const latest = useApi(() => api.properties.search({ listingType: type, sort: 'newest', pageSize: 10 }), [api, type]);
  // Only a pull shows the spinner at the top; other loading shows in the list, clear of the status bar.
  const [pulled, setPulled] = useState(false);
  const refresh = () => { setPulled(true); void latest.reload().finally(() => setPulled(false)); };
  const go = () => router.push({ pathname: '/search', params: { q, listingType: type } });

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 16, paddingBottom: 32, gap: 16 }}
      refreshControl={<RefreshControl refreshing={pulled} onRefresh={refresh} tintColor={c.primary} progressViewOffset={insets.top} />}
      data={latest.data?.items ?? []}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PropertyCard p={item} />}
      ListHeaderComponent={
        <View style={{ gap: 16 }}>
          <Text style={{ color: c.secondary, fontWeight: '800', letterSpacing: 1, fontSize: 12 }}>DWELL EAST · NAIROBI</Text>
          <H1>Find a home that feels like yours.</H1>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['RENT', 'SALE'] as const).map((t) => (
              <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: type === t }} onPress={() => setType(t)} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: type === t ? c.primary : c.surface, borderWidth: 1, borderColor: c.border }}>
                <Text style={{ color: type === t ? c.onPrimary : c.text, fontWeight: '700' }}>{t === 'RENT' ? 'Rent' : 'Buy'}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 999, borderWidth: 1, borderColor: c.border, paddingLeft: 18 }}>
            <TextInput accessibilityLabel="Search by neighbourhood, estate or title" value={q} onChangeText={setQ} onSubmitEditing={go} returnKeyType="search" placeholder="Kilimani, Westlands, 2 bedroom…" placeholderTextColor={c.muted} style={{ flex: 1, paddingVertical: 14, fontSize: 16, color: c.text }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={go} style={{ backgroundColor: c.accent, borderRadius: 999, margin: 5, paddingHorizontal: 18, paddingVertical: 10 }}><Text style={{ fontWeight: '800', color: c.onAccent }}>Search</Text></Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FEATURED_SEARCH_NEIGHBOURHOODS.slice(0, 8).map((n) => (
              <Pressable key={n} accessibilityRole="button" onPress={() => router.push({ pathname: '/search', params: { q: n, listingType: type } })} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: c.mint }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: c.text, marginTop: 8 }}>Just listed</Text>
          {latest.error && <ErrorBox message={latest.error} onRetry={latest.reload} />}
          {latest.loading && !pulled && <Loading />}
        </View>
      }
      ListEmptyComponent={latest.data && (pulled || !latest.loading) ? <Empty title="No homes listed yet" body="New listings appear here as soon as they're approved. Pull to refresh." /> : undefined}
      ListFooterComponent={latest.data && latest.data.total > 10 ? <P muted style={{ textAlign: 'center' }}>Search to see all {latest.data.total} homes</P> : undefined}
    />
  );
}
