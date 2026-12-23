import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import type { PublicProperty } from '@dwell-east/contracts';
import { usePalette } from '@/lib/theme';
import { priceLabel } from '@/lib/format';

export function PropertyCard({ p }: { p: PublicProperty }) {
  const c = usePalette();
  const cover = p.media[0];
  return (
    <Link href={`/property/${p.slug}`} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceLabel(p)}`} style={{ backgroundColor: c.surface, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
        <View style={{ aspectRatio: 4 / 3, backgroundColor: c.mint }}>
          {cover && <Image source={{ uri: cover.url }} alt={cover.alt} style={{ flex: 1 }} contentFit="cover" transition={150} />}
        </View>
        <View style={{ padding: 14, gap: 4 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: c.text }}>{priceLabel(p)}</Text>
          <Text numberOfLines={1} style={{ fontSize: 15, color: c.text }}>{p.title}</Text>
          <Text style={{ fontSize: 13, color: c.muted }}>{p.bedrooms} bed · {p.bathrooms} bath · {p.locationLabel}</Text>
        </View>
      </Pressable>
    </Link>
  );
}
