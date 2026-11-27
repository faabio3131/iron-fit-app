import React, { useState } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { glowCard, layout, tokens } from '../design/tokens';
import { glow, glowRest } from '../theme/colors';

/**
 * Card carbono do IRON FIT CORE (tokens aprovados em 27/11/2026).
 * Repouso: superfície #0C1018, borda neutra, sem brilho. Hover (web), foco
 * ou toque: borda verde e brilho sutil. `highlighted` mantém o destaque fixo
 * apenas em cards executivos (hero, cota crítica, card selecionado), para que
 * a tela inteira não brilhe ao mesmo tempo.
 *
 * Puramente visual. Sem onPress é um <View> (nunca anunciado como botão).
 */
export function GlowCard({
  children,
  style,
  onPress,
  disabled,
  testID,
  accessibilityRole,
  highlighted,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityRole?: 'button' | 'link';
  highlighted?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);

  // Decorative containers must not be announced as buttons or capture
  // keyboard focus. Only cards with an action use Pressable semantics.
  if (!onPress) {
    const lit = hovered || !!highlighted;
    return (
      <View testID={testID}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        style={[styles.card, style, lit ? styles.cardActive : null, lit ? glow : glowRest]}>
        {children}
      </View>
    );
  }

  const active = hovered || pressed || focused || !!highlighted;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      {...(accessibilityRole === 'link' ? { accessibilityRole: 'link' as const } : {})}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.card,
        style,
        active ? styles.cardActive : null,
        active ? glow : glowRest,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.surface,
    borderRadius: layout.radii.card,
    borderWidth: 1,
    borderColor: glowCard.restBorder,
  },
  cardActive: {
    borderColor: glowCard.hoverBorder,
  },
});
