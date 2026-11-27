/**
 * Identidade visual oficial do IRON FIT CORE: carbono/obsidiana com acento
 * verde neon (#2BF47A), a mesma do site institucional. Os valores vêm da
 * fonte única aprovada em ../design/tokens (27/11/2026); os nomes abaixo
 * são mantidos para não quebrar imports existentes.
 *
 * Não reintroduzir o roxo legado como cor de destaque.
 */
import { glowCard, semantic, tokens } from '../design/tokens';

export const colors = {
  // Fundos
  bg: tokens.bg,
  bgAlt: tokens.bgAlt,
  surface: tokens.surface,
  surfaceAlt: tokens.surfaceAlt,
  surfaceRaised: tokens.surfaceRaised,
  surfaceHover: tokens.surfaceHover,

  // Verde neon — acento oficial
  accent: tokens.accent,
  accentHover: tokens.accentHover,
  accentPressed: tokens.accentPressed,
  accentSoft: tokens.accentSoft,
  accentSofter: tokens.accentSofter,
  accentBorder: tokens.accentBorder,
  // Borda do card em repouso é neutra; o verde aparece só em hover/foco.
  accentEdge: glowCard.restBorder,
  accentGlow: tokens.accentGlow,
  // Texto/ícone sobre preenchimento sólido do verde (contraste AA)
  onAccent: tokens.onAccent,
  onAccentMuted: tokens.onAccentMuted,

  // Texto
  text: tokens.text,
  textMuted: tokens.textMuted,
  textDim: tokens.textDim,

  // Bordas neutras
  border: tokens.borderStrong,
  borderSoft: tokens.border,

  // Estados
  danger: semantic.danger,
  dangerBg: semantic.dangerBg,
  warning: semantic.warning,
  warningBg: semantic.warningBg,
  info: semantic.info,
  infoBg: semantic.infoBg,
  success: semantic.success,
  successBg: semantic.successBg,
} as const;

/**
 * Brilho verde sutil para hover/foco/press (web). Em repouso não há brilho.
 */
export const glow = {
  shadowColor: glowCard.hoverShadowColor,
  shadowOpacity: glowCard.hoverShadowOpacity,
  shadowRadius: glowCard.hoverShadowRadius,
  shadowOffset: { width: 0, height: 0 },
  elevation: 8,
} as const;

export const glowRest = {
  shadowColor: glowCard.hoverShadowColor,
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
} as const;
