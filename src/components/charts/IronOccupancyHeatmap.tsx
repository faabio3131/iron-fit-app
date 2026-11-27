import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { chartColors, tabularNums, tokens } from '../../design/tokens';
import { ChartEmpty, finite, formatPercent } from './chart-utils';

export type OccupancyCell = { day: number; slot: string; booked: number | null | undefined; capacity: number | null | undefined };

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Ocupação real (reservas / capacidade); null quando a capacidade não foi informada. */
export function occupancy(cell: Pick<OccupancyCell, 'booked' | 'capacity'>): number | null {
  const booked = finite(cell.booked);
  const capacity = finite(cell.capacity);
  if (booked === null || capacity === null || capacity <= 0) return null;
  return (booked / capacity) * 100;
}

function tone(percent: number | null) {
  if (percent === null) return { bg: chartColors.track, fg: tokens.textDim };
  if (percent >= 95) return { bg: 'rgba(248, 113, 113, 0.22)', fg: chartColors.danger };
  if (percent >= 85) return { bg: 'rgba(251, 191, 36, 0.22)', fg: chartColors.warning };
  if (percent >= 60) return { bg: 'rgba(43, 244, 122, 0.22)', fg: chartColors.primary };
  return { bg: 'rgba(56, 189, 248, 0.14)', fg: chartColors.secondary };
}

/**
 * Grade Dia da semana × faixa horária com cor pela ocupação real.
 * Células sem capacidade informada aparecem como "—" (nunca 0%).
 */
export function IronOccupancyHeatmap({
  cells,
  onSelect,
  accessibilityLabel,
  emptyMessage = 'Sem horários com capacidade informada nesta semana.',
  testID,
}: {
  cells: OccupancyCell[];
  onSelect?: (cell: OccupancyCell) => void;
  accessibilityLabel: string;
  emptyMessage?: string;
  testID?: string;
}) {
  if (!cells.length || !cells.some((c) => occupancy(c) !== null)) return <ChartEmpty message={emptyMessage} height={96} testID={testID} />;
  const slots = [...new Set(cells.map((c) => c.slot))].sort();
  const days = [...new Set(cells.map((c) => c.day))].sort((a, b) => a - b);
  const byKey = new Map<string, OccupancyCell[]>();
  for (const cell of cells) {
    const key = `${cell.day}|${cell.slot}`;
    byKey.set(key, [...(byKey.get(key) ?? []), cell]);
  }
  const merged = (day: number, slot: string): OccupancyCell | null => {
    const list = byKey.get(`${day}|${slot}`);
    if (!list) return null;
    const booked = list.map((c) => finite(c.booked));
    const capacity = list.map((c) => finite(c.capacity));
    if (booked.some((v) => v === null) || capacity.some((v) => v === null)) return { day, slot, booked: null, capacity: null };
    return { day, slot, booked: booked.reduce<number>((a, b) => a + (b ?? 0), 0), capacity: capacity.reduce<number>((a, b) => a + (b ?? 0), 0) };
  };

  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel} style={styles.grid}>
      <View style={styles.row}>
        <View style={styles.slotHead} />
        {days.map((d) => <Text key={d} style={styles.dayHead}>{DAYS[d] ?? '—'}</Text>)}
      </View>
      {slots.map((slot) => (
        <View key={slot} style={styles.row}>
          <Text style={[styles.slotHead, tabularNums]}>{slot}</Text>
          {days.map((day) => {
            const cell = merged(day, slot);
            if (!cell) return <View key={day} style={[styles.cell, styles.cellEmpty]} />;
            const pct = occupancy(cell);
            const t = tone(pct);
            const text = pct === null ? '—' : formatPercent(pct);
            const label = `${DAYS[day]} ${slot}: ${pct === null ? 'capacidade não informada' : `${text} ocupado`}`;
            return onSelect ? (
              <TouchableOpacity key={day} accessibilityRole="button" accessibilityLabel={label} onPress={() => onSelect(cell)} style={[styles.cell, { backgroundColor: t.bg }]}>
                <Text style={[styles.cellText, tabularNums, { color: t.fg }]}>{text}</Text>
              </TouchableOpacity>
            ) : (
              <View key={day} accessibilityLabel={label} style={[styles.cell, { backgroundColor: t.bg }]}>
                <Text style={[styles.cellText, tabularNums, { color: t.fg }]}>{text}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        {[['Tranquilo', chartColors.secondary], ['Ideal', chartColors.primary], ['Quase lotado', chartColors.warning], ['Lotado', chartColors.danger]].map(([label, color]) => (
          <View key={label} style={styles.legendItem}><View style={[styles.dot, { backgroundColor: color }]} /><Text style={styles.legendText}>{label}</Text></View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 6 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  slotHead: { width: 52, color: tokens.textMuted, fontSize: 11 },
  dayHead: { flex: 1, textAlign: 'center', color: tokens.textMuted, fontSize: 11 },
  cell: { flex: 1, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tokens.border },
  cellEmpty: { backgroundColor: 'transparent', borderStyle: 'dashed' },
  cellText: { fontSize: 11, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 999 },
  legendText: { color: tokens.textMuted, fontSize: 12 },
});
