import React from 'react';
import { render } from '@testing-library/react-native';
import { AcademyFinanceOverview, chargeBucket } from '../src/components/AcademyFinanceOverview';

const now = new Date('2026-11-27T12:00:00-03:00');

test('a pending charge past its due date counts as overdue, never as paid', () => {
  expect(chargeBucket({ id: 'a', status: 'PENDING', dueDate: '2026-11-20' }, '2026-11-27')).toBe('overdue');
  expect(chargeBucket({ id: 'b', status: 'PENDING', dueDate: '2026-11-27' }, '2026-11-27')).toBe('pending');
  expect(chargeBucket({ id: 'c', status: 'PENDING', dueDate: null }, '2026-11-27')).toBe('pending');
  expect(chargeBucket({ id: 'd', status: 'REFUNDED' }, '2026-11-27')).toBe('closed');
  expect(chargeBucket({ id: 'e', status: 'UNKNOWN' }, '2026-11-27')).toBeNull();
});

test('health donut sums real centavos per status and reports invalid rows instead of zeroing them', () => {
  const view = render(<AcademyFinanceOverview now={now} accounts={[{ id: 'x', name: 'Caixa', active: true, initialBalance: 10000 }]}
    charges={[
      { id: '1', status: 'PAID', amount: 15000, dueDate: '2026-11-05' },
      { id: '2', status: 'PENDING', amount: 5000, dueDate: '2026-11-30' },
      { id: '3', status: 'PENDING', amount: 5000, dueDate: '2026-11-10' },
      { id: '4', status: 'PAID', amount: undefined, dueDate: '2026-11-10' },
    ]} />);
  expect(view.getByText('60%')).toBeTruthy();
  expect(view.getByText(/R\$\s*150,00 · 60%/)).toBeTruthy();
  expect(view.getByText('1 cobrança(s) sem valor ou situação válida ficaram fora do gráfico.')).toBeTruthy();
  expect(view.getByText('1 em atraso')).toBeTruthy();
  expect(view.getByText('Caixa')).toBeTruthy();
  expect(view.getAllByText('Ativa').length).toBeGreaterThan(0);
});

test('without charges or accounts the overview shows honest empty states', () => {
  const view = render(<AcademyFinanceOverview now={now} charges={[]} accounts={[]} />);
  expect(view.getByText('Nenhuma cobrança registrada ainda.')).toBeTruthy();
  expect(view.getByText('Sem cobranças com vencimento registrado.')).toBeTruthy();
  expect(view.getByText('Nenhuma conta cadastrada.')).toBeTruthy();
});
