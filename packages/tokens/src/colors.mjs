/**
 * @see/tokens — Official S.E.E. (See Everything Energy) Brand Design Tokens
 * Shared across Web (apps/web) and Mobile/Tablet (apps/mobile).
 */
export const SEE_COLORS = Object.freeze({
  // Core Brand Palette
  deepOnyx: '#0B0F0D',
  obsidianSurface: '#151A17',
  graphiteStone: '#2E3230',
  sandIvory: '#F4F1E8',
  warmSurface: '#FFFFFF',
  warmBorder: '#DCD7CA',

  // Single Calm Accent Ramp
  energyLime: '#B6F05A',
  oliveAccentAA: '#3B6614', // WCAG AA on light Sand Ivory / White surfaces

  // Semantic Alert (Outage / High Draw / Over Cap)
  copperEarth: '#C77F52',
  copperTextLight: '#964E22',
  copperTextDark: '#E29B6D',

  // Typography Neutrals
  inkLight: '#0B0F0D',
  inkMutedLight: '#525955',
  inkDark: '#F4F1E8',
  inkMutedDark: '#9DA6A0'
});

export const SEE_THEMES = Object.freeze({
  light: {
    bg: SEE_COLORS.sandIvory,
    surface: SEE_COLORS.warmSurface,
    surfaceMuted: '#ECE8DC',
    border: SEE_COLORS.warmBorder,
    ink: SEE_COLORS.inkLight,
    inkMuted: SEE_COLORS.inkMutedLight,
    accent: SEE_COLORS.oliveAccentAA,
    accentBright: SEE_COLORS.energyLime,
    warn: SEE_COLORS.copperEarth,
    warnText: SEE_COLORS.copperTextLight
  },
  dark: {
    bg: SEE_COLORS.deepOnyx,
    surface: SEE_COLORS.obsidianSurface,
    surfaceMuted: '#1E2420',
    border: SEE_COLORS.graphiteStone,
    ink: SEE_COLORS.inkDark,
    inkMuted: SEE_COLORS.inkMutedDark,
    accent: SEE_COLORS.energyLime,
    accentBright: SEE_COLORS.energyLime,
    warn: SEE_COLORS.copperEarth,
    warnText: SEE_COLORS.copperTextDark
  }
});
