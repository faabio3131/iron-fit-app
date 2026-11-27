// Tokens canônicos do IRON FIT CORE (aprovados em 27/11/2026). Mantém os
// nomes históricos deste módulo e referencia a fonte única em ./tokens.
import { tokens } from './tokens';

export const iron = {
  background: tokens.bg,
  base: tokens.bgAlt,
  surface: tokens.surface,
  elevated: tokens.surfaceAlt,
  primary: tokens.accent,
  action: tokens.accentPressed,
  accentAlt: '#7DFFB1',
  focus: '#7DFFB1',
  text: tokens.text,
  muted: tokens.textMuted,
  line: tokens.border,
} as const;
