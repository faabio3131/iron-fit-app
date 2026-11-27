import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { chartColors } from '../../design/tokens';
import { finite, smoothPath } from './chart-utils';

/**
 * Micro-curva sem eixos para cards de KPI. Só desenha quando há pelo menos
 * dois valores reais; caso contrário não renderiza nada (sem tendência inventada).
 */
export function IronSparkline({
  values,
  width = 84,
  height = 30,
  color = chartColors.primary,
  accessibilityLabel,
  testID,
}: {
  values: (number | null | undefined)[];
  width?: number;
  height?: number;
  color?: string;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const real = values.map(finite);
  const known = real.filter((v): v is number => v !== null);
  if (known.length < 2) return null;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const range = max - min || 1;
  const step = real.length > 1 ? (width - 4) / (real.length - 1) : 0;
  const points = real
    .map((v, i) => (v === null ? null : { x: 2 + i * step, y: 2 + (height - 4) - ((v - min) / range) * (height - 4) }))
    .filter((p): p is { x: number; y: number } => p !== null);
  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel}>
      <Svg width={width} height={height}>
        <Path d={smoothPath(points)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}
