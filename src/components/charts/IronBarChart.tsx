import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
const chartFont = Platform.OS === 'web' ? 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif' : undefined;
import { ChartEmpty, Legend, finite, niceMax, useMeasuredWidth } from './chart-utils';

export type BarSegment = { key: string; label: string; value: number | null | undefined; color: string };
export type BarDatum = {
  label: string;
  value?: number | null;
  /** Barras empilhadas (ex.: PAID / PENDING / OVERDUE). */
  segments?: BarSegment[];
  color?: string;
};

function barTotal(bar: BarDatum): number | null {
  if (bar.segments?.length) {
    const parts = bar.segments.map((s) => finite(s.value)).filter((v): v is number => v !== null);
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  }
  return finite(bar.value);
}

/**
 * Barras verticais arredondadas com trilha, rótulo numérico e média tracejada,
 * ou barras horizontais de distribuição (`orientation="horizontal"`).
 * Barras sem valor real aparecem como "—", nunca como zero.
 */
export function IronBarChart({
  bars,
  formatValue = (v) => String(v),
  height = 210,
  showAverage = true,
  averageLabel = 'Média',
  orientation = 'vertical',
  accessibilityLabel,
  emptyMessage = 'Sem dados registrados no período.',
  legend,
  testID,
}: {
  bars: BarDatum[];
  formatValue?: (value: number) => string;
  height?: number;
  showAverage?: boolean;
  averageLabel?: string;
  orientation?: 'vertical' | 'horizontal';
  accessibilityLabel: string;
  emptyMessage?: string;
  legend?: { label: string; color: string; value?: string }[];
  testID?: string;
}) {
  const { width, onLayout } = useMeasuredWidth();
  const totals = bars.map(barTotal);
  const known = totals.filter((v): v is number => v !== null);
  if (!bars.length || !known.length) return <ChartEmpty message={emptyMessage} height={orientation === 'horizontal' ? 80 : height} testID={testID} />;
  const maxValue = niceMax(Math.max(...known));
  const average = known.reduce((a, b) => a + b, 0) / known.length;
  // Médias pequenas (ex.: 0,1 presença/dia) não viram "0".
  const averageText = Number.isInteger(average) || average >= 10 ? formatValue(Math.round(average))
    : average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  if (orientation === 'horizontal') {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} style={styles.hList}>
        {bars.map((bar, index) => {
          const value = totals[index];
          const ratio = value === null ? 0 : Math.max(0, Math.min(1, value / maxValue));
          return (
            <View key={`${bar.label}-${index}`} style={styles.hRow}>
              <Text style={styles.hLabel} numberOfLines={1}>{bar.label}</Text>
              <View style={styles.hTrack}>
                {value === null ? null : <View style={[styles.hFill, { width: `${ratio * 100}%`, backgroundColor: bar.color ?? chartColors.primary }]} />}
              </View>
              <Text style={[styles.hValue, tabularNums]}>{value === null ? '—' : formatValue(value)}</Text>
            </View>
          );
        })}
        {legend ? <Legend items={legend} /> : null}
      </View>
    );
  }

  const padTop = 22;
  const padBottom = 24;
  const padX = 8;
  const plotH = Math.max(40, height - padTop - padBottom);
  const slot = (width - padX * 2) / bars.length;
  const barW = Math.max(8, Math.min(40, slot * 0.6));
  const y = (value: number) => padTop + plotH - (value / maxValue) * plotH;

  return (
    <View onLayout={onLayout} testID={testID} accessibilityLabel={`${accessibilityLabel}. Média: ${averageText}.`}>
      <Svg width={width} height={height}>
        {bars.map((bar, index) => {
          const cx = padX + slot * index + slot / 2;
          const left = cx - barW / 2;
          const total = totals[index];
          const stack = (bar.segments ?? []).map((segment) => ({ segment, v: finite(segment.value) }))
            .filter((part): part is { segment: BarSegment; v: number } => part.v !== null && part.v > 0)
            .map((part, i, list) => {
              const below = list.slice(0, i).reduce((sum, p) => sum + p.v, 0);
              const h = (part.v / maxValue) * plotH;
              return { ...part, h, top: padTop + plotH - (below / maxValue) * plotH - h };
            });
          return (
            <React.Fragment key={`${bar.label}-${index}`}>
              <Rect x={left} y={padTop} width={barW} height={plotH} rx={6} fill={chartColors.track} />
              {bar.segments?.length
                ? stack.map((part) => <Rect key={part.segment.key} x={left} y={part.top} width={barW} height={part.h} rx={4} fill={part.segment.color} />)
                : total !== null && total > 0
                  ? <Rect x={left} y={y(total)} width={barW} height={padTop + plotH - y(total)} rx={6} fill={bar.color ?? chartColors.primary} />
                  : null}
              <SvgText fontFamily={chartFont} x={cx} y={total !== null ? Math.max(12, y(total) - 6) : padTop + plotH - 6} fill={total === null ? tokens.textDim : tokens.text} fontSize={10} fontWeight="700" textAnchor="middle">
                {total === null ? '—' : formatValue(total)}
              </SvgText>
              <SvgText fontFamily={chartFont} x={cx} y={height - 6} fill={tokens.textMuted} fontSize={10} textAnchor="middle">{bar.label}</SvgText>
            </React.Fragment>
          );
        })}
        {showAverage && known.length > 1 ? (
          <Line x1={padX} y1={y(average)} x2={width - padX} y2={y(average)} stroke={chartColors.secondary} strokeWidth={1.4} strokeDasharray="5 5" />
        ) : null}
      </Svg>
      <Legend items={[
        ...(legend ?? []),
        ...(showAverage && known.length > 1 ? [{ label: averageLabel, color: chartColors.secondary, value: averageText }] : []),
      ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hList: { gap: 8 },
  hRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hLabel: { width: '30%', minWidth: 96, maxWidth: 210, color: tokens.textMuted, fontSize: 12 },
  hTrack: { flex: 1, height: 10, borderRadius: 999, backgroundColor: chartColors.track, overflow: 'hidden' },
  hFill: { height: '100%', borderRadius: 999 },
  hValue: { minWidth: 44, textAlign: 'right', color: tokens.text, fontSize: 12, fontWeight: '700' },
});
