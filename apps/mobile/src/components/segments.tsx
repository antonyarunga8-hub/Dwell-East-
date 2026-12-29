import { Pressable, Text, View } from 'react-native';
import { usePalette } from '@/lib/theme';

/** Small pill switch between two or more views. */
export function Segments<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[] }) {
  const c = usePalette();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: value === k }} onPress={() => onChange(k)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: value === k ? c.primary : c.surface, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ color: value === k ? c.onPrimary : c.text, fontWeight: '700' }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
