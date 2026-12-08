// Visual effects layer: animated backdrop, particles, light beams, tilt, bursts, letter reveals, count-ups.
// UI-first by request: these favour spectacle over battery. Loops pause when their screen isn't focused.
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useHeaderHeight, useIsFocused } from 'expo-router/react-navigation';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { colors } from '../theme.ts';

const WEB = process.env.EXPO_OS === 'web';

/** CSS gradient that renders on native (New Architecture) and on web. */
export const gradient = (css: string): ViewStyle => (WEB ? ({ backgroundImage: css } as ViewStyle) : { experimental_backgroundImage: css });

// Reanimated on web pins custom Keyframe entrances to `position: absolute` a few seconds after they run,
// which collapses the layout. The web preview gets built-in entrances instead; native keeps the full effect.
const webSafe = <T,>(native: () => T, web: () => FadeInDown | ZoomIn | undefined) => (WEB ? web() : native());

/** Stable pseudo-random in [0, 1) per index, so layouts don't reshuffle on re-render. */
const rnd = (i: number, salt = 0) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export const MOODS = {
  calm: ['167,243,208', '129,140,248', '34,211,238', '244,114,182'],
  danger: ['252,165,165', '251,146,60', '244,63,94', '168,85,247'],
  warn: ['253,230,138', '251,146,60', '167,243,208', '129,140,248'],
} as const;
export type Mood = keyof typeof MOODS;

const BLOBS = [
  { left: '-35%', top: '-18%', width: '130%', dur: 16, dx: 60, dy: 40, s: 1.25 },
  { left: '25%', top: '-10%', width: '110%', dur: 21, dx: -70, dy: 60, s: 1.35 },
  { left: '-20%', top: '30%', width: '100%', dur: 18, dx: 80, dy: -50, s: 1.2 },
  { left: '40%', top: '45%', width: '90%', dur: 24, dx: -50, dy: -70, s: 1.4 },
] as const;

/** Full-bleed living backdrop: drifting colour clouds, rising sparks and a readability veil. */
export function Aurora({ mood = 'calm', particles = 28 }: { mood?: Mood; particles?: number }) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const p = MOODS[mood];
  const play = focused && !reduced ? 'running' : 'paused';
  return (
    // Clipped: the clouds drift past the edges, and unclipped they'd make the page scroll sideways on web.
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {BLOBS.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: b.left,
            top: b.top,
            width: b.width,
            aspectRatio: 1,
            ...gradient(`radial-gradient(circle at center, rgba(${p[i]},0.62) 0%, rgba(${p[i]},0.22) 32%, rgba(${p[i]},0) 68%)`),
            mixBlendMode: 'screen',
            animationName: {
              '0%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }, { rotate: '0deg' }] },
              '50%': { transform: [{ translateX: b.dx }, { translateY: b.dy * 0.4 }, { scale: b.s }, { rotate: '25deg' }] },
              '100%': { transform: [{ translateX: -b.dx * 0.5 }, { translateY: b.dy }, { scale: 1.05 }, { rotate: '-15deg' }] },
            },
            animationDuration: `${b.dur}s`,
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
            animationTimingFunction: 'ease-in-out',
            animationPlayState: play,
          }}
        />
      ))}
      {!reduced &&
        Array.from({ length: particles }, (_, i) => {
          const size = 2 + rnd(i, 1) * 3.5;
          const rgb = i % 3 === 0 ? '255,255,255' : p[i % p.length];
          return (
            <Animated.View
              key={`p${i}`}
              style={{
                position: 'absolute',
                left: `${rnd(i, 2) * 100}%`,
                top: `${25 + rnd(i, 3) * 75}%`,
                width: size,
                height: size,
                borderRadius: size,
                backgroundColor: `rgba(${rgb},0.95)`,
                boxShadow: `0 0 ${size * 4}px ${size}px rgba(${rgb},0.55)`,
                opacity: 0,
                animationName: {
                  '0%': { opacity: 0, transform: [{ translateY: 0 }, { translateX: 0 }, { scale: 0.5 }] },
                  '25%': { opacity: 1 },
                  '100%': { opacity: 0, transform: [{ translateY: -(90 + rnd(i, 4) * 160) }, { translateX: (rnd(i, 5) - 0.5) * 60 }, { scale: 1.2 }] },
                },
                animationDuration: `${5 + rnd(i, 6) * 7}s`,
                animationDelay: `${rnd(i, 7) * 6}s`,
                animationIterationCount: 'infinite',
                animationTimingFunction: 'ease-out',
                animationPlayState: play,
              }}
            />
          );
        })}
      {/* Veil: keeps text readable as the clouds pass, and fades the scene into the base colour. */}
      <View style={[StyleSheet.absoluteFill, gradient('linear-gradient(to bottom, rgba(10,10,11,0.05) 0%, rgba(10,10,11,0.45) 40%, rgba(10,10,11,0.9) 85%)')]} />
      <View style={[StyleSheet.absoluteFill, gradient('radial-gradient(ellipse at center, rgba(10,10,11,0) 55%, rgba(10,10,11,0.75) 100%)')]} />
    </View>
  );
}

/** Screen shell for routes with a (transparent) stack header: backdrop behind everything, content below the header. */
export function Screen({ children, mood }: { children: ReactNode; mood?: Mood }) {
  const headerHeight = useHeaderHeight();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      <Aurora mood={mood} />
      <View style={{ flex: 1, paddingTop: headerHeight }}>{children}</View>
    </View>
  );
}

/** A beam of light orbiting the card's edge. */
export function BeamBorder({ children, color = colors.accent, radius = 22, style }: { children: ReactNode; color?: string; radius?: number; style?: StyleProp<ViewStyle> }) {
  const focused = useIsFocused();
  return (
    <View style={[{ borderRadius: radius, padding: 1.5, overflow: 'hidden', borderCurve: 'continuous', backgroundColor: 'rgba(255,255,255,0.08)' }, style]}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: '-50%',
          top: '50%',
          width: '200%',
          aspectRatio: 1,
          ...gradient(`linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 38%, ${color} 50%, rgba(0,0,0,0) 62%, rgba(0,0,0,0) 100%)`),
          animationName: { from: { transform: [{ translateY: '-50%' }, { rotate: '0deg' }] }, to: { transform: [{ translateY: '-50%' }, { rotate: '360deg' }] } },
          animationDuration: '4.5s',
          animationIterationCount: 'infinite',
          animationTimingFunction: 'linear',
          animationPlayState: focused ? 'running' : 'paused',
        }}
      />
      <View style={{ borderRadius: radius - 1.5, borderCurve: 'continuous', backgroundColor: 'rgba(16,16,19,0.94)', overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

const TILT_SPRING = { duration: 450, dampingRatio: 0.7 };

/** Card that tilts toward the finger in 3D with a travelling glare, and floats gently when idle. Doesn't block scrolling. */
export function TiltCard({ children, max = 9 }: { children: ReactNode; max?: number }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const box = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const rx = useSharedValue(0);
  const ry = useSharedValue(0);
  const gx = useSharedValue(0);
  const gy = useSharedValue(0);
  const glare = useSharedValue(0);
  const scale = useSharedValue(1);
  const focused = useIsFocused();

  const aim = (pageX: number, pageY: number) => {
    const { x, y, w, h } = box.current;
    const nx = Math.min(1, Math.max(0, (pageX - x) / w));
    const ny = Math.min(1, Math.max(0, (pageY - y) / h));
    ry.set(withSpring((nx - 0.5) * 2 * max, TILT_SPRING));
    rx.set(withSpring(-(ny - 0.5) * 2 * max, TILT_SPRING));
    gx.set(nx * w - 160);
    gy.set(ny * h - 160);
  };
  const release = () => {
    rx.set(withSpring(0, TILT_SPRING));
    ry.set(withSpring(0, TILT_SPRING));
    scale.set(withSpring(1, TILT_SPRING));
    glare.set(withTiming(0, { duration: 300 }));
  };

  const tilt = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateX: `${rx.get()}deg` }, { rotateY: `${ry.get()}deg` }, { scale: scale.get() }],
  }));
  const glareStyle = useAnimatedStyle(() => ({ opacity: glare.get(), transform: [{ translateX: gx.get() }, { translateY: gy.get() }] }));

  return (
    <Animated.View
      style={{
        animationName: { '0%': { transform: [{ translateY: 0 }] }, '50%': { transform: [{ translateY: -5 }] }, '100%': { transform: [{ translateY: 0 }] } },
        animationDuration: '5s',
        animationIterationCount: 'infinite',
        animationTimingFunction: 'ease-in-out',
        animationPlayState: focused ? 'running' : 'paused',
      }}
    >
      <Animated.View
        ref={ref}
        style={tilt}
        onTouchStart={(e) => {
          const { pageX, pageY } = e.nativeEvent;
          scale.set(withSpring(0.985, TILT_SPRING));
          glare.set(withTiming(1, { duration: 160 }));
          ref.current?.measure?.((_x, _y, w, h, px, py) => {
            box.current = { x: px, y: py, w: w || 1, h: h || 1 };
            aim(pageX, pageY);
          });
        }}
        onTouchMove={(e) => aim(e.nativeEvent.pageX, e.nativeEvent.pageY)}
        onTouchEnd={release}
        onTouchCancel={release}
      >
        {children}
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 0, top: 0, width: 320, height: 320, ...gradient('radial-gradient(circle at center, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)') }, glareStyle]}
        />
      </Animated.View>
    </Animated.View>
  );
}

const SPARK_COUNT = 30;
const SPARKS = Array.from({ length: SPARK_COUNT }, (_, i) => {
  const a = (i / SPARK_COUNT) * Math.PI * 2 + rnd(i, 9) * 0.35;
  const d = 70 + rnd(i, 8) * 110;
  return new Keyframe({
    0: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1.2 }] },
    100: { opacity: 0, transform: [{ translateX: Math.cos(a) * d }, { translateY: Math.sin(a) * d }, { scale: 0.2 }], easing: Easing.out(Easing.cubic) },
  }).duration(650 + rnd(i, 7) * 550);
});
const ring = (delay: number) =>
  new Keyframe({
    0: { opacity: 0.9, transform: [{ scale: 0.2 }] },
    100: { opacity: 0, transform: [{ scale: 3.4 }], easing: Easing.out(Easing.quad) },
  })
    .duration(950)
    .delay(delay);
const RINGS = [ring(0), ring(140), ring(300)];
const MINI = SPARKS.filter((_, i) => i % 3 === 0).map((_, i) => {
  const a = (i / 10) * Math.PI * 2;
  return new Keyframe({
    0: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    100: { opacity: 0, transform: [{ translateX: Math.cos(a) * 26 }, { translateY: Math.sin(a) * 26 }, { scale: 0.3 }], easing: Easing.out(Easing.cubic) },
  }).duration(420);
});

/** One-shot explosion: sparks, shockwave rings and a core flash. Mount it at the moment something succeeds. */
export function Burst({ rgb = '167,243,208', size = 'large' }: { rgb?: string; size?: 'large' | 'mini' }) {
  const sparks = size === 'large' ? SPARKS : MINI;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }}>
      {size === 'large' &&
        RINGS.map((k, i) => (
          <Animated.View
            key={`r${i}`}
            entering={k}
            style={{ position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: `rgba(${rgb},0.9)`, opacity: 0 }}
          />
        ))}
      {sparks.map((k, i) => {
        const s = size === 'large' ? 4 + rnd(i, 3) * 4 : 3;
        const c = i % 4 === 0 ? '255,255,255' : rgb;
        return (
          <Animated.View
            key={i}
            entering={k}
            style={{ position: 'absolute', left: -s / 2, top: -s / 2, width: s, height: s, borderRadius: s, backgroundColor: `rgb(${c})`, boxShadow: `0 0 ${s * 3}px ${s}px rgba(${c},0.7)`, opacity: 0 }}
          />
        );
      })}
    </View>
  );
}

/** Busy indicator: two counter-rotating arcs around a pulsing core. */
export function Orbit({ size = 44, rgb = '167,243,208' }: { size?: number; rgb?: string }) {
  const spin = (reverse: boolean) => ({
    animationName: { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: reverse ? '-360deg' : '360deg' }] } },
    animationIterationCount: 'infinite' as const,
    animationTimingFunction: 'linear' as const,
  });
  const inner = size - 14;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="progressbar" accessibilityLabel="Working">
      <Animated.View
        style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: 'transparent', borderTopColor: `rgb(${rgb})`, borderRightColor: `rgba(${rgb},0.4)`, ...spin(false), animationDuration: '0.9s' }}
      />
      <Animated.View
        style={{ position: 'absolute', width: inner, height: inner, borderRadius: inner / 2, borderWidth: 2, borderColor: 'transparent', borderBottomColor: `rgba(${rgb},0.8)`, ...spin(true), animationDuration: '1.5s' }}
      />
      <Animated.View
        style={{
          width: 9,
          height: 9,
          borderRadius: 5,
          backgroundColor: `rgb(${rgb})`,
          boxShadow: `0 0 14px 4px rgba(${rgb},0.7)`,
          animationName: { from: { transform: [{ scale: 0.7 }], opacity: 0.6 }, to: { transform: [{ scale: 1.3 }], opacity: 1 } },
          animationDuration: '0.8s',
          animationIterationCount: 'infinite',
          animationDirection: 'alternate',
        }}
      />
    </View>
  );
}

const charIn = (i: number) =>
  webSafe(
    () =>
      new Keyframe({
        0: { opacity: 0, transform: [{ translateY: 26 }, { rotate: '10deg' }, { scale: 0.7 }] },
        100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }, { scale: 1 }], easing: Easing.out(Easing.back(2.2)) },
      })
        .duration(560)
        .delay(80 + i * 28),
    () => FadeInDown.duration(400).delay(80 + i * 28),
  );

/** Title that assembles letter by letter, with a glow. Read as one string by screen readers. */
export function SplitText({ text, style, glow = 'rgba(167,243,208,0.55)' }: { text: string; style?: StyleProp<TextStyle>; glow?: string }) {
  const words = text.split(' ');
  const starts = words.map((_, wi) => words.slice(0, wi).join('').length + wi);
  const glowStyle = { textShadowColor: glow, textShadowRadius: 22, textShadowOffset: { width: 0, height: 0 } };
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {words.map((w, wi) => (
        <View key={`${wi}${w}`} style={{ flexDirection: 'row' }}>
          {[...w].map((c, ci) => (
            <Animated.Text key={ci} entering={charIn(starts[wi] + ci)} style={[style, glowStyle]}>
              {c}
            </Animated.Text>
          ))}
          {wi < words.length - 1 ? <Text style={style}> </Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Counts from 0 up to a real value when it appears or changes (ease-out, ~0.9s). */
export function CountUp({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / 900);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <Text style={style} accessibilityLabel={value.toLocaleString()}>
      {shown.toLocaleString()}
    </Text>
  );
}

/** Light sweep across a surface (buttons, progress fill). Parent must clip (overflow hidden). */
export function Sheen({ rgb = '255,255,255', duration = 2.8, strength = 0.45 }: { rgb?: string; duration?: number; strength?: number }) {
  const focused = useIsFocused();
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: '-50%',
        bottom: '-50%',
        width: '35%',
        left: 0,
        ...gradient(`linear-gradient(90deg, rgba(${rgb},0) 0%, rgba(${rgb},${strength}) 50%, rgba(${rgb},0) 100%)`),
        animationName: {
          '0%': { transform: [{ translateX: '-150%' }, { rotate: '18deg' }] },
          '60%': { transform: [{ translateX: '330%' }, { rotate: '18deg' }] },
          '100%': { transform: [{ translateX: '330%' }, { rotate: '18deg' }] },
        },
        animationDuration: `${duration}s`,
        animationIterationCount: 'infinite',
        animationTimingFunction: 'ease-in-out',
        animationPlayState: focused ? 'running' : 'paused',
      }}
    />
  );
}

/** Pulsing glow halo behind an element (absolute fill; parent must not clip). */
export function Halo({ rgb = '167,243,208', radius = 14 }: { rgb?: string; radius?: number }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        ...StyleSheet.absoluteFill,
        borderRadius: radius,
        boxShadow: `0 0 28px 6px rgba(${rgb},0.55)`,
        animationName: { from: { opacity: 0.35 }, to: { opacity: 1 } },
        animationDuration: '1.6s',
        animationIterationCount: 'infinite',
        animationDirection: 'alternate',
        animationTimingFunction: 'ease-in-out',
      }}
    />
  );
}

/** Entrance for rows and cards: rises out of depth, unfolds and settles with a slight overshoot. */
export const flyIn = (delay = 0) =>
  webSafe(
    () =>
      new Keyframe({
        0: { opacity: 0, transform: [{ perspective: 800 }, { translateY: 34 }, { scale: 0.92 }, { rotateX: '22deg' }] },
        100: { opacity: 1, transform: [{ perspective: 800 }, { translateY: 0 }, { scale: 1 }, { rotateX: '0deg' }], easing: Easing.out(Easing.back(1.4)) },
      })
        .duration(560)
        .delay(delay),
    () => FadeInDown.duration(450).delay(delay),
  );

/** Error entrance: a short, decaying head-shake. */
export const shake = webSafe(
  () =>
    new Keyframe({
      0: { transform: [{ translateX: 0 }] },
      15: { transform: [{ translateX: -11 }] },
      30: { transform: [{ translateX: 9 }] },
      45: { transform: [{ translateX: -7 }] },
      60: { transform: [{ translateX: 5 }] },
      80: { transform: [{ translateX: -2 }] },
      100: { transform: [{ translateX: 0 }] },
    }).duration(560),
  () => undefined,
);

const medallionIn = webSafe(
  () =>
    new Keyframe({
      0: { opacity: 0, transform: [{ scale: 0.3 }, { rotate: '-40deg' }] },
      60: { opacity: 1, transform: [{ scale: 1.12 }, { rotate: '6deg' }], easing: Easing.out(Easing.cubic) },
      100: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }], easing: Easing.inOut(Easing.quad) },
    }).duration(620),
  () => ZoomIn.duration(500),
);

/** Decorative bouncing bars (the logo's "sound"). Purely visual: not tied to any playback. */
export function Equalizer({ height = 12, barWidth = 2.5, gap = 2, color = colors.accentText, bars = 4 }: { height?: number; barWidth?: number; gap?: number; color?: string; bars?: number }) {
  const focused = useIsFocused();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: bars }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            width: barWidth,
            height,
            borderRadius: barWidth,
            backgroundColor: color,
            transformOrigin: 'bottom',
            animationName: { from: { transform: [{ scaleY: 0.25 }] }, to: { transform: [{ scaleY: 1 }] } },
            animationDuration: `${420 + Math.round(rnd(i, 11) * 380)}ms`,
            animationDelay: `${Math.round(rnd(i, 12) * 300)}ms`,
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
            animationTimingFunction: 'ease-in-out',
            animationPlayState: focused ? 'running' : 'paused',
          }}
        />
      ))}
    </View>
  );
}

export const BRAND_GRADIENT = 'linear-gradient(135deg, #A7F3D0 0%, #67E8F9 100%)';

/** App mark: glowing mint-to-cyan tile with the equalizer inside. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.accent,
        ...gradient(BRAND_GRADIENT),
        boxShadow: `0 0 ${Math.round(size * 0.9)}px rgba(103,232,249,0.45)`,
      }}
    >
      <Equalizer height={size * 0.46} barWidth={Math.max(2, size * 0.085)} gap={Math.max(1.5, size * 0.06)} />
    </View>
  );
}

const TONE_RGB = { busy: '167,243,208', success: '167,243,208', warning: '253,230,138', error: '252,165,165' } as const;

/**
 * Big centrepiece for an operation screen. Busy: three counter-rotating rings around the real progress
 * (omit `value` when the step has no count). Outcomes: a medallion that lands; success also bursts.
 * Decorative only: the status panel beside it carries the words.
 */
export function StageOrb({ tone, value }: { tone: keyof typeof TONE_RGB; value?: number }) {
  const rgb = TONE_RGB[tone];
  const size = 150;
  const ring = (d: number, w: number, dur: `${number}s`, reverse: boolean, colorsBy: ViewStyle) => (
    <Animated.View
      style={{
        position: 'absolute',
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: w,
        borderColor: 'transparent',
        ...colorsBy,
        animationName: { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: reverse ? '-360deg' : '360deg' }] } },
        animationDuration: dur,
        animationIterationCount: 'infinite',
        animationTimingFunction: 'linear',
      }}
    />
  );
  return (
    <View style={{ height: size + 24, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: size * 1.5, height: size * 1.5, ...gradient(`radial-gradient(circle at center, rgba(${rgb},0.28) 0%, rgba(${rgb},0) 65%)`) }} />
        {tone === 'busy' ? (
          <>
            {ring(size, 3, '1.1s', false, { borderTopColor: `rgb(${rgb})`, borderRightColor: `rgba(${rgb},0.45)`, boxShadow: `0 0 18px rgba(${rgb},0.35)` })}
            {ring(size - 26, 2, '1.7s', true, { borderBottomColor: `rgba(${rgb},0.85)`, borderLeftColor: `rgba(${rgb},0.3)` })}
            {ring(size - 52, 1.5, '5s', false, { borderColor: `rgba(${rgb},0.35)`, borderStyle: 'dashed' })}
            {value !== undefined ? (
              <Text style={{ color: colors.text, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], textShadowColor: `rgba(${rgb},0.8)`, textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 } }}>
                {Math.round(Math.max(0, Math.min(1, value)) * 100)}%
              </Text>
            ) : (
              <Orbit size={34} rgb={rgb} />
            )}
          </>
        ) : (
          <Animated.View entering={tone === 'error' ? shake : medallionIn}>
            <Halo rgb={rgb} radius={55} />
            <View
              style={{
                width: 110,
                height: 110,
                borderRadius: 55,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: tone === 'success' ? colors.accent : `rgba(${rgb},0.14)`,
                ...(tone === 'success' ? gradient(BRAND_GRADIENT) : {}),
                borderWidth: tone === 'success' ? 0 : 2,
                borderColor: `rgba(${rgb},0.6)`,
              }}
            >
              <MaterialIcons name={tone === 'success' ? 'check' : tone === 'warning' ? 'priority-high' : 'close'} size={58} color={tone === 'success' ? colors.accentText : `rgb(${rgb})`} />
            </View>
          </Animated.View>
        )}
        {tone === 'success' ? <Burst rgb={rgb} /> : null}
      </View>
    </View>
  );
}
