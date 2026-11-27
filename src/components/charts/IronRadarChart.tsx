import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polygon, Text as SvgText } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
const chartFont = Platform.OS === 'web' ? 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif' : undefined;
import { ChartEmpty, Legend, finite } from './chart-utils';

export type RadarAxis = { key: string; label: string; previous?: number | null; current?: number | null; unit?: string };

/**
 * Radar de medidas: anterior (tracejado #38BDF8) × atual (preenchido #2BF47A).
 * Só desenha o polígono quando há ao menos 3 eixos com valor atual real;
 * caso contrário mostra um resumo limpo das medidas presentes.
 */
export function IronRadarChart({
  axes,
  size = 240,
  previousLabel = 'Anterior',
  currentLabel = 'Atual',
  accessibilityLabel,
  emptyMessage = 'Nenhuma medida corporal registrada.',
  testID,
}: {
  axes: RadarAxis[];
  size?: number;
  previousLabel?: string;
  currentLabel?: string;
  accessibilityLabel: string;
  emptyMessage?: string;
  testID?: string;
}) {
  const withCurrent = axes.filter((a) => finite(a.current) !== null);
  if (!withCurrent.length) return <ChartEmpty message={emptyMessage} height={120} testID={testID} />;

  if (withCurrent.length < 3) {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} style={styles.summary}>
        {withCurrent.map((a) => {
          const prev = finite(a.previous);
          const cur = finite(a.current)!;
          return (
            <View key={a.key} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{a.label}</Text>
              <Text style={[styles.summaryValue, tabularNums]}>
                {cur.toLocaleString('pt-BR')}{a.unit ? ` ${a.unit}` : ''}{prev !== null ? `  (antes ${prev.toLocaleString('pt-BR')})` : ''}
              </Text>
            </View>
          );
        })}
      </View>
    );
  }

  const shown = axes.filter((a) => finite(a.current) !== null || finite(a.previous) !== null);
  const max = Math.max(...shown.flatMap((a) => [finite(a.current), finite(a.previous)]).filter((v): v is number => v !== null), 1);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 34;
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / shown.length;
  const point = (i: number, ratio: number) => `${cx + Math.cos(angle(i)) * radius * ratio},${cy + Math.sin(angle(i)) * radius * ratio}`;
  const polygon = (pick: (a: RadarAxis) => number | null) =>
    shown.map((a, i) => point(i, Math.max(0, (pick(a) ?? 0) / max))).join(' ');
  const hasPrevious = shown.some((a) => finite(a.previous) !== null);

  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel} style={styles.wrap}>
      <Svg width={size} height={size}>
        {[1, 0.66, 0.33].map((ring) => (
          <Polygon key={ring} points={shown.map((_, i) => point(i, ring)).join(' ')} fill="none" stroke={tokens.border} />
        ))}
        {shown.map((_, i) => (
          <Line key={i} x1={cx} y1={cy} x2={cx + Math.cos(angle(i)) * radius} y2={cy + Math.sin(angle(i)) * radius} stroke={chartColors.gridLine} />
        ))}
        {hasPrevious ? (
          <Polygon points={polygon((a) => finite(a.previous))} fill={chartColors.secondaryGradientTop} stroke={chartColors.secondary} strokeWidth={1.8} strokeDasharray="4 3" />
        ) : null}
        <Polygon points={polygon((a) => finite(a.current))} fill="rgba(43, 244, 122, 0.18)" stroke={chartColors.primary} strokeWidth={2.2} />
        {shown.map((a, i) => (
          <SvgText fontFamily={chartFont} key={a.key} x={cx + Math.cos(angle(i)) * (radius + 18)} y={cy + Math.sin(angle(i)) * (radius + 18) + 4} fill={tokens.textMuted} fontSize={10} textAnchor="middle">{a.label}</SvgText>
        ))}
      </Svg>
      <Legend items={[
        ...(hasPrevious ? [{ label: previousLabel, color: chartColors.secondary }] : []),
        { label: currentLabel, color: chartColors.primary },
      ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  summary: { gap: 6 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: tokens.border },
  summaryLabel: { color: tokens.textMuted, fontSize: 13 },
  summaryValue: { color: tokens.text, fontSize: 13, fontWeight: '700' },
});
