import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
const chartFont = Platform.OS === 'web' ? 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif' : undefined;
import { ChartEmpty, finite, smoothPath, useMeasuredWidth } from './chart-utils';

export type LineSeries = {
  key: string;
  label: string;
  color: string;
  unit?: string;
  dashed?: boolean;
  values: (number | null | undefined)[];
  format?: (value: number) => string;
};

const defaultFormat = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Δ entre as duas últimas medições reais da série; null se não houver duas. */
export function lastDelta(values: (number | null | undefined)[]): number | null {
  const known = values.map(finite).filter((v): v is number => v !== null);
  if (known.length < 2) return null;
  return known[known.length - 1] - known[known.length - 2];
}

/**
 * Multi-série com escala própria por métrica (peso, % gordura e IMC têm
 * unidades diferentes), botões para ligar/desligar cada série e badge Δ
 * entre as duas últimas avaliações reais.
 */
export function IronMultiLineChart({
  labels,
  series,
  height = 210,
  accessibilityLabel,
  emptyMessage = 'Ainda não há avaliações com essas medidas.',
  testID,
}: {
  labels: string[];
  series: LineSeries[];
  height?: number;
  accessibilityLabel: string;
  emptyMessage?: string;
  testID?: string;
}) {
  const { width, onLayout } = useMeasuredWidth();
  const available = useMemo(() => series.filter((s) => s.values.some((v) => finite(v) !== null)), [series]);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<number | null>(null);
  if (!available.length || !labels.length) return <ChartEmpty message={emptyMessage} height={height} testID={testID} />;

  const padX = 18;
  const padTop = 16;
  const padBottom = 24;
  const plotW = Math.max(40, width - padX * 2);
  const plotH = Math.max(40, height - padTop - padBottom);
  const step = labels.length > 1 ? plotW / (labels.length - 1) : 0;
  const x = (i: number) => padX + (labels.length > 1 ? i * step : plotW / 2);
  const visible = available.filter((s) => !hidden[s.key]);
  const labelEvery = Math.max(1, Math.ceil(labels.length / 6));

  return (
    <View onLayout={onLayout} testID={testID} accessibilityLabel={accessibilityLabel}>
      <View style={styles.toggles}>
        {available.map((s) => {
          const delta = lastDelta(s.values);
          const fmt = s.format ?? defaultFormat;
          const off = !!hidden[s.key];
          return (
            <TouchableOpacity
              key={s.key}
              accessibilityRole="button"
              accessibilityState={{ selected: !off }}
              accessibilityLabel={`${off ? 'Mostrar' : 'Ocultar'} ${s.label}`}
              testID={testID ? `${testID}-toggle-${s.key}` : undefined}
              style={[styles.toggle, !off && { borderColor: s.color }]}
              onPress={() => setHidden((current) => ({ ...current, [s.key]: !current[s.key] }))}
            >
              <View style={[styles.dot, { backgroundColor: off ? chartColors.neutral : s.color }]} />
              <Text style={[styles.toggleText, off && styles.toggleTextOff]}>{s.label}</Text>
              {delta !== null ? (
                <Text style={[styles.delta, tabularNums]}>Δ {delta > 0 ? '+' : ''}{fmt(delta)}{s.unit ? ` ${s.unit}` : ''}</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
      <Svg width={width} height={height}>
        {[0, 0.5, 1].map((f) => (
          <Line key={f} x1={padX} y1={padTop + plotH * f} x2={padX + plotW} y2={padTop + plotH * f} stroke={chartColors.gridLine} strokeDasharray="4 4" />
        ))}
        {visible.map((s) => {
          const vals = s.values.map(finite);
          const known = vals.filter((v): v is number => v !== null);
          const min = Math.min(...known);
          const max = Math.max(...known);
          const span = max - min || Math.max(1, Math.abs(max) * 0.1);
          const yOf = (v: number) => padTop + plotH - ((v - min) / span) * plotH * 0.84 - plotH * 0.08;
          const pts = vals.map((v, i) => (v === null ? null : { x: x(i), y: yOf(v), i })).filter((p): p is { x: number; y: number; i: number } => p !== null);
          return (
            <React.Fragment key={s.key}>
              <Path d={smoothPath(pts)} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2.2 : 2.8} strokeLinecap="round" strokeDasharray={s.dashed ? '6 4' : undefined} />
              {pts.map((p) => (
                <Circle key={p.i} cx={p.x} cy={p.y} r={selected === p.i ? 5.5 : 3.8} fill={s.color} stroke={tokens.bg} strokeWidth={1.5} />
              ))}
            </React.Fragment>
          );
        })}
        {labels.map((label, i) => (i % labelEvery === 0 || i === labels.length - 1 ? (
          <SvgText fontFamily={chartFont} key={`${label}-${i}`} x={x(i)} y={height - 6} fill={tokens.textDim} fontSize={10} textAnchor="middle">{label}</SvgText>
        ) : null))}
      </Svg>
      <View style={styles.points}>
        {labels.map((label, i) => (
          <TouchableOpacity
            key={`${label}-${i}`}
            accessibilityRole="button"
            accessibilityLabel={`Ver medidas de ${label}`}
            style={[styles.pointChip, selected === i && styles.pointChipActive]}
            onPress={() => setSelected((current) => (current === i ? null : i))}
          >
            <Text style={[styles.pointChipText, selected === i && styles.pointChipTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {selected !== null ? (
        <View style={styles.detail}>
          {available.map((s) => {
            const v = finite(s.values[selected]);
            return (
              <Text key={s.key} style={[styles.detailText, tabularNums]}>
                {s.label}: {v === null ? 'não registrado' : `${(s.format ?? defaultFormat)(v)}${s.unit ? ` ${s.unit}` : ''}`}
              </Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: tokens.borderStrong, backgroundColor: tokens.surfaceAlt },
  toggleText: { color: tokens.text, fontSize: 12, fontWeight: '700' },
  toggleTextOff: { color: tokens.textDim },
  delta: { color: tokens.textMuted, fontSize: 11, fontWeight: '700' },
  dot: { width: 9, height: 9, borderRadius: 999 },
  points: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  pointChip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: tokens.border },
  pointChipActive: { borderColor: chartColors.primary, backgroundColor: tokens.accentSoft },
  pointChipText: { color: tokens.textMuted, fontSize: 11 },
  pointChipTextActive: { color: chartColors.primary, fontWeight: '700' },
  detail: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: tokens.surfaceAlt, borderWidth: 1, borderColor: tokens.border, gap: 3 },
  detailText: { color: tokens.text, fontSize: 12 },
});
