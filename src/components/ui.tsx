import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Entry } from '../core/types.ts';
import { CSS_EASE_IN_OUT, CSS_EASE_OUT, enterFade, popIn, rollIn, rollOut } from '../motion.ts';
import { colors, radius, space, tint, type as typeRole } from '../theme.ts';

export type IconName = keyof typeof MaterialIcons.glyphMap;
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} />;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/**
 * Pressable whose content scales down on press-in. Touched often, so it stays near-imperceptible:
 * 120ms ease-out to 97%, released the same way (interruptible CSS transition, no layout work).
 */
export function PressableScale({ style, children, scale = 0.97, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode; scale?: number }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      pressRetentionOffset={16}
      {...props}
      onPressIn={(e) => (setPressed(true), props.onPressIn?.(e))}
      onPressOut={(e) => (setPressed(false), props.onPressOut?.(e))}
    >
      <Animated.View
        style={[
          style,
          { transitionProperty: ['transform', 'opacity', 'backgroundColor'], transitionDuration: '120ms', transitionTimingFunction: CSS_EASE_OUT },
          props.disabled && { opacity: 0.4 },
          pressed && { transform: [{ scale }], opacity: 0.9 },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  icon,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** danger: opens a destructive flow. destructive: the final, irreversible confirm. */
  kind?: 'primary' | 'secondary' | 'danger' | 'destructive';
  disabled?: boolean;
  busy?: boolean;
}) {
  const primary = kind === 'primary';
  const fg = primary ? colors.accentText : kind === 'destructive' ? colors.dangerText : kind === 'danger' ? colors.danger : colors.text;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[s.button, primary ? s.buttonPrimary : kind === 'destructive' ? s.buttonDestructive : kind === 'danger' ? s.buttonDanger : s.buttonSecondary]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text style={[s.buttonText, { color: fg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Icon name="search" size={20} color={colors.textFaint} />
      <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textFaint}
      accessibilityLabel={placeholder}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      style={s.searchInput}
    />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => onChangeText('')}>
          <Icon name="close" size={18} color={colors.textDim} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Cover art, or a tinted placeholder whose colour is derived from `seed` so each playlist/album stays recognisable. */
export function Artwork({ uri, size, seed = '', icon = 'music-note' }: { uri: string | null; size: number; seed?: string; icon?: IconName }) {
  const r = size > 60 ? radius.lg : size > 44 ? radius.sm : 8;
  if (uri) return <Image source={uri} style={{ width: size, height: size, borderRadius: r, borderCurve: 'continuous' }} transition={150} recyclingKey={uri} />;
  const t = tint(seed);
  return (
    <View style={{ width: size, height: size, borderRadius: r, borderCurve: 'continuous', backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={Math.round(size * 0.45)} color={t.fg} />
    </View>
  );
}

/** Round initials badge for an artist, tinted from the name like playlist artwork. */
export function ArtistAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const t = tint(name);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.fg, fontSize: size * 0.36, fontWeight: '800' }} allowFontScaling={false}>
        {initials}
      </Text>
    </View>
  );
}

/** Pulsing placeholder block for first loads. */
export function Skeleton({ width, height, r = 6 }: { width: number | `${number}%`; height: number; r?: number }) {
  return (
    <Animated.View
      style={{
        width,
        height,
        borderRadius: r,
        backgroundColor: colors.surfaceStrong,
        animationName: { from: { opacity: 0.45 }, to: { opacity: 1 } },
        animationDuration: '900ms',
        animationIterationCount: 'infinite',
        animationDirection: 'alternate',
        animationTimingFunction: CSS_EASE_IN_OUT,
      }}
    />
  );
}

export function SkeletonRows({ count = 6, art = 56 }: { count?: number; art?: number }) {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
          <Skeleton width={art} height={art} r={art > 44 ? radius.sm : 8} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton width={`${70 - ((i * 17) % 30)}%`} height={14} />
            <Skeleton width="35%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Small rounded label with an optional icon, for counts and status. */
export function Chip({ label, icon, color = colors.textDim }: { label: string; icon?: IconName; color?: string }) {
  return (
    <View style={s.chip}>
      {icon ? <Icon name={icon} size={14} color={color} /> : null}
      <Text style={[s.chipText, { color }]}>{label}</Text>
    </View>
  );
}

export const TRACK_ROW_HEIGHT = 60;

export function TrackRow({ entry, index, highlight }: { entry: Entry; index?: number; highlight?: boolean }) {
  const artists = entry.artists.map((a) => a.name).join(', ') || 'Unknown artist';
  return (
    <View style={[s.trackRow, highlight && { backgroundColor: colors.surface }]} accessible accessibilityLabel={`${entry.name} by ${artists}`}>
      {index !== undefined && <Text style={s.index}>{index + 1}</Text>}
      <Artwork uri={entry.image} size={40} seed={entry.album?.name ?? entry.name} icon={entry.kind === 'local' ? 'folder' : entry.kind === 'episode' ? 'podcasts' : 'music-note'} />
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

export function Message({ title, body, loading, action, icon }: { title: string; body?: string; loading?: boolean; action?: ReactNode; icon?: IconName }) {
  return (
    <Animated.View entering={enterFade} style={s.message} accessibilityLiveRegion="polite">
      {loading && <ActivityIndicator color={colors.textDim} style={{ marginBottom: space.md }} />}
      {icon && !loading ? (
        <View style={s.messageIcon}>
          <Icon name={icon} size={28} color={colors.textDim} />
        </View>
      ) : null}
      <Text style={s.messageTitle} selectable>
        {title}
      </Text>
      {body ? (
        <Text style={s.messageBody} selectable>
          {body}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </Animated.View>
  );
}

/**
 * Static ambient light behind a focal area: one radial gradient, no animation, ignores touches.
 * Where gradients aren't rendered (old arch, some web builds) it simply isn't there.
 */
export function Glow({ color = 'rgba(167,243,208,0.16)', at = 'top left', height = 320 }: { color?: string; at?: string; height?: number }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height, experimental_backgroundImage: `radial-gradient(ellipse at ${at}, ${color} 0%, transparent 70%)` }}
    />
  );
}

export type Tone = 'busy' | 'success' | 'warning' | 'error';
const TONE: Record<Tone, { color: string; soft: string; icon: IconName | null; label: string }> = {
  busy: { color: colors.accent, soft: colors.accentSoft, icon: null, label: 'In progress' },
  success: { color: colors.success, soft: colors.accentSoft, icon: 'check', label: 'Done' },
  warning: { color: colors.warn, soft: colors.warnSoft, icon: 'priority-high', label: 'Needs attention' },
  error: { color: colors.danger, soft: colors.dangerSoft, icon: 'close', label: 'Failed' },
};

/**
 * One panel for every operation outcome. Tone is always stated in words (status label + title),
 * never by colour or icon alone. Only a confirmed success gets the pop.
 */
export function StatusPanel({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const t = TONE[tone];
  return (
    <View style={[s.status, { borderColor: t.soft }]} accessibilityLiveRegion="polite">
      <View style={[s.statusEdge, { backgroundColor: t.color }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Animated.View entering={tone === 'success' ? popIn : enterFade} style={[s.statusBadge, { backgroundColor: t.soft }]}>
          {t.icon ? <Icon name={t.icon} size={24} color={t.color} /> : <ActivityIndicator color={t.color} />}
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typeRole.status, { color: t.color }]}>{t.label.toUpperCase()}</Text>
          <Text style={typeRole.title} selectable>
            {title}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** A number that rolls up when it changes (old value slides out, new one in). Placeholder text sizes the box. */
export function RollingNumber({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  return (
    <View style={{ overflow: 'hidden' }} accessibilityLiveRegion="polite">
      <Text style={[style, { opacity: 0 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {value}
      </Text>
      <Animated.Text key={value} entering={rollIn} exiting={rollOut} style={[style, { position: 'absolute', left: 0, top: 0 }]}>
        {value}
      </Animated.Text>
    </View>
  );
}

/** Large figure + label for real counts. */
export function Stat({ value, label, color = colors.text }: { value: number | string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={[typeRole.number, { color }]}>{value}</Text>
      <Text style={typeRole.meta}>{label}</Text>
    </View>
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
  card: { borderCurve: 'continuous', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg },
  button: { minHeight: 50, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.accent, boxShadow: '0 6px 24px rgba(167,243,208,0.18)' },
  buttonDestructive: { backgroundColor: colors.danger },
  buttonDanger: { backgroundColor: 'rgba(252,165,165,0.08)', borderColor: 'rgba(252,165,165,0.22)', borderWidth: StyleSheet.hairlineWidth },
  buttonSecondary: { backgroundColor: colors.surfaceStrong, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
  buttonText: { fontSize: 16, fontWeight: '600' },
  search: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 46 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  trackRow: { height: TRACK_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg },
  index: { color: colors.textFaint, width: 36, fontSize: 13, fontVariant: ['tabular-nums'] },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  message: { padding: space.xl, alignItems: 'center' },
  messageIcon: { width: 64, height: 64, borderRadius: 32, marginBottom: space.lg, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  status: { gap: space.md, padding: space.lg, paddingLeft: space.lg + 4, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, backgroundColor: colors.bgRaised, overflow: 'hidden' },
  statusEdge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  statusBadge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  messageTitle: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  messageBody: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: space.sm },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceStrong, overflow: 'hidden' },
  progressFill: { position: 'absolute', left: 0, top: 0, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  segmented: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 3 },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.sm, backgroundColor: colors.surfaceStrong },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segmentText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
});
