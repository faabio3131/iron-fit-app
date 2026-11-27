import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IronMultiLineChart, IronRadarChart, finite } from './charts';
import type { LineSeries, RadarAxis } from './charts';
import { chartColors, tokens } from '../design/tokens';

export type BodyAssessment = {
  id: string;
  createdAt: string;
  weight?: number | null;
  bmi?: number | null;
  bodyFatPercent?: number | null;
  measurements?: Record<string, unknown> | null;
};

function shortDay(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function measurement(row: BodyAssessment | undefined, keys: string[]): number | null {
  if (!row?.measurements || typeof row.measurements !== 'object') return null;
  const values = keys.map((key) => finite((row.measurements as Record<string, unknown>)[key])).filter((v): v is number => v !== null && v > 0);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const AXES: { key: string; label: string; keys: string[] }[] = [
  { key: 'chest', label: 'Tórax', keys: ['chest'] },
  { key: 'waist', label: 'Cintura', keys: ['waist'] },
  { key: 'hip', label: 'Quadril', keys: ['hip'] },
  { key: 'arms', label: 'Braços', keys: ['rightArm', 'leftArm', 'arms'] },
  { key: 'thighs', label: 'Coxas', keys: ['rightThigh', 'leftThigh', 'thighs'] },
  { key: 'calves', label: 'Panturrilhas', keys: ['rightCalf', 'leftCalf', 'calves'] },
];

/** Série cronológica (mais antiga → mais recente) das avaliações com data válida. */
export function chronological(rows: BodyAssessment[]): BodyAssessment[] {
  return rows
    .filter((row) => !Number.isNaN(new Date(row.createdAt).getTime()))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function bodySeries(rows: BodyAssessment[]): { labels: string[]; series: LineSeries[] } {
  const ordered = chronological(rows);
  return {
    labels: ordered.map((row) => shortDay(row.createdAt)),
    series: [
      { key: 'weight', label: 'Peso', unit: 'kg', color: chartColors.primary, values: ordered.map((row) => finite(row.weight)) },
      { key: 'fat', label: '% Gordura', unit: '%', color: chartColors.secondary, dashed: true, values: ordered.map((row) => finite(row.bodyFatPercent)) },
      { key: 'bmi', label: 'IMC', color: chartColors.warning, values: ordered.map((row) => finite(row.bmi)) },
    ],
  };
}

export function bodyAxes(rows: BodyAssessment[]): RadarAxis[] {
  const ordered = chronological(rows);
  const current = ordered[ordered.length - 1];
  const previous = ordered[ordered.length - 2];
  return AXES.map((axis) => ({ key: axis.key, label: axis.label, unit: 'cm', current: measurement(current, axis.keys), previous: measurement(previous, axis.keys) }));
}

/** Evolução corporal real: peso, % gordura e IMC no tempo + radar de medidas. */
export function BodyEvolutionCharts({ assessments, compact = false, testID }: { assessments: BodyAssessment[]; compact?: boolean; testID?: string }) {
  if (!assessments.length) return null;
  const { labels, series } = bodySeries(assessments);
  return (
    <View style={[styles.grid, compact && styles.gridCompact]} testID={testID}>
      <View style={[styles.panel, compact ? styles.full : styles.wide]}>
        <Text style={styles.title}>Evolução no tempo</Text>
        <Text style={styles.hint}>Peso, % de gordura e IMC das avaliações registradas. Toque em uma data para ver os valores.</Text>
        <IronMultiLineChart
          testID={testID ? `${testID}-lines` : undefined}
          labels={labels}
          series={series}
          height={compact ? 170 : 210}
          accessibilityLabel="Evolução de peso, percentual de gordura e IMC"
          emptyMessage="Ainda não há peso, gordura ou IMC registrados."
        />
      </View>
      <View style={[styles.panel, compact ? styles.full : styles.side]}>
        <Text style={styles.title}>Medidas corporais</Text>
        <Text style={styles.hint}>Avaliação anterior × atual, em centímetros.</Text>
        <IronRadarChart
          axes={bodyAxes(assessments)}
          size={compact ? 220 : 240}
          accessibilityLabel="Comparação das medidas corporais entre a avaliação anterior e a atual"
          emptyMessage="Nenhuma medida corporal registrada."
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginVertical: 8 },
  gridCompact: { flexDirection: 'column' },
  panel: { padding: 14, borderRadius: 14, backgroundColor: tokens.surfaceAlt, borderWidth: 1, borderColor: tokens.border, gap: 6, minWidth: 0 },
  wide: { flexGrow: 2, flexShrink: 1, flexBasis: 420 },
  side: { flexGrow: 1, flexShrink: 1, flexBasis: 280 },
  full: { alignSelf: 'stretch' },
  title: { color: tokens.text, fontSize: 14, fontWeight: '800' },
  hint: { color: tokens.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 6 },
});
