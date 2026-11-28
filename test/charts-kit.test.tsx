import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import {
  IronAreaChart, IronArcGauge, IronBarChart, IronDonutGauge, IronMultiLineChart,
  IronOccupancyHeatmap, IronRadarChart, IronSparkline, lastDelta, movingAverage, occupancy, quotaColor,
} from '../src/components/charts';
import { finite } from '../src/components/charts/chart-utils';
import { brlFromMinor } from '../src/utils/academy-money';

describe('chart helpers never turn missing data into zero', () => {
  test('finite rejects null, undefined, NaN and Infinity', () => {
    expect([null, undefined, NaN, Infinity, '3'].map(finite)).toEqual([null, null, null, null, null]);
    expect(finite(0)).toBe(0);
  });

  test('moving average skips gaps and stays null without data', () => {
    expect(movingAverage([null, null], 7)).toEqual([null, null]);
    expect(movingAverage([10, null, 20], 2)).toEqual([10, 10, 20]);
  });

  test('delta uses the two latest real measurements', () => {
    expect(lastDelta([80, null, 78.5])).toBeCloseTo(-1.5);
    expect(lastDelta([null, 80])).toBeNull();
  });

  test('occupancy is null when capacity is not informed', () => {
    expect(occupancy({ booked: 5, capacity: null })).toBeNull();
    expect(occupancy({ booked: 5, capacity: 0 })).toBeNull();
    expect(occupancy({ booked: 9, capacity: 10 })).toBe(90);
  });

  test('quota colors follow the 70 / 90 thresholds', () => {
    expect(quotaColor(69.9)).toBe('#2BF47A');
    expect(quotaColor(70)).toBe('#FBBF24');
    expect(quotaColor(90)).toBe('#F87171');
  });
});

describe('charts render honest empty states', () => {
  test.each([
    ['area', <IronAreaChart key="a" points={[]} formatValue={String} accessibilityLabel="Receita" emptyMessage="Sem receita no período." testID="c" />, 'Sem receita no período.'],
    ['area with nulls', <IronAreaChart key="b" points={[{ label: '01', value: null }, { label: '02', value: NaN }]} formatValue={String} accessibilityLabel="Receita" emptyMessage="Sem receita no período." testID="c" />, 'Sem receita no período.'],
    ['bar', <IronBarChart key="c" bars={[{ label: 'Seg', value: null }]} accessibilityLabel="Presenças" emptyMessage="Sem presenças." testID="c" />, 'Sem presenças.'],
    ['donut', <IronDonutGauge key="d" slices={[{ key: 'a', label: 'Ativos', value: null, color: '#2BF47A' }]} accessibilityLabel="Base" emptyMessage="Sem alunos." testID="c" />, 'Sem alunos.'],
    ['arc', <IronArcGauge key="e" percent={null} accessibilityLabel="Cota" emptyMessage="Cota não informada." testID="c" />, 'Cota não informada.'],
    ['lines', <IronMultiLineChart key="f" labels={['Jan']} series={[{ key: 'w', label: 'Peso', color: '#2BF47A', values: [null] }]} accessibilityLabel="Evolução" emptyMessage="Sem avaliações." testID="c" />, 'Sem avaliações.'],
    ['radar', <IronRadarChart key="g" axes={[{ key: 'w', label: 'Cintura', current: null }]} accessibilityLabel="Medidas" emptyMessage="Sem medidas." testID="c" />, 'Sem medidas.'],
    ['heatmap', <IronOccupancyHeatmap key="h" cells={[{ day: 1, slot: '07:00', booked: 4, capacity: null }]} accessibilityLabel="Ocupação" emptyMessage="Sem capacidade." testID="c" />, 'Sem capacidade.'],
  ])('%s', (_name, element, message) => {
    const view = render(element);
    expect(view.getByText(message as string)).toBeTruthy();
  });

  test('sparkline draws nothing without two real values', () => {
    const view = render(<IronSparkline values={[null, 5]} testID="spark" />);
    expect(view.queryByTestId('spark')).toBeNull();
  });
});

describe('charts render real data', () => {
  test('area chart totals in BRL and shows the touched day', () => {
    const view = render(
      <IronAreaChart
        testID="rev"
        points={[{ label: '01/11', value: 10000 }, { label: '02/11', value: null }, { label: '03/11', value: 25050 }]}
        formatValue={brlFromMinor}
        accessibilityLabel="Receita diária"
        movingAverageWindow={7}
      />,
    );
    expect(view.getByText(brlFromMinor(35050))).toBeTruthy();
    fireEvent.press(view.getByLabelText('Tocar no gráfico para ver o valor do dia'), { nativeEvent: { locationX: 0 } });
    expect(view.getByTestId('rev-tooltip')).toBeTruthy();
  });

  test('bar chart shows a dash for missing bars and the average', () => {
    const view = render(<IronBarChart bars={[{ label: 'Seg', value: 10 }, { label: 'Ter', value: null }, { label: 'Qua', value: 20 }]} accessibilityLabel="Presenças" />);
    // Average over real bars only: (10 + 20) / 2, never (10 + 0 + 20) / 3.
    expect(view.getByText('15')).toBeTruthy();
    expect(view.getByLabelText('Presenças. Média: 15.')).toBeTruthy();
  });

  test('horizontal bars list each category', () => {
    const view = render(<IronBarChart orientation="horizontal" bars={[{ label: 'Peito', value: 12 }, { label: 'Costas', value: 8 }]} accessibilityLabel="Grupos" />);
    expect(view.getByText('Peito')).toBeTruthy();
    expect(view.getByText('12')).toBeTruthy();
  });

  test('donut legend shows real counts and percentages', () => {
    const view = render(<IronDonutGauge slices={[{ key: 'a', label: 'Ativos', value: 3, color: '#2BF47A' }, { key: 'i', label: 'Inativos', value: 1, color: '#F87171' }]} centerValue="75%" accessibilityLabel="Base" />);
    expect(view.getByText('3 · 75%')).toBeTruthy();
    expect(view.getByText('1 · 25%')).toBeTruthy();
  });

  test('arc gauge shows used of allowance and the included / extra split', () => {
    const view = render(<IronArcGauge percent={74} used={222} allowance={300} includedAllowance={200} extraAllowance={100} unitLabel="gerações" accessibilityLabel="Cota" />);
    expect(view.getByText('74%')).toBeTruthy();
    expect(view.getByText('222 / 300 gerações')).toBeTruthy();
    expect(view.getByText('Extra: 100')).toBeTruthy();
  });

  test('multi-line toggles hide a series and shows the delta badge', () => {
    const view = render(
      <IronMultiLineChart testID="evo" labels={['Set', 'Out']} accessibilityLabel="Evolução"
        series={[{ key: 'weight', label: 'Peso', unit: 'kg', color: '#2BF47A', values: [82, 80.5] }]} />,
    );
    expect(view.getByText('Δ -1,5 kg')).toBeTruthy();
    fireEvent.press(view.getByTestId('evo-toggle-weight'));
    expect(view.getByLabelText('Mostrar Peso')).toBeTruthy();
  });

  test('radar falls back to a clean summary with fewer than three axes', () => {
    const view = render(<IronRadarChart axes={[{ key: 'w', label: 'Cintura', current: 82, previous: 85, unit: 'cm' }]} accessibilityLabel="Medidas" />);
    expect(view.getByText('Cintura')).toBeTruthy();
  });

  test('heatmap cells are selectable buttons with occupancy labels', () => {
    const onSelect = jest.fn();
    const view = render(<IronOccupancyHeatmap onSelect={onSelect} accessibilityLabel="Ocupação" cells={[{ day: 1, slot: '07:00', booked: 9, capacity: 10 }]} />);
    fireEvent.press(view.getByLabelText('Seg 07:00: 90% ocupado'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

test('design system bans the legacy purple everywhere in src', () => {
  const banned = ['#7c3aed', '#8b5cf6', '#312e81', '#6d28d9', '#5b21b6'];
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(target) : /\.(tsx?|jsx?)$/.test(entry.name) ? [target] : [];
  });
  const offenders = walk('src').filter((file) => {
    const source = fs.readFileSync(file, 'utf8').toLowerCase();
    return banned.some((hex) => source.includes(hex));
  });
  expect(offenders).toEqual([]);
});

describe('polimento — escala e curva', () => {
  const { niceMax, smoothPath } = require('../src/components/charts/chart-utils');
  it('niceMax deixa ~15% de folga com passo limpo', () => {
    expect(niceMax(2100)).toBe(2500);
    expect(niceMax(1300)).toBe(1500);
    expect(niceMax(80)).toBe(95);
  });
  it('curva monótona não ultrapassa a linha de base', () => {
    const d: string = smoothPath([{ x: 0, y: 100 }, { x: 10, y: 0 }, { x: 20, y: 100 }, { x: 30, y: 100 }]);
    const ys = d.replace(/[MC,]/g, ' ').trim().split(/\s+/).map(Number).filter((_, i) => i % 2 === 1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
  });
});
