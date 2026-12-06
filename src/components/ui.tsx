import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import type { Entry } from '../core/types.ts';
import { colors, radius, space } from '../theme.ts';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [s.button, primary ? s.buttonPrimary : s.buttonSecondary, (disabled || busy) && { opacity: 0.4 }, pressed && { opacity: 0.75 }]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? colors.accentText : colors.text} />
      ) : (
        <Text style={[s.buttonText, { color: primary ? colors.accentText : kind === 'danger' ? colors.danger : colors.text }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textFaint}
      accessibilityLabel={placeholder}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      style={s.search}
    />
  );
}

export function Artwork({ uri, size }: { uri: string | null; size: number }) {
  return uri ? (
    <Image source={uri} style={{ width: size, height: size, borderRadius: size > 60 ? radius.md : 6 }} transition={150} recyclingKey={uri} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size > 60 ? radius.md : 6, backgroundColor: colors.surfaceStrong }} />
  );
}

export const TRACK_ROW_HEIGHT = 60;

export function TrackRow({ entry, index, highlight }: { entry: Entry; index?: number; highlight?: boolean }) {
  const artists = entry.artists.map((a) => a.name).join(', ') || 'Unknown artist';
  return (
    <View style={[s.trackRow, highlight && { backgroundColor: colors.surface }]} accessible accessibilityLabel={`${entry.name} by ${artists}`}>
      {index !== undefined && <Text style={s.index}>{index + 1}</Text>}
      <Artwork uri={entry.image} size={40} />
      <View style={{ flex: 1, marginLeft: space.md }}>
        <Text style={[s.title, entry.kind === 'missing' && { color: colors.textFaint }]} numberOfLines={1}>
          {entry.name}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {artists}
          {entry.album ? ` · ${entry.album.name}` : ''}
          {entry.kind === 'local' ? ' · Local file' : entry.kind === 'episode' ? ' · Episode' : ''}
        </Text>
      </View>
    </View>
  );
}

export function Message({ title, body, loading, action }: { title: string; body?: string; loading?: boolean; action?: ReactNode }) {
  return (
    <View style={s.message} accessibilityLiveRegion="polite">
      {loading && <ActivityIndicator color={colors.textDim} style={{ marginBottom: space.md }} />}
      <Text style={s.messageTitle}>{title}</Text>
      {body ? <Text style={s.messageBody}>{body}</Text> : null}
      {action ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: Math.max(0, Math.min(1, value)), duration: 250, useNativeDriver: false }).start();
  }, [value, anim]);
  return (
    <View
      style={s.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[s.progressFill, { width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[s.segment, o.value === value && { backgroundColor: colors.surfaceStrong }]}
        >
          <Text style={[s.segmentText, o.value === value && { color: colors.text }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const text = StyleSheet.create({
  h1: { color: colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.textDim, fontSize: 15, lineHeight: 21 },
  small: { color: colors.textFaint, fontSize: 13 },
  label: { color: colors.textFaint, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
});

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg },
  button: { minHeight: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surfaceStrong, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
  buttonText: { fontSize: 16, fontWeight: '600' },
  search: {
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.text,
    paddingHorizontal: space.lg,
    fontSize: 16,
  },
  trackRow: { height: TRACK_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg },
  index: { color: colors.textFaint, width: 36, fontSize: 13, fontVariant: ['tabular-nums'] },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  message: { padding: space.xl, alignItems: 'center' },
  messageTitle: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  messageBody: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: space.sm },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceStrong, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: colors.accent },
  segmented: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segmentText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
});
