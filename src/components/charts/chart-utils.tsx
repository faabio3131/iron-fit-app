import React, { useCallback, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { tabularNums, tokens } from '../../design/tokens';

/** A real numeric value, or null. Missing data never becomes zero. */
export function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export type SeriesPoint = { label: string; value: number | null | undefined };

/** Width measured from layout (responsive charts); starts with a fallback. */
export function useMeasuredWidth(fallback = 320) {
  const [width, setWidth] = useState(fallback);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.floor(event.nativeEvent.layout.width);
    if (next > 0) setWidth((current) => (current === next ? current : next));
  }, []);
  return { width, onLayout };
}

/** Smooth path through points (Catmull-Rom converted to cubic Bézier). */
export function smoothPath(points: { x: number; y: number }[]): string {
  // Curva monótona (Fritsch–Carlson): passa por todos os pontos sem
  // ultrapassar o intervalo entre vizinhos — nunca mergulha abaixo do zero.
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0].x} ${points[0].y}`;
  const dx: number[] = []; const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(points[i + 1].x - points[i].x);
    slope.push(dx[i] === 0 ? 0 : (points[i + 1].y - points[i].y) / dx[i]);
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i += 1) {
    tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  tangent.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i += 1) {
    if (slope[i] === 0) { tangent[i] = 0; tangent[i + 1] = 0; continue; }
    const a = tangent[i] / slope[i]; const b = tangent[i + 1] / slope[i];
    const h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); tangent[i] = t * a * slope[i]; tangent[i + 1] = t * b * slope[i]; }
  }
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = points[i]; const p2 = points[i + 1]; const h = dx[i] / 3;
    d += ` C${p1.x + h} ${p1.y + tangent[i] * h}, ${p2.x - h} ${p2.y - tangent[i + 1] * h}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Trailing moving average over finite values only; null when no data in window. */
export function movingAverage(values: (number | null)[], window: number): (number | null)[] {
  return values.map((_, index) => {
    const slice = values.slice(Math.max(0, index - window + 1), index + 1).filter((v): v is number => v !== null);
    return slice.length ? slice.reduce((sum, v) => sum + v, 0) / slice.length : null;
  });
}

/** Rounded "nice" maximum for an axis. */
/**
 * Teto do eixo com ~15% de folga sobre o pico real, arredondado para cima em
 * meia ordem de grandeza (ex.: 2.415 → 2.500) — o pico ocupa ~85% da altura.
 */
export function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const target = value * 1.15;
  const unit = 10 ** Math.floor(Math.log10(target)) / 2;
  return Math.ceil(target / unit) * unit;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
export function formatInteger(value: number): string {
  return integerFormatter.format(value);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })}%`;
}

/** Honest empty state in pt-BR for charts without real data. */
export function ChartEmpty({ message, height = 120, testID }: { message: string; height?: number; testID?: string }) {
  return (
    <View style={[styles.empty, { minHeight: height }]} testID={testID} accessibilityRole="text">
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

export function Legend({ items }: { items: { label: string; color: string; value?: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.label} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.label}</Text>
          {item.value ? <Text style={[styles.legendValue, tabularNums]}>{item.value}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: tokens.border },
  emptyText: { color: tokens.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 999 },
  legendText: { color: tokens.textMuted, fontSize: 12 },
  legendValue: { color: tokens.text, fontSize: 12, fontWeight: '700' },
});
