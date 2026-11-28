import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
import { ChartEmpty, finite, formatInteger, formatPercent } from './chart-utils';

/** Cor semântica pelos limiares reais de cota: <70 verde, >=70 âmbar, >=90 coral. */
export function quotaColor(percent: number): string {
  if (percent >= 90) return chartColors.danger;
  if (percent >= 70) return chartColors.warning;
  return chartColors.primary;
}

/**
 * Medidor semicircular (180°) para cotas, com barra segmentada
 * incluída × extra. Sem valores reais, mostra estado vazio honesto.
 */
export function IronArcGauge({
  percent,
  used,
  allowance,
  includedAllowance,
  extraAllowance,
  unitLabel = 'usos',
  size = 260,
  accessibilityLabel,
  emptyMessage = 'Cota não informada pelo sistema.',
  testID,
}: {
  percent: number | null | undefined;
  used?: number | null;
  allowance?: number | null;
  includedAllowance?: number | null;
  extraAllowance?: number | null;
  unitLabel?: string;
  size?: number;
  accessibilityLabel: string;
  emptyMessage?: string;
  testID?: string;
}) {
  const pct = finite(percent);
  if (pct === null) return <ChartEmpty message={emptyMessage} height={size / 2} testID={testID} />;
  const clamped = Math.max(0, Math.min(100, pct));
  const color = quotaColor(pct);
  const stroke = 16;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = r + stroke / 2;
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const length = Math.PI * r;
  const usedN = finite(used);
  const allowanceN = finite(allowance);
  const included = finite(includedAllowance);
  const extra = finite(extraAllowance);
  const capacity = (included ?? 0) + (extra ?? 0);

  return (
    <View style={styles.wrap} testID={testID}
      accessibilityLabel={`${accessibilityLabel}: ${formatPercent(pct)} utilizado${usedN !== null && allowanceN !== null ? `, ${formatInteger(usedN)} de ${formatInteger(allowanceN)} ${unitLabel}` : ''}.`}>
      <View style={{ width: size, height: cy + 6 }}>
        <Svg width={size} height={cy + 6}>
          <Path d={arc} fill="none" stroke={tokens.border} strokeWidth={stroke} strokeLinecap="round" />
          {clamped > 0 ? (
            <Path d={arc} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(clamped / 100) * length} ${length}`} />
          ) : null}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text style={[styles.value, tabularNums, { color: tokens.text }]}>{formatPercent(pct)}</Text>
          {usedN !== null && allowanceN !== null ? (
            <Text style={[styles.sub, tabularNums]}>{formatInteger(usedN)} / {formatInteger(allowanceN)} {unitLabel}</Text>
          ) : null}
        </View>
      </View>
      {capacity > 0 ? (
        <View style={styles.segmentWrap}>
          {extra !== null && extra > 0 ? <View style={styles.segmentTrack}>
            {included !== null && included > 0 ? <View style={[styles.segment, { flex: included, backgroundColor: 'rgba(148, 163, 184, 0.45)' }]} /> : null}
            <View style={[styles.segment, { flex: extra, backgroundColor: chartColors.secondary }]} />
          </View> : null}
          <View style={styles.segmentLegend}>
            <Text style={[styles.segmentText, tabularNums]}>Incluída no plano: {included === null ? '—' : formatInteger(included)}</Text>
            <Text style={[styles.segmentText, tabularNums]}>Extra: {extra === null ? '—' : formatInteger(extra)}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  center: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  value: { fontSize: 30, fontWeight: '900' },
  sub: { color: tokens.textMuted, fontSize: 12 },
  segmentWrap: { alignSelf: 'stretch', gap: 6 },
  segmentTrack: { flexDirection: 'row', height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: chartColors.track, gap: 2 },
  segment: { height: '100%' },
  segmentLegend: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  segmentText: { color: tokens.textMuted, fontSize: 12 },
});
