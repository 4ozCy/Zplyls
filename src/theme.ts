export const colors = {
  bg: '#0A0A0B',
  /** Opaque card colour (surface on bg) for things that must hide what's behind them. */
  bgRaised: '#161618',
  surface: 'rgba(255,255,255,0.05)',
  surfaceStrong: 'rgba(255,255,255,0.09)',
  border: 'rgba(255,255,255,0.08)',
  text: '#F4F4F5',
  textDim: '#A1A1AA',
  textFaint: '#71717A',
  accent: '#A7F3D0',
  accentText: '#062A1E',
  /** Accent at low strength: selected rows, kept-copy pills, ambient light. */
  accentSoft: 'rgba(167,243,208,0.10)',
  success: '#A7F3D0',
  danger: '#FCA5A5',
  dangerText: '#3B0A0A',
  dangerSoft: 'rgba(252,165,165,0.10)',
  warn: '#FDE68A',
  warnSoft: 'rgba(253,230,138,0.10)',
  /** Sheet/dialog scrim. */
  scrim: 'rgba(0,0,0,0.6)',
};

/** Type roles. Sizes stay modest so Android font scaling doesn't clip them. */
export const type = {
  display: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -1, lineHeight: 38 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.3, lineHeight: 26 },
  number: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  body: { color: colors.textDim, fontSize: 15, lineHeight: 21 },
  meta: { color: colors.textFaint, fontSize: 13, lineHeight: 18 },
  status: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 14, lg: 20 };

/** Stable colour pair for a name: same playlist/album always gets the same tint. */
export function tint(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return {
    bg: `hsl(${hue}, 38%, 22%)`,
    fg: `hsl(${hue}, 75%, 78%)`,
    soft: `hsla(${hue}, 38%, 22%, 0.4)`,
    /** Gradient pair for artwork placeholders: lit corner to deep shadow (hue-shifted for depth). */
    hi: `hsl(${hue}, 55%, 36%)`,
    deep: `hsl(${(hue + 40) % 360}, 45%, 12%)`,
    glow: `hsla(${hue}, 80%, 65%, 0.45)`,
  };
}
