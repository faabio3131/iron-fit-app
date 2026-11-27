import React, { useMemo, useState } from 'react';
import { Platform, GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
const chartFont = Platform.OS === 'web' ? 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif' : undefined;
import { ChartEmpty, Legend, SeriesPoint, finite, movingAverage, niceMax, smoothPath, useMeasuredWidth } from './chart-utils';

/**
 * Área suave com gradiente, grade tracejada, média móvel opcional (#38BDF8)
 * e tooltip ao tocar/passar o mouse. Pontos sem valor real são omitidos —
 * nunca viram zero. Puramente apresentacional.
 */
export function IronAreaChart({
  points,
  formatValue,
  formatAxis,
  height = 210,
  movingAverageWindow,
  movingAverageLabel = 'Média móvel',
  seriesLabel = 'Valor',
  accessibilityLabel,
  emptyMessage = 'Sem dados registrados no período.',
  testID,
}: {
  points: SeriesPoint[];
  formatValue: (value: number) => string;
  formatAxis?: (value: number) => string;
  height?: number;
  movingAverageWindow?: number;
  movingAverageLabel?: string;
  seriesLabel?: string;
  accessibilityLabel: string;
  emptyMessage?: string;
  testID?: string;
}) {
  const { width, onLayout } = useMeasuredWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const values = useMemo(() => points.map((p) => finite(p.value)), [points]);
  const hasData = values.some((v) => v !== null);
  const average = useMemo(
    () => (movingAverageWindow && movingAverageWindow > 1 ? movingAverage(values, movingAverageWindow) : null),
    [values, movingAverageWindow],
  );

  const padLeft = 56;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);
  const maxValue = niceMax(Math.max(0, ...values.filter((v): v is number => v !== null), ...(average ?? []).filter((v): v is number => v !== null)));
  const step = points.length > 1 ? plotW / (points.length - 1) : 0;
  const x = (index: number) => padLeft + (points.length > 1 ? index * step : plotW / 2);
  const y = (value: number) => padTop + plotH - (value / maxValue) * plotH;
  const axis = formatAxis ?? formatValue;

  const segments = useMemo(() => {
    // Break the line where data is missing instead of interpolating zeros.
    const runs: { x: number; y: number; index: number }[][] = [];
    let run: { x: number; y: number; index: number }[] = [];
    values.forEach((value, index) => {
      if (value === null) { if (run.length) runs.push(run); run = []; return; }
      run.push({ x: x(index), y: y(value), index });
    });
    if (run.length) runs.push(run);
    return runs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, width, height, maxValue]);

  if (!hasData) return <ChartEmpty message={emptyMessage} height={height} testID={testID} />;

  const total = values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const pick = (locationX: number) => {
    if (!points.length) return;
    const index = step > 0 ? Math.round((locationX - padLeft) / step) : 0;
    setSelected(Math.min(points.length - 1, Math.max(0, index)));
  };
  const selectedValue = selected !== null ? values[selected] : null;
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const gradientId = `area-${testID ?? 'chart'}`;

  return (
    <View onLayout={onLayout} testID={testID} accessibilityLabel={`${accessibilityLabel}. Total do período: ${formatValue(total)}.`}>
      <View
        style={{ height }}
        // Web: acompanhar o mouse para exibir o valor do dia sob o cursor.
        {...({ onPointerMove: (event: { nativeEvent: { offsetX?: number } }) => {
          if (typeof event.nativeEvent.offsetX === 'number') pick(event.nativeEvent.offsetX);
        }, onPointerLeave: () => setSelected(null) } as object)}
      >
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={chartColors.primary} stopOpacity={0.32} />
              <Stop offset="1" stopColor={chartColors.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
            const gy = padTop + plotH - fraction * plotH;
            return (
              <React.Fragment key={fraction}>
                <Line x1={padLeft} y1={gy} x2={padLeft + plotW} y2={gy} stroke={chartColors.gridLine} strokeDasharray="4 4" />
                <SvgText fontFamily={chartFont} x={padLeft - 8} y={gy + 4} fill={tokens.textDim} fontSize={10} textAnchor="end">{axis(maxValue * fraction)}</SvgText>
              </React.Fragment>
            );
          })}
          {segments.map((run, i) => {
            const line = smoothPath(run);
            const area = run.length > 1 ? `${line} L${run[run.length - 1].x} ${padTop + plotH} L${run[0].x} ${padTop + plotH} Z` : '';
            return (
              <React.Fragment key={i}>
                {area ? <Path d={area} fill={`url(#${gradientId})`} /> : null}
                <Path d={line} fill="none" stroke={chartColors.primary} strokeWidth={2.6} strokeLinecap="round" />
                {run.length === 1 ? <Circle cx={run[0].x} cy={run[0].y} r={3.5} fill={chartColors.primary} /> : null}
              </React.Fragment>
            );
          })}
          {average ? (
            <Path
              d={smoothPath(average.map((v, i) => (v === null ? null : { x: x(i), y: y(v) })).filter((p): p is { x: number; y: number } => p !== null))}
              fill="none" stroke={chartColors.secondary} strokeWidth={1.8} strokeDasharray="5 5"
            />
          ) : null}
          {points.map((point, index) => (index % labelEvery === 0 || index === points.length - 1 ? (
            <SvgText fontFamily={chartFont} key={`${point.label}-${index}`} x={x(index)} y={height - 6} fill={tokens.textDim} fontSize={10} textAnchor="middle">{point.label}</SvgText>
          ) : null))}
          {selected !== null && selectedValue !== null ? (
            <>
              <Line x1={x(selected)} y1={padTop} x2={x(selected)} y2={padTop + plotH} stroke={tokens.borderStrong} />
              <Circle cx={x(selected)} cy={y(selectedValue)} r={5} fill={chartColors.primary} stroke={tokens.bg} strokeWidth={2} />
            </>
          ) : null}
        </Svg>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tocar no gráfico para ver o valor do dia"
          style={[StyleSheet.absoluteFill, styles.hit]}
          onPress={(event: GestureResponderEvent) => pick(event.nativeEvent.locationX)}
        />
      </View>
      {selected !== null ? (
        <View style={styles.tooltip} testID={testID ? `${testID}-tooltip` : undefined}>
          <Text style={styles.tooltipLabel}>{points[selected]?.label}</Text>
          <Text style={[styles.tooltipValue, tabularNums]}>{selectedValue === null ? 'Sem registro' : formatValue(selectedValue)}</Text>
        </View>
      ) : null}
      <Legend items={[
        { label: seriesLabel, color: chartColors.primary, value: formatValue(total) },
        ...(average ? [{ label: movingAverageLabel, color: chartColors.secondary }] : []),
      ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: 44 },
  tooltip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: tokens.surfaceAlt, borderWidth: 1, borderColor: tokens.border },
  tooltipLabel: { color: tokens.textMuted, fontSize: 12 },
  tooltipValue: { color: tokens.text, fontSize: 13, fontWeight: '800' },
});
