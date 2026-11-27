import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
import { ChartEmpty, finite, formatPercent } from './chart-utils';

export type DonutSlice = { key: string; label: string; value: number | null | undefined; color: string; display?: string };

/**
 * Anel slim com valor central e legenda com contagem e percentual reais.
 * Fatias sem valor real ficam fora do anel e aparecem como "—" na legenda.
 */
export function IronDonutGauge({
  slices,
  centerValue,
  centerLabel,
  size = 120,
  thickness = 11,
  accessibilityLabel,
  emptyMessage = 'Sem dados para compor o gráfico.',
  compact = false,
  testID,
}: {
  slices: DonutSlice[];
  centerValue?: string;
  centerLabel?: string;
  size?: number;
  thickness?: number;
  accessibilityLabel: string;
  emptyMessage?: string;
  compact?: boolean;
  testID?: string;
}) {
  const known = slices.map((s) => ({ ...s, v: finite(s.value) }));
  const total = known.reduce((sum, s) => sum + (s.v !== null && s.v > 0 ? s.v : 0), 0);
  if (!(total > 0)) return <ChartEmpty message={emptyMessage} height={compact ? 64 : size} testID={testID} />;

  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const positive = known.filter((s) => s.v !== null && s.v > 0);
  const arcs = positive.map((slice, index) => {
    const before = positive.slice(0, index).reduce((sum, s) => sum + (s.v as number), 0);
    const length = ((slice.v as number) / total) * c;
    const gap = positive.length > 1 ? Math.min(4, length / 3) : 0;
    return { slice, length, gap, offset: (before / total) * c };
  });
  const label = known.map((s) => `${s.label}: ${s.v === null ? 'não informado' : s.display ?? s.v}`).join('; ');

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]} testID={testID} accessibilityLabel={`${accessibilityLabel}. ${label}.`}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tokens.border} strokeWidth={thickness} />
          {arcs.map(({ slice, length, gap, offset }) => (
            <Circle
              key={slice.key}
              cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={slice.color} strokeWidth={thickness} strokeLinecap="round"
              strokeDasharray={`${Math.max(0.01, length - gap)} ${c}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ))}
        </Svg>
        {centerValue ? (
          <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
            <Text style={[styles.centerValue, tabularNums, size < 90 && styles.centerValueSmall]}>{centerValue}</Text>
            {centerLabel ? <Text style={styles.centerLabel}>{centerLabel}</Text> : null}
          </View>
        ) : null}
      </View>
      {compact ? null : (
        <View style={styles.legend}>
          {known.map((slice) => (
            <View key={slice.key} style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: slice.v === null ? chartColors.neutral : slice.color }]} />
              <Text style={styles.legendLabel}>{slice.label}</Text>
              <Text style={[styles.legendValue, tabularNums]}>
                {slice.v === null ? '—' : `${slice.display ?? slice.v} · ${formatPercent((Math.max(0, slice.v) / total) * 100)}`}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  wrapCompact: { gap: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerValue: { color: tokens.text, fontSize: 20, fontWeight: '900' },
  centerValueSmall: { fontSize: 13 },
  centerLabel: { color: tokens.textMuted, fontSize: 10, marginTop: 1 },
  legend: { flexShrink: 1, minWidth: 140, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 999 },
  legendLabel: { color: tokens.textMuted, fontSize: 13, flexShrink: 1 },
  legendValue: { color: tokens.text, fontSize: 13, fontWeight: '700', marginLeft: 'auto' },
});
