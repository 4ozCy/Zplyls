import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Entry } from '../core/types.ts';
import { CSS_EASE_IN_OUT, CSS_EASE_OUT, enterFade, rollIn, rollOut } from '../motion.ts';
import { bgAlpha, colors, fonts, radius, space, tint, type as typeRole } from '../theme.ts';
import { gradient, Odometer, shake, Spinner } from './vfx.tsx';

export type IconName = keyof typeof MaterialIcons.glyphMap;
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} />;
}

/** Flat panel one step up from the page, with a hairline edge. */
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/**
 * Pressable whose content scales down on press-in. Touched often, so it stays near-imperceptible:
 * 120ms ease-out to 97%, released the same way (interruptible CSS transition, no layout work).
 */
/** Children can be a function of the pressed state, for press feedback beyond the scale. */
export function PressableScale({
  style,
  children,
  scale = 0.97,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode | ((pressed: boolean) => ReactNode); scale?: number }) {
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
          { transitionProperty: ['transform', 'opacity'], transitionDuration: '120ms', transitionTimingFunction: CSS_EASE_OUT },
          props.disabled && { opacity: 0.35 },
          pressed && { transform: [{ scale }], opacity: 0.85 },
        ]}
      >
        {typeof children === 'function' ? children(pressed) : children}
      </Animated.View>
    </Pressable>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'destructive';
const BUTTON: Record<ButtonKind, { fg: string; under: string; style: ViewStyle }> = {
  primary: { fg: colors.accentText, under: colors.accent, style: { backgroundColor: colors.accent } },
  destructive: { fg: colors.dangerText, under: colors.danger, style: { backgroundColor: colors.danger } },
  danger: { fg: colors.danger, under: colors.bg, style: { borderWidth: 1.5, borderColor: colors.danger } },
  secondary: { fg: colors.text, under: colors.bg, style: { borderWidth: 1.5, borderColor: colors.borderStrong } },
};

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
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
}) {
  const b = BUTTON[kind];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[s.button, b.style]}
    >
      {busy ? (
        <Spinner size={24} color={b.fg} hole={b.under} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {icon ? <Icon name={icon} size={20} color={b.fg} /> : null}
          <Text style={[s.buttonText, { color: b.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

/** Underlined search input: the rule brightens while focused. */
export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <Animated.View style={[s.search, { transitionProperty: 'borderColor', transitionDuration: '200ms', transitionTimingFunction: CSS_EASE_OUT }, focused && { borderColor: colors.text }]}>
      <Icon name="search" size={20} color={focused ? colors.text : colors.textFaint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        selectionColor={colors.text}
        style={s.searchInput}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => onChangeText('')}>
          <Icon name="close" size={18} color={colors.textDim} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/** First character of a word that isn't ASCII punctuation (".Paak" gives "P"). Non-Latin scripts pass through. */
const initial = (w: string) => Array.from(w).find((ch) => !/[\s!-/:-@[-`{-~]/.test(ch))?.toUpperCase() ?? '';

/**
 * Cover art. Without one: a printed sleeve, the name's first letter on a colour derived from it,
 * so each playlist or album stays recognisable. `icon` replaces the letter (local files, episodes).
 */
export function Artwork({ uri, size, seed = '', icon }: { uri: string | null; size: number; seed?: string; icon?: IconName }) {
  const r = size > 60 ? radius.sm : 2;
  if (uri) return <Image source={uri} style={{ width: size, height: size, borderRadius: r }} transition={150} recyclingKey={uri} />;
  const t = tint(seed);
  const letter = initial(seed);
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: t.bg, overflow: 'hidden', alignItems: icon ? 'center' : 'flex-start', justifyContent: icon ? 'center' : 'flex-end', paddingLeft: icon ? 0 : size * 0.1 }}>
      {icon || !letter ? (
        <Icon name={icon ?? 'music-note'} size={Math.round(size * 0.46)} color={t.fg} />
      ) : (
        <Text style={{ fontFamily: fonts.display, fontSize: size * 0.7, lineHeight: size * 0.74, color: t.fg, marginBottom: -size * 0.06 }} allowFontScaling={false}>
          {letter}
        </Text>
      )}
    </View>
  );
}

/** Round initials badge for an artist, in a colour derived from the name. */
export function ArtistAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const t = tint(name);
  const initials = name.split(/\s+/).map(initial).filter(Boolean).slice(0, 2).join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.fg, fontFamily: fonts.display, fontSize: size * 0.46, lineHeight: size * 0.56 }} allowFontScaling={false}>
        {initials}
      </Text>
    </View>
  );
}

const PULSE = { from: { opacity: 0.4 }, to: { opacity: 1 } };

/** Placeholder block for first loads: a slow pulse, no shimmer. */
export function Skeleton({ width, height, r = 2 }: { width: number | `${number}%`; height: number; r?: number }) {
  return (
    <Animated.View
      style={{
        width,
        height,
        borderRadius: r,
        backgroundColor: colors.surfaceStrong,
        animationName: PULSE,
        animationDuration: '1s',
        animationIterationCount: 'infinite',
        animationDirection: 'alternate',
        animationTimingFunction: CSS_EASE_IN_OUT,
      }}
    />
  );
}

export function SkeletonRows({ count = 6, art = 52 }: { count?: number; art?: number }) {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, opacity: 1 - i * 0.09 }}>
          <Skeleton width={art} height={art} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton width={`${70 - ((i * 17) % 30)}%`} height={13} />
            <Skeleton width="35%" height={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Catalogue tag: outlined, uppercase, for counts and status. */
export function Chip({ label, icon, color = colors.textDim }: { label: string; icon?: IconName; color?: string }) {
  return (
    <View style={[s.chip, { borderColor: color === colors.textDim ? colors.borderStrong : color }]}>
      {icon ? <Icon name={icon} size={13} color={color} /> : null}
      <Text style={[s.chipText, { color }]}>{label}</Text>
    </View>
  );
}

export const TRACK_ROW_HEIGHT = 60;

/** One track. `delta` (preview) shows how far it moves: positive is up the list. */
export function TrackRow({ entry, index, highlight, delta }: { entry: Entry; index?: number; highlight?: boolean; delta?: number }) {
  const artists = entry.artists.map((a) => a.name).join(', ') || 'Unknown artist';
  const moved = delta ? `, moves ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)}` : '';
  return (
    <View style={s.trackRow} accessible accessibilityLabel={`${entry.name} by ${artists}${moved}`}>
      {index !== undefined && (
        <Text style={[s.index, highlight && { color: colors.text }]} allowFontScaling={false}>
          {index + 1}
        </Text>
      )}
      <Artwork uri={entry.image} size={40} seed={entry.album?.name ?? entry.name} icon={entry.kind === 'local' ? 'folder' : entry.kind === 'episode' ? 'podcasts' : undefined} />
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
      {delta ? (
        <View style={s.delta}>
          <Icon name={delta > 0 ? 'north' : 'south'} size={12} color={delta > 0 ? colors.text : colors.textFaint} />
          <Text style={[s.deltaText, { color: delta > 0 ? colors.text : colors.textFaint }]} allowFontScaling={false}>
            {Math.abs(delta)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function Message({ title, body, loading, action, icon }: { title: string; body?: string; loading?: boolean; action?: ReactNode; icon?: IconName }) {
  return (
    <Animated.View entering={enterFade} style={s.message} accessibilityLiveRegion="polite">
      {loading ? (
        <View style={{ marginBottom: space.lg }}>
          <Spinner size={36} />
        </View>
      ) : null}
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

export type Tone = 'busy' | 'success' | 'warning' | 'error';
const TONE: Record<Tone, { color: string; label: string }> = {
  busy: { color: colors.text, label: 'In progress' },
  success: { color: colors.success, label: 'Done' },
  warning: { color: colors.warn, label: 'Needs attention' },
  error: { color: colors.danger, label: 'Failed' },
};

/** One panel for every operation outcome. The tone is always stated in words, never by colour alone. Failure shakes once. */
export function StatusPanel({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const t = TONE[tone];
  return (
    <Animated.View entering={tone === 'error' ? shake : undefined} accessibilityLiveRegion="polite" style={[s.status, { borderLeftColor: t.color }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {tone === 'busy' ? <Spinner size={14} hole={colors.bgRaised} /> : <View style={[s.statusDot, { backgroundColor: t.color }]} />}
        <Text style={[typeRole.status, { color: t.color }]}>{t.label.toUpperCase()}</Text>
      </View>
      <Text style={typeRole.title} selectable>
        {title}
      </Text>
      {children}
    </Animated.View>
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

/** Large figure over a small caption, for real counts. */
export function Stat({ value, label, color = colors.text }: { value: number | string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      {typeof value === 'number' ? (
        <Odometer value={value.toLocaleString()} style={[typeRole.number, { color }]} />
      ) : (
        <Text style={[typeRole.number, { color }]} selectable>
          {value}
        </Text>
      )}
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 1000) / 10;
  return (
    <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[s.progressFill, { width: `${pct}%`, transitionProperty: 'width', transitionDuration: '300ms', transitionTimingFunction: 'linear' }]} />
    </View>
  );
}

/** Underlined tabs: the rule slides to the active one. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      <View style={{ flexDirection: 'row' }}>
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
            <Animated.Text style={[s.segmentText, { transitionProperty: 'color', transitionDuration: '180ms', transitionTimingFunction: CSS_EASE_OUT }, o.value === value && { color: colors.text }]}>
              {o.label}
            </Animated.Text>
          </Pressable>
        ))}
      </View>
      {/* Translate % is relative to the rule's own width (one tab). */}
      <Animated.View
        style={[
          s.underline,
          { width: `${100 / options.length}%`, transform: [{ translateX: `${index * 100}%` }], transitionProperty: 'transform', transitionDuration: '260ms', transitionTimingFunction: CSS_EASE_IN_OUT },
        ]}
      />
    </View>
  );
}

export const text = StyleSheet.create({
  h1: { color: colors.text, fontFamily: fonts.display, fontSize: 36, lineHeight: 38, textTransform: 'uppercase' },
  h2: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 26, textTransform: 'uppercase' },
  body: { color: colors.textDim, fontSize: 15, lineHeight: 21 },
  small: { color: colors.textFaint, fontSize: 13, lineHeight: 18 },
  label: { color: colors.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
});

/** Flat surface shared by panels and grouped rows. */
export const panel: ViewStyle = { backgroundColor: colors.bgRaised, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth };

/** Bottom action bar: content fades out beneath it instead of ending at a hard line. */
export const footer: ViewStyle = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  padding: space.lg,
  paddingTop: space.xl + space.md,
  gap: space.sm,
  ...gradient(`linear-gradient(to bottom, ${bgAlpha(0)} 0%, ${bgAlpha(0.9)} 34%, ${colors.bg} 100%)`),
};

const s = StyleSheet.create({
  card: { ...panel, borderRadius: radius.md, padding: space.lg },
  button: { minHeight: 54, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonText: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 26, letterSpacing: 1, textTransform: 'uppercase' },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 1, borderColor: colors.borderStrong },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 46 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 2, borderWidth: 1 },
  chipText: { fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase', fontVariant: ['tabular-nums'] },
  trackRow: { height: TRACK_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  index: { color: colors.textFaint, width: 40, fontFamily: fonts.displayBold, fontSize: 18, fontVariant: ['tabular-nums'] },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 1, marginLeft: space.sm, minWidth: 34, justifyContent: 'flex-end' },
  deltaText: { fontFamily: fonts.displayBold, fontSize: 17, fontVariant: ['tabular-nums'] },
  message: { padding: space.xl, alignItems: 'center' },
  messageIcon: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  messageTitle: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 32, textAlign: 'center', textTransform: 'uppercase' },
  messageBody: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: space.sm },
  status: { gap: space.md, padding: space.lg, backgroundColor: colors.bgRaised, borderLeftWidth: 3, borderRadius: radius.sm },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statLabel: { color: colors.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceStrong, overflow: 'hidden' },
  progressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.text },
  segmented: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  segment: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  segmentText: { color: colors.textFaint, fontFamily: fonts.displayBold, fontSize: 19, letterSpacing: 0.8, textTransform: 'uppercase' },
  underline: { position: 'absolute', left: 0, bottom: -1, height: 2, backgroundColor: colors.text },
});
