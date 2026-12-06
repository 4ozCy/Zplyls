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
  danger: '#FCA5A5',
  warn: '#FDE68A',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 14, lg: 20 };

/** Stable colour pair for a name: same playlist/album always gets the same tint. */
export function tint(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return { bg: `hsl(${hue}, 38%, 22%)`, fg: `hsl(${hue}, 75%, 78%)`, soft: `hsla(${hue}, 38%, 22%, 0.4)` };
}
