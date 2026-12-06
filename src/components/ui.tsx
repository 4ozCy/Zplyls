import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Entry } from '../core/types.ts';
import { CSS_EASE_IN_OUT, CSS_EASE_OUT, enterFade } from '../motion.ts';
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
  // Feedback on press-in: 3% scale in 120ms, the most a control touched this often should move.
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      pressRetentionOffset={16}
    >
      <Animated.View
        style={[
          s.button,
          primary ? s.buttonPrimary : s.buttonSecondary,
          { transitionProperty: ['transform', 'opacity'], transitionDuration: '120ms', transitionTimingFunction: CSS_EASE_OUT },
          (disabled || busy) && { opacity: 0.4 },
          pressed && { transform: [{ scale: 0.97 }], opacity: 0.85 },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={primary ? colors.accentText : colors.text} />
        ) : (
          <Text style={[s.buttonText, { color: primary ? colors.accentText : kind === 'danger' ? colors.danger : colors.text }]}>{label}</Text>
        )}
      </Animated.View>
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
    <Animated.View entering={enterFade} style={s.message} accessibilityLiveRegion="polite">
      {loading && <ActivityIndicator color={colors.textDim} style={{ marginBottom: space.md }} />}
      <Text style={s.messageTitle}>{title}</Text>
      {body ? <Text style={s.messageBody}>{body}</Text> : null}
      {action ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </Animated.View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 1000) / 10;
  return (
    <View
      style={s.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      {/* Absolute and childless, so animating width doesn't re-lay-out anything else. Linear: constant motion. */}
      <Animated.View style={[s.progressFill, { width: `${pct}%`, transitionProperty: 'width', transitionDuration: '300ms', transitionTimingFunction: 'linear' }]} />
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      <View style={{ flexDirection: 'row' }}>
        {/* Pill slides under the active segment; translate % is relative to its own width (one segment). */}
        <Animated.View
          style={[
            s.pill,
            {
              width: `${100 / options.length}%`,
              transform: [{ translateX: `${index * 100}%` }],
              transitionProperty: 'transform',
              transitionDuration: '220ms',
              transitionTimingFunction: CSS_EASE_IN_OUT,
            },
          ]}
        />
        {options.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: o.value === value }}
            onPress={() => {
              if (o.value === value) return;
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={s.segment}
          >
            <Animated.Text
              style={[
                s.segmentText,
                { transitionProperty: 'color', transitionDuration: '180ms', transitionTimingFunction: CSS_EASE_OUT },
                o.value === value && { color: colors.text },
              ]}
            >
              {o.label}
            </Animated.Text>
          </Pressable>
        ))}
      </View>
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
  progressFill: { position: 'absolute', left: 0, top: 0, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  segmented: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 3 },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.sm, backgroundColor: colors.surfaceStrong },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segmentText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
});
