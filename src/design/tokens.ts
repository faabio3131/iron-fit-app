/**
 * IRON FIT CORE — design tokens aprovados pelo Diretor em 27/11/2026
 * (iron-fit-core.design-tokens/v2-approved). Fonte única de cor, raio e
 * layout para Web e Mobile. `theme/colors.ts` e `design/iron-theme.ts`
 * reexportam estes valores para preservar os imports existentes.
 *
 * Proibido reintroduzir o roxo legado (lista bloqueada em test/charts-kit.test.tsx).
 */
export const tokens = {
  bg: '#06080D',
  bgAlt: '#090C12',
  surface: '#0C1018',
  surfaceAlt: '#121826',
  surfaceRaised: '#161D2E',
  surfaceHover: '#1A2233',
  border: 'rgba(148, 163, 184, 0.14)',
  borderStrong: 'rgba(148, 163, 184, 0.24)',
  accent: '#2BF47A',
  accentHover: '#46F98E',
  accentPressed: '#1FD468',
  accentSoft: 'rgba(43, 244, 122, 0.12)',
  accentSofter: 'rgba(43, 244, 122, 0.06)',
  accentBorder: 'rgba(43, 244, 122, 0.45)',
  accentGlow: 'rgba(43, 244, 122, 0.28)',
  onAccent: '#04140B',
  onAccentMuted: 'rgba(4, 20, 11, 0.72)',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  textDim: '#64748B',
} as const;

export const chartColors = {
  primary: '#2BF47A',
  primaryGradientTop: 'rgba(43, 244, 122, 0.32)',
  primaryGradientBottom: 'rgba(43, 244, 122, 0.0)',
  secondary: '#38BDF8',
  secondaryGradientTop: 'rgba(56, 189, 248, 0.24)',
  secondaryGradientBottom: 'rgba(56, 189, 248, 0.0)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.18)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.18)',
  neutral: '#475569',
  gridLine: 'rgba(148, 163, 184, 0.10)',
  track: 'rgba(148, 163, 184, 0.08)',
} as const;

export const semantic = {
  success: '#2BF47A',
  successBg: 'rgba(43, 244, 122, 0.12)',
  info: '#38BDF8',
  infoBg: 'rgba(56, 189, 248, 0.12)',
  warning: '#FBBF24',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  danger: '#F87171',
  dangerBg: 'rgba(248, 113, 113, 0.14)',
} as const;

export const layout = {
  maxContentWidth: 1440,
  sidebarWidth: 252,
  topbarHeight: 68,
  breakpoints: { desktop: 1100, compact: 980, narrow: 560 },
  radii: { card: 16, panel: 18, input: 10, button: 10, pill: 999 },
} as const;

export const glowCard = {
  restBorder: 'rgba(148, 163, 184, 0.14)',
  hoverBorder: 'rgba(43, 244, 122, 0.55)',
  hoverShadowColor: '#2BF47A',
  hoverShadowOpacity: 0.28,
  hoverShadowRadius: 14,
} as const;

/** Números (KPIs, BRL, contadores, eixos) sempre em algarismos tabulares. */
export const tabularNums = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] };
