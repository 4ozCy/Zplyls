import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Entry } from '../core/types.ts';
import { CSS_EASE_IN_OUT, CSS_EASE_OUT, enterFade, popIn, rollIn, rollOut } from '../motion.ts';
import { colors, radius, space, tint, type as typeRole } from '../theme.ts';
import { BRAND_GRADIENT, BeamBorder, Burst, CountUp, gradient, Halo, Orbit, Sheen, shake } from './vfx.tsx';

export type IconName = keyof typeof MaterialIcons.glyphMap;
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} />;
}

/** Frosted panel: translucent so the backdrop glows through, with a lit top edge. */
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

const BUTTON: Record<'primary' | 'secondary' | 'danger' | 'destructive', { fg: string; rgb: string | null; style: ViewStyle }> = {
  primary: { fg: colors.accentText, rgb: '103,232,249', style: { backgroundColor: colors.accent, ...gradient(BRAND_GRADIENT), boxShadow: '0 8px 30px rgba(103,232,249,0.30)' } },
  destructive: { fg: colors.dangerText, rgb: '251,113,133', style: { backgroundColor: colors.danger, ...gradient('linear-gradient(135deg, #FCA5A5 0%, #FB7185 100%)'), boxShadow: '0 8px 30px rgba(251,113,133,0.35)' } },
  danger: {
    fg: colors.danger,
    rgb: null,
    style: { backgroundColor: 'rgba(252,165,165,0.08)', borderColor: 'rgba(252,165,165,0.35)', borderWidth: 1, boxShadow: '0 0 22px rgba(252,165,165,0.16), inset 0 1px 0 rgba(255,255,255,0.06)' },
  },
  secondary: { fg: colors.text, rgb: null, style: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' } },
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
  kind?: 'primary' | 'secondary' | 'danger' | 'destructive';
  disabled?: boolean;
  busy?: boolean;
}) {
  const b = BUTTON[kind];
  const live = !disabled && !busy;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[s.button, b.style]}
    >
      {/* Pulsing aura outside the edge, light sweeping across inside it. Only when the button can be pressed. */}
      {live && b.rgb ? <Halo rgb={b.rgb} radius={radius.md} /> : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.md, overflow: 'hidden' }]}>
        {live && b.rgb ? <Sheen strength={0.55} /> : null}
        <View style={[StyleSheet.absoluteFill, gradient('linear-gradient(to bottom, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 50%)'), { opacity: b.rgb ? 1 : 0.25 }]} />
      </View>
      {busy ? (
        <Orbit size={26} rgb={b.rgb ? '6,42,30' : '244,244,245'} />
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

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <Animated.View
      style={[
        s.search,
        { transitionProperty: ['borderColor', 'backgroundColor'], transitionDuration: '200ms', transitionTimingFunction: CSS_EASE_OUT },
        focused && { borderColor: 'rgba(167,243,208,0.55)', backgroundColor: 'rgba(167,243,208,0.06)' },
      ]}
    >
      {/* Focus glow fades in around the field. */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius.md, boxShadow: '0 0 24px rgba(167,243,208,0.30)', opacity: focused ? 1 : 0, transitionProperty: 'opacity', transitionDuration: '220ms' },
        ]}
      />
      <Icon name="search" size={20} color={focused ? colors.accent : colors.textFaint} />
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
        selectionColor={colors.accent}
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

/** Cover art, or a lit gradient placeholder whose colour is derived from `seed` so each playlist/album stays recognisable. */
export function Artwork({ uri, size, seed = '', icon = 'music-note' }: { uri: string | null; size: number; seed?: string; icon?: IconName }) {
  const r = size > 60 ? radius.lg : size > 44 ? radius.sm : 8;
  const t = tint(seed);
  const big = size > 60;
  const frame: ViewStyle = { width: size, height: size, borderRadius: r, borderCurve: 'continuous', boxShadow: big ? `0 10px 36px ${t.glow}` : undefined };
  return (
    <View style={frame}>
      {uri ? (
        <Image source={uri} style={{ width: size, height: size, borderRadius: r, borderCurve: 'continuous' }} transition={150} recyclingKey={uri} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: r, borderCurve: 'continuous', backgroundColor: t.bg, ...gradient(`linear-gradient(145deg, ${t.hi} 0%, ${t.deep} 100%)`), alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={Math.round(size * 0.45)} color={t.fg} />
        </View>
      )}
      {/* Gloss: a diagonal highlight like light on a sleeve. */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: r, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' }, gradient('linear-gradient(155deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0) 42%)')]}
      />
    </View>
  );
}

/** Round initials badge for an artist, lit from the top-left in a colour derived from the name. */
export function ArtistAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const t = tint(name);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.bg,
        ...gradient(`radial-gradient(circle at 30% 25%, ${t.hi} 0%, ${t.deep} 100%)`),
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: t.fg, fontSize: size * 0.36, fontWeight: '800' }} allowFontScaling={false}>
        {initials}
      </Text>
    </View>
  );
}

/** Placeholder block for first loads, with a light sweep travelling across it. */
export function Skeleton({ width, height, r = 6 }: { width: number | `${number}%`; height: number; r?: number }) {
  return (
    <View style={{ width, height, borderRadius: r, backgroundColor: colors.surfaceStrong, overflow: 'hidden' }}>
      <Sheen strength={0.12} duration={1.6} />
    </View>
  );
}

export function SkeletonRows({ count = 6, art = 56 }: { count?: number; art?: number }) {
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, opacity: 1 - i * 0.08 }}>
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
    <View style={[s.trackRow, highlight && s.trackRowLit]} accessible accessibilityLabel={`${entry.name} by ${artists}`}>
      {highlight ? <View style={s.litBar} /> : null}
      {index !== undefined && <Text style={[s.index, highlight && { color: colors.accent }]}>{index + 1}</Text>}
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
      {loading ? (
        <View style={{ marginBottom: space.lg }}>
          <Orbit size={40} />
        </View>
      ) : null}
      {icon && !loading ? (
        // Floats gently on a soft halo.
        <Animated.View
          style={{
            marginBottom: space.lg,
            animationName: { from: { transform: [{ translateY: 3 }] }, to: { transform: [{ translateY: -3 }] } },
            animationDuration: '2.4s',
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
            animationTimingFunction: CSS_EASE_IN_OUT,
          }}
        >
          <Halo rgb="161,161,170" radius={36} />
          <View style={s.messageIcon}>
            <Icon name={icon} size={30} color={colors.text} />
          </View>
        </Animated.View>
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

/** Ambient light behind a focal area: one radial gradient that ignores touches. */
export function Glow({ color = 'rgba(167,243,208,0.16)', at = 'top left', height = 320 }: { color?: string; at?: string; height?: number }) {
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, ...gradient(`radial-gradient(ellipse at ${at}, ${color} 0%, rgba(0,0,0,0) 70%)`) }} />;
}

export type Tone = 'busy' | 'success' | 'warning' | 'error';
const TONE: Record<Tone, { color: string; rgb: string; icon: IconName | null; label: string }> = {
  busy: { color: colors.accent, rgb: '167,243,208', icon: null, label: 'In progress' },
  success: { color: colors.success, rgb: '167,243,208', icon: 'check', label: 'Done' },
  warning: { color: colors.warn, rgb: '253,230,138', icon: 'priority-high', label: 'Needs attention' },
  error: { color: colors.danger, rgb: '252,165,165', icon: 'close', label: 'Failed' },
};

/**
 * One panel for every operation outcome. Tone is always stated in words (status label + title),
 * never by colour or icon alone. Busy: a beam circles the edge. Confirmed success: the badge bursts.
 * Failure: the panel shakes once.
 */
export function StatusPanel({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const t = TONE[tone];
  const body = (
    <View style={[s.status, gradient(`linear-gradient(160deg, rgba(${t.rgb},0.13) 0%, rgba(22,22,24,0.7) 55%)`), tone !== 'busy' && { borderWidth: 1, borderColor: `rgba(${t.rgb},0.25)` }]}>
      <View style={[s.statusEdge, { backgroundColor: t.color, boxShadow: `0 0 12px 1px rgba(${t.rgb},0.8)` }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: 44, height: 44 }}>
          {tone === 'busy' ? (
            <Orbit size={44} rgb={t.rgb} />
          ) : (
            <Animated.View entering={tone === 'success' ? popIn : enterFade} style={[s.statusBadge, { backgroundColor: `rgba(${t.rgb},0.14)`, borderColor: `rgba(${t.rgb},0.45)` }]}>
              {tone === 'success' ? <Halo rgb={t.rgb} radius={22} /> : null}
              <Icon name={t.icon!} size={24} color={t.color} />
            </Animated.View>
          )}
          {tone === 'success' ? <Burst rgb={t.rgb} size="mini" /> : null}
        </View>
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
  return (
    <Animated.View entering={tone === 'error' ? shake : undefined} accessibilityLiveRegion="polite">
      {tone === 'busy' ? (
        <BeamBorder radius={radius.lg} color={t.color}>
          {body}
        </BeamBorder>
      ) : (
        body
      )}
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

/** Large figure + label for real counts. Numbers count up from zero when they appear; coloured ones glow. */
export function Stat({ value, label, color = colors.text }: { value: number | string; label: string; color?: string }) {
  const style: StyleProp<TextStyle> = [typeRole.number, { color }, color !== colors.text && { textShadowColor: color, textShadowRadius: 16, textShadowOffset: { width: 0, height: 0 } }];
  return (
    <View style={{ flex: 1, gap: 2 }}>
      {typeof value === 'number' ? <CountUp value={value} style={style} /> : <Text style={style}>{value}</Text>}
      <Text style={typeRole.meta}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 1000) / 10;
  return (
    <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[s.progressFill, { width: `${pct}%`, transitionProperty: 'width', transitionDuration: '300ms', transitionTimingFunction: 'linear' }]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: 4, overflow: 'hidden', backgroundColor: colors.accent }, gradient('linear-gradient(90deg, #67E8F9 0%, #A7F3D0 100%)')]}>
          <Sheen strength={0.7} duration={1.4} />
        </View>
        {/* Glowing head at the leading edge. */}
        {pct > 0 ? <View style={s.progressHead} /> : null}
      </Animated.View>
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
              transitionDuration: '260ms',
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

/** Frosted surface shared by cards and list rows. */
export const glass: ViewStyle = {
  backgroundColor: 'rgba(22,22,26,0.62)',
  borderColor: 'rgba(255,255,255,0.09)',
  borderWidth: 1,
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 10px 30px rgba(0,0,0,0.25)',
};

/** Bottom action bar: content fades out beneath it instead of ending at a hard line. */
export const footer: ViewStyle = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  padding: space.lg,
  paddingTop: space.xl + space.md,
  gap: space.sm,
  ...gradient('linear-gradient(to bottom, rgba(10,10,11,0) 0%, rgba(10,10,11,0.86) 36%, rgba(10,10,11,0.97) 100%)'),
};

const s = StyleSheet.create({
  card: { ...glass, borderCurve: 'continuous', borderRadius: radius.lg, padding: space.lg },
  button: { minHeight: 52, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  search: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    paddingHorizontal: space.md,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 46 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  trackRow: { height: TRACK_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg },
  trackRowLit: { ...gradient('linear-gradient(90deg, rgba(167,243,208,0.12) 0%, rgba(167,243,208,0) 80%)') },
  litBar: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: colors.accent, boxShadow: '0 0 10px 1px rgba(167,243,208,0.8)' },
  index: { color: colors.textFaint, width: 36, fontSize: 13, fontVariant: ['tabular-nums'] },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  message: { padding: space.xl, alignItems: 'center' },
  messageIcon: { width: 72, height: 72, borderRadius: 36, ...glass, alignItems: 'center', justifyContent: 'center' },
  status: { gap: space.md, padding: space.lg, paddingLeft: space.lg + 6, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: 'rgba(22,22,26,0.7)' },
  statusEdge: { position: 'absolute', left: 0, top: space.lg, bottom: space.lg, width: 3, borderRadius: 2 },
  statusBadge: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  messageTitle: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  messageBody: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: space.sm },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)' },
  progressFill: { position: 'absolute', left: 0, top: 0, height: 8 },
  progressHead: { position: 'absolute', right: -5, top: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', boxShadow: '0 0 14px 4px rgba(103,232,249,0.85)' },
  segmented: { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderRadius: radius.md, padding: 3 },
  pill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceStrong,
    ...gradient('linear-gradient(135deg, rgba(167,243,208,0.26) 0%, rgba(103,232,249,0.12) 100%)'),
    borderColor: 'rgba(167,243,208,0.35)',
    borderWidth: 1,
    boxShadow: '0 0 18px rgba(167,243,208,0.18)',
  },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segmentText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
});
