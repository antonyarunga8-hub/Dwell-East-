import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from '@dwell-east/domain';
import type { SavedSearchBody } from '@dwell-east/validation';
import { PropertyCard } from '@/components/property-card';
import { Button, Empty, ErrorBox, Loading } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { usePalette } from '@/lib/theme';

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primary : c.surface }}>
      <Text style={{ color: on ? c.onPrimary : c.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Same search API and filters as the website. */
type Params = { q?: string; listingType?: string; location?: string; bedrooms?: string; propertyType?: string; maxPrice?: string };
export default function SearchTab() {
  const params = useLocalSearchParams<Params>();
  // Opening another saved search or alert starts the screen again with its filters.
  return <Search key={JSON.stringify(params)} params={params} />;
}

function Search({ params }: { params: Params }) {
  const c = usePalette();
  const { api, status } = useSession();
  const [location, setLocation] = useState(params.location ?? '');
  const [q, setQ] = useState(params.q ?? '');
  const [applied, setApplied] = useState(params.q ?? '');
  const [listingType, setListingType] = useState<'RENT' | 'SALE'>(params.listingType === 'SALE' ? 'SALE' : 'RENT');
  const [bedrooms, setBedrooms] = useState<number | null>(params.bedrooms ? Number(params.bedrooms) : null);
  const [propertyType, setPropertyType] = useState<string | null>(params.propertyType ?? null);
  const [maxPrice, setMaxPrice] = useState(params.maxPrice ?? '');
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<import('@dwell-east/contracts').PublicProperty[]>([]);

  const filters = { q: applied || undefined, location: location || undefined, listingType, bedrooms: bedrooms ?? undefined, propertyType: propertyType ?? undefined, maxPrice: maxPrice ? Number(maxPrice) : undefined };
  async function save() {
    if (status !== 'signed-in') return router.push('/sign-in');
    const name = [bedrooms && `${bedrooms}+ bed`, listingType === 'RENT' ? 'homes to rent' : 'homes for sale', (location || applied) && `in ${location || applied}`].filter(Boolean).join(' ').slice(0, 80);
    try { await api.me.saveSearch({ name, query: filters as SavedSearchBody['query'], alertsEnabled: true }); Alert.alert('Search saved', 'We’ll tell you when new homes match. Find it under Saved.'); } catch (e) { Alert.alert('Could not save', errorMessage(e)); }
  }

  const state = useApi(async () => {
    const r = await api.properties.search({ ...filters, sort, page, pageSize: 20 });
    setItems((prev) => (page === 1 ? r.items : [...prev, ...r.items]));
    return r;
  }, [api, applied, location, listingType, bedrooms, propertyType, maxPrice, sort, page]);
  const reset = (fn: () => void) => { fn(); setPage(1); };

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      data={items}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PropertyCard p={item} />}
      refreshControl={<RefreshControl refreshing={state.loading && page === 1} onRefresh={() => (page === 1 ? state.reload() : setPage(1))} tintColor={c.primary} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (state.data && page < state.data.totalPages && !state.loading) setPage(page + 1); }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <TextInput accessibilityLabel="Search" value={q} onChangeText={setQ} onSubmitEditing={() => reset(() => setApplied(q))} returnKeyType="search" placeholder="Neighbourhood, estate or title" placeholderTextColor={c.muted} style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, fontSize: 16, color: c.text }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Rent" on={listingType === 'RENT'} onPress={() => reset(() => setListingType('RENT'))} />
            <Chip label="Buy" on={listingType === 'SALE'} onPress={() => reset(() => setListingType('SALE'))} />
            {[1, 2, 3, 4].map((b) => <Chip key={b} label={`${b}+ bed`} on={bedrooms === b} onPress={() => reset(() => setBedrooms(bedrooms === b ? null : b))} />)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PROPERTY_TYPES.slice(0, 6).map((t) => <Chip key={t} label={PROPERTY_TYPE_LABELS[t]} on={propertyType === t} onPress={() => reset(() => setPropertyType(propertyType === t ? null : t))} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput accessibilityLabel="Maximum price in KES" value={maxPrice} onChangeText={(v) => setMaxPrice(v.replace(/\D/g, ''))} onSubmitEditing={() => setPage(1)} keyboardType="number-pad" placeholder="Max price (KES)" placeholderTextColor={c.muted} style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: c.text }} />
            <Chip label={sort === 'newest' ? 'Newest' : sort === 'price_asc' ? 'Price ↑' : 'Price ↓'} on={false} onPress={() => reset(() => setSort(sort === 'newest' ? 'price_asc' : sort === 'price_asc' ? 'price_desc' : 'newest'))} />
          </View>
          {!!location && <Chip label={`In ${location} ✕`} on onPress={() => reset(() => setLocation(''))} />}
          {state.data && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: c.muted }}>{state.data.total} {state.data.total === 1 ? 'home' : 'homes'}</Text><Button small variant="secondary" title="Save this search" onPress={save} /></View>}
          {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
        </View>
      }
      ListEmptyComponent={state.loading ? <Loading /> : state.data ? <Empty title="No matching homes" body="Try a nearby neighbourhood or fewer filters." action={<Button small variant="secondary" title="Clear filters" onPress={() => reset(() => { setBedrooms(null); setLocation(''); setPropertyType(null); setMaxPrice(''); setApplied(''); setQ(''); })} />} /> : undefined}
      ListFooterComponent={state.loading && page > 1 ? <Loading /> : undefined}
    />
  );
}
