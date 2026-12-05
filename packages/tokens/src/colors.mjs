/**
 * @see/tokens — Official S.E.E. (See Everything Energy) Brand Design Tokens
 * Exact approved proportions: Deep Onyx 45%, Sand Ivory 25%, Graphite Stone 12%,
 * Energy Lime 10% (sparing signature), Sage 5%, Copper Earth 3%, Mineral Grey.
 */
export const SEE_COLORS = Object.freeze({
  // Primary Brand Palette
  deepOnyx: '#17231F',
  elevatedOnyx: '#202C28',
  graphiteStone: '#303936',
  energyLime: '#C6D568',
  sandIvory: '#EAE8DC',
  warmStoneWhite: '#F8F7F2',

  // Supporting Colors
  sage: '#83998A',
  sageDeep: '#4F6958',
  copperEarth: '#B77F66',
  copperTextLight: '#8E5339',
  copperTextDark: '#D8A086',
  mineralGrey: '#A5AAA0',

  // Typography Neutrals
  inkLight: '#17231F',
  inkMutedLight: '#5C6862',
  inkDark: '#F5F4EE',
  inkMutedDark: '#9EA69D'
});

export const SEE_THEMES = Object.freeze({
  dark: {
    background: SEE_COLORS.deepOnyx,
    card: SEE_COLORS.elevatedOnyx,
    secondary: SEE_COLORS.graphiteStone,
    border: 'rgba(234, 232, 220, 0.09)',
    foreground: SEE_COLORS.inkDark,
    mutedForeground: SEE_COLORS.inkMutedDark,
    primary: SEE_COLORS.energyLime,
    primaryForeground: SEE_COLORS.deepOnyx,
    accent: SEE_COLORS.energyLime,
    sage: SEE_COLORS.sage,
    warn: SEE_COLORS.copperEarth,
    warnText: SEE_COLORS.copperTextDark
  },
  light: {
    background: SEE_COLORS.sandIvory,
    card: SEE_COLORS.warmStoneWhite,
    secondary: '#E1DFD2',
    border: 'rgba(23, 35, 31, 0.08)',
    foreground: SEE_COLORS.inkLight,
    mutedForeground: SEE_COLORS.inkMutedLight,
    primary: SEE_COLORS.deepOnyx,
    primaryForeground: SEE_COLORS.warmStoneWhite,
    accent: SEE_COLORS.sageDeep,
    accentBright: SEE_COLORS.energyLime,
    sage: SEE_COLORS.sage,
    warn: SEE_COLORS.copperEarth,
    warnText: SEE_COLORS.copperTextLight
  }
});
