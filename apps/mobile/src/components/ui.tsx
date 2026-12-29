import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { radius } from '@dwell-east/design-tokens';
import { usePalette } from '@/lib/theme';

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = usePalette();
  return <View style={[{ flex: 1, backgroundColor: c.background }, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  const c = usePalette();
  return <Text accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34, fontWeight: '800', color: c.text, letterSpacing: -0.4 }}>{children}</Text>;
}
export function H2({ children }: { children: ReactNode }) {
  const c = usePalette();
  return <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: c.text }}>{children}</Text>;
}
export function P({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const c = usePalette();
  return <Text style={[{ fontSize: 16, lineHeight: 24, color: muted ? c.muted : c.text }, style]}>{children}</Text>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, small }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; small?: boolean }) {
  const c = usePalette();
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : variant === 'secondary' ? c.surface : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'danger' ? c.onDanger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSm, { backgroundColor: bg, borderColor: variant === 'secondary' ? c.border : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Input({ label, error, hint, ...rest }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const c = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontWeight: '600', color: c.text }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...rest}
        style={[s.input, { borderColor: error ? c.danger : c.border, backgroundColor: c.surface, color: c.text }, rest.multiline && { minHeight: 100, textAlignVertical: 'top' }]}
      />
      {error ? <Text style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : hint ? <Text style={{ color: c.muted, fontSize: 13 }}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = usePalette();
  return <View style={[{ backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: radius.lg, padding: 16 }, style]}>{children}</View>;
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'green' | 'orange' | 'red' | 'mint' }) {
  const c = usePalette();
  const map = { neutral: [c.border, c.text], green: [c.primary, c.onPrimary], orange: [c.accentSoft, c.text], red: [c.danger, c.onDanger], mint: [c.mint, c.text] } as const;
  const [bg, fg] = map[tone];
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}><Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text></View>;
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <H2>{title}</H2>
      <P muted style={{ textAlign: 'center' }}>{body}</P>
      {action}
    </View>
  );
}

export function Loading() {
  const c = usePalette();
  return <View style={{ padding: 40 }}><ActivityIndicator color={c.primary} /></View>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = usePalette();
  return (
    <View accessibilityRole="alert" style={{ padding: 16, margin: 16, borderRadius: 16, borderWidth: 1, borderColor: c.danger, gap: 8 }}>
      <Text style={{ color: c.danger }}>{message}</Text>
      {onRetry && <Button small variant="secondary" title="Retry" onPress={onRetry} />}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderWidth: 1 },
  btnSm: { minHeight: 38, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
});
