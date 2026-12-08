// Motion with a job. The cover backdrop carries the playlist's colour, the record turns while Spotify
// works and its tonearm tracks real progress, a stamp lands on the outcome, and the sort strip shows
// tracks sliding into their new order. Every piece is decorative: screens always say the same in words.
import { Image } from 'expo-image';
import { useHeaderHeight, useIsFocused } from 'expo-router/react-navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';
import { CSS_EASE_IN_OUT, CSS_EASE_OUT } from '../motion.ts';
import { bgAlpha, colors, fonts, radius, tint } from '../theme.ts';

const WEB = process.env.EXPO_OS === 'web';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** CSS gradient that renders on native (New Architecture) and on web. */
export const gradient = (css: string): ViewStyle => (WEB ? ({ backgroundImage: css } as ViewStyle) : { experimental_backgroundImage: css });

/** Page behind every route: plain black, or on playlist screens the cover bleeding down from the top. */
export function Screen({ children, cover }: { children: ReactNode; cover?: { uri: string | null; seed: string } | null }) {
  const headerHeight = useHeaderHeight();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      {cover ? <CoverBackdrop uri={cover.uri} seed={cover.seed} /> : null}
      <View style={{ flex: 1, paddingTop: headerHeight }}>{children}</View>
    </View>
  );
}

const DRIFT = {
  from: { transform: [{ scale: 1.3 }, { translateX: '-4%' }, { translateY: '-3%' }] },
  to: { transform: [{ scale: 1.45 }, { translateX: '4%' }, { translateY: '3%' }] },
};

/** Blurred cover, drifting slowly (Ken Burns), fading into the page. Falls back to the playlist's sleeve colour. */
function CoverBackdrop({ uri, seed }: { uri: string | null; seed: string }) {
  const focused = useIsFocused();
  return (
    <View pointerEvents="none" style={s.backdrop} {...hidden}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: tint(seed).bg,
            animationName: DRIFT,
            animationDuration: '30s',
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
            animationTimingFunction: CSS_EASE_IN_OUT,
            animationPlayState: focused ? 'running' : 'paused',
          },
        ]}
      >
        {/* Android caps the blur at 25 on a 4x downsample, so 25 there is already very soft. */}
        {uri ? <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={WEB ? 70 : 25} transition={600} /> : null}
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, gradient(`linear-gradient(to bottom, ${bgAlpha(0.25)} 0%, ${bgAlpha(0.7)} 45%, ${colors.bg} 100%)`)]} />
    </View>
  );
}

const SPIN = { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } };
const GROOVES = [0.94, 0.86, 0.79, 0.72, 0.65, 0.58, 0.5, 0.44];

/** A record: grooves, a label with the cover, a spindle hole. The label turns at 33⅓ rpm (1.8 s a turn) while `spinning`. */
export function Record({ size, uri, seed, spinning, speed = 1.8 }: { size: number; uri?: string | null; seed: string; spinning: boolean; speed?: number }) {
  const focused = useIsFocused();
  const label = size * 0.38;
  return (
    <View style={[s.record, { width: size, height: size, borderRadius: size / 2 }]} {...hidden}>
      {GROOVES.map((g) => (
        <View key={g} style={[s.groove, { width: size * g, height: size * g, borderRadius: (size * g) / 2 }]} />
      ))}
      <Animated.View
        style={{
          width: label,
          height: label,
          borderRadius: label / 2,
          overflow: 'hidden',
          backgroundColor: tint(seed).bg,
          animationName: SPIN,
          animationDuration: `${speed}s`,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'linear',
          animationPlayState: spinning && focused ? 'running' : 'paused',
        }}
      >
        {uri ? <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {/* A printed mark on the label, so the turning reads even on a plain label. */}
        <View style={{ position: 'absolute', top: label * 0.1, left: label / 2 - 1.5, width: 3, height: label * 0.2, backgroundColor: bgAlpha(0.6) }} />
      </Animated.View>
      <View style={{ position: 'absolute', width: size * 0.035, height: size * 0.035, borderRadius: size, backgroundColor: colors.bg }} />
      {/* The light stays put while the record turns under it. */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          gradient(
            'linear-gradient(135deg, rgba(255,255,255,0) 20%, rgba(255,255,255,0.08) 33%, rgba(255,255,255,0) 44%, rgba(255,255,255,0) 57%, rgba(255,255,255,0.05) 68%, rgba(255,255,255,0) 80%)',
          ),
        ]}
      />
    </View>
  );
}

export type StageTone = 'busy' | 'success' | 'warning' | 'error';
const STAMP: Record<Exclude<StageTone, 'busy'>, { word: string; color: string }> = {
  success: { word: 'Done', color: colors.success },
  warning: { word: 'Check', color: colors.warn },
  error: { word: 'Failed', color: colors.danger },
};
const STAMP_IN = {
  '0%': { opacity: 0, transform: [{ scale: 2.4 }, { rotate: '-22deg' }] },
  '60%': { opacity: 1, transform: [{ scale: 0.92 }, { rotate: '-9deg' }], animationTimingFunction: CSS_EASE_OUT },
  '100%': { opacity: 1, transform: [{ scale: 1 }, { rotate: '-10deg' }] },
};

/**
 * Turntable for long Spotify operations. While busy the record turns and the tonearm moves from the
 * outer groove toward the label as `progress` (0..1) grows. When the work ends the arm lifts off,
 * the record stops and a stamp lands with the outcome.
 */
export function Stage({
  tone,
  progress = 0,
  uri,
  seed,
  word,
  size = 200,
}: {
  tone: StageTone;
  progress?: number;
  uri?: string | null;
  seed: string;
  /** Stamp text for a confirmed success ("Sorted", "Removed"). Warnings and failures keep their own words. */
  word?: string;
  size?: number;
}) {
  const busy = tone === 'busy';
  // Pivot sits top-right of the record. 0deg parks the arm beside it; 20deg..37deg runs outer groove to label.
  const angle = busy ? 20 + 17 * Math.max(0, Math.min(1, progress)) : 0;
  const pivot = { x: size * 1.08, y: size * 0.03 };
  const stamp = busy ? null : STAMP[tone];
  return (
    <View style={{ width: size * 1.15, height: size, alignSelf: 'center' }} {...hidden}>
      <Record size={size} uri={uri} seed={seed} spinning={busy} />
      <Animated.View
        style={{
          position: 'absolute',
          left: pivot.x - 6,
          top: pivot.y,
          width: 12,
          height: size * 0.9,
          alignItems: 'center',
          transformOrigin: '50% 0%',
          transform: [{ rotate: `${angle}deg` }],
          transitionProperty: 'transform',
          transitionDuration: '700ms',
          transitionTimingFunction: CSS_EASE_IN_OUT,
        }}
      >
        <View style={{ flex: 1, width: 3, borderRadius: 2, backgroundColor: colors.textDim }} />
        <View style={{ width: 12, height: 20, borderRadius: 2, backgroundColor: colors.text }} />
      </Animated.View>
      <View style={[s.pivot, { left: pivot.x - 10, top: pivot.y - 10 }]} />
      {stamp ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Animated.View
            key={tone}
            style={[
              s.stamp,
              { borderColor: stamp.color },
              { animationName: STAMP_IN, animationDuration: '460ms', animationDelay: '450ms', animationFillMode: 'backwards' },
            ]}
          >
            <Text style={[s.stampText, { color: stamp.color }]} allowFontScaling={false}>
              {tone === 'success' && word ? word : stamp.word}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const STRIP_MAX = 160;

/**
 * The playlist as a row of thin bars, one per track (sampled above 160), each coloured by its artist.
 * `at[i]` is the slot for track i. Change it and the bars slide there, so a sort plays out as motion.
 * With `intro`, bars start in the original order and move to `at` once the screen has settled.
 */
export function SortStrip({ colors: barColors, at, dim, height = 36, intro }: { colors: string[]; at?: number[]; dim?: boolean[]; height?: number; intro?: boolean }) {
  const [settled, setSettled] = useState(!intro);
  useEffect(() => {
    if (settled) return;
    const id = setTimeout(() => setSettled(true), 500);
    return () => clearTimeout(id);
  }, [settled]);

  const n = barColors.length;
  const step = Math.max(1, Math.ceil(n / STRIP_MAX));
  const slots = Math.max(1, Math.ceil(n / step));
  const picks: number[] = [];
  for (let i = 0; i < n; i += step) picks.push(i);
  return (
    <View style={{ height }} {...hidden}>
      {picks.map((i) => {
        const slot = settled && at ? at[i] : i;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: `${100 / slots}%`,
              paddingRight: slots <= 90 ? 1.5 : 0,
              opacity: dim?.[i] ? 0.25 : 1,
              transform: [{ translateX: `${(slot / step) * 100}%` }],
              transitionProperty: ['transform', 'opacity'],
              transitionDuration: '900ms',
              transitionDelay: `${Math.round((slot / Math.max(1, n)) * 350)}ms`,
              transitionTimingFunction: CSS_EASE_IN_OUT,
            }}
          >
            <Animated.View style={{ flex: 1, backgroundColor: barColors[i], transitionProperty: 'backgroundColor', transitionDuration: '250ms' }} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const RISE = { from: { transform: [{ translateY: '105%' }] }, to: { transform: [{ translateY: '0%' }] } };

/** Heading that rises out of a mask, like type sliding up from under a rule. */
export function Reveal({ children, style, delay = 0, numberOfLines }: { children: string; style?: StyleProp<TextStyle>; delay?: number; numberOfLines?: number }) {
  return (
    <View style={{ overflow: 'hidden' }}>
      <Animated.Text
        accessibilityRole="header"
        numberOfLines={numberOfLines}
        style={[style, { animationName: RISE, animationDuration: '700ms', animationDelay: `${delay}ms`, animationFillMode: 'backwards', animationTimingFunction: CSS_EASE_OUT }]}
      >
        {children}
      </Animated.Text>
    </View>
  );
}

/** Loading indicator: a small record turning. `hole` matches whatever it sits on. */
export function Spinner({ size = 28, color = colors.text, hole = colors.bg }: { size?: number; color?: string; hole?: string }) {
  const focused = useIsFocused();
  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        animationName: SPIN,
        animationDuration: '1.1s',
        animationIterationCount: 'infinite',
        animationTimingFunction: 'linear',
        animationPlayState: focused ? 'running' : 'paused',
      }}
    >
      <View style={{ width: size * 0.42, height: size * 0.42, borderRadius: size, backgroundColor: hole }} />
      <View style={{ position: 'absolute', top: size * 0.12, width: size * 0.12, height: size * 0.12, borderRadius: size, backgroundColor: hole }} />
    </Animated.View>
  );
}

/** Error entrance: a short, decaying head-shake. Web keeps no entrance (custom Keyframes break web layout). */
export const shake = WEB
  ? undefined
  : new Keyframe({
      0: { transform: [{ translateX: 0 }] },
      15: { transform: [{ translateX: -10 }] },
      30: { transform: [{ translateX: 8 }] },
      45: { transform: [{ translateX: -6 }] },
      60: { transform: [{ translateX: 4 }] },
      80: { transform: [{ translateX: -2 }] },
      100: { transform: [{ translateX: 0 }] },
    }).duration(520);

const s = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 560, overflow: 'hidden' },
  record: { backgroundColor: '#121211', borderWidth: 1, borderColor: colors.border, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  groove: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(242,239,232,0.07)' },
  pivot: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: colors.bgRaised, borderWidth: 2, borderColor: colors.textDim },
  stamp: { borderWidth: 3, borderRadius: radius.sm, paddingHorizontal: 14, backgroundColor: bgAlpha(0.85), transform: [{ rotate: '-10deg' }] },
  stampText: { fontFamily: fonts.display, fontSize: 48, lineHeight: 56, letterSpacing: 2, textTransform: 'uppercase' },
});
