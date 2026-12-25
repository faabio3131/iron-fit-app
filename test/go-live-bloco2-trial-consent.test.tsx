import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { TrialSignupScreen, TERMS_ACCEPTANCE_REQUIRED } = require('../src/web/TrialSignupScreen') as typeof import('../src/web/TrialSignupScreen');

const fetchMock = jest.fn(async () => ({
  status: 201, ok: true,
  text: async () => JSON.stringify({ userId: 'u1', gymId: 'g1', subscriptionId: 's1', trialEndsAt: '2027-01-23T00:00:00.000Z' }),
}));

beforeEach(() => {
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function fillValidForm(view: ReturnType<typeof render>) {
  fireEvent.changeText(view.getByTestId('trial-name'), 'Owner Go-Live');
  fireEvent.changeText(view.getByTestId('trial-gym-name'), 'Academia Go-Live');
  fireEvent.changeText(view.getByTestId('trial-cnpj'), '11222333000181');
  fireEvent.changeText(view.getByTestId('trial-email'), 'owner@example.com');
  fireEvent.changeText(view.getByTestId('trial-password'), 'Strong-Pass-2026!');
}

test('cadastro do teste informa 30 dias grátis, sem cartão e até 15 alunos ativos', () => {
  const view = render(<TrialSignupScreen onCancel={() => undefined} onCreated={() => undefined} />);
  expect(view.getByTestId('trial-offer').props.children)
    .toBe('30 dias grátis, sem cartão de crédito, com até 15 alunos ativos.');
});

test('aceite de Termos e Privacidade é obrigatório antes de criar o teste', async () => {
  const onCreated = jest.fn();
  const view = render(<TrialSignupScreen onCancel={() => undefined} onCreated={onCreated} />);
  fillValidForm(view);

  const checkbox = view.getByTestId('trial-terms-checkbox');
  expect(checkbox.props.accessibilityState).toEqual({ checked: false });
  fireEvent.press(view.getByTestId('trial-submit'));
  expect(view.getByText(TERMS_ACCEPTANCE_REQUIRED)).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();

  fireEvent.press(checkbox);
  expect(view.getByTestId('trial-terms-checkbox').props.accessibilityState).toEqual({ checked: true });
  fireEvent.press(view.getByTestId('trial-submit'));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith('owner@example.com', '2027-01-23T00:00:00.000Z'));

  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toMatch(/\/commercial\/trial\/start$/);
  // O backend recusa campos fora do contrato (forbidNonWhitelisted): o aceite
  // é um bloqueio do cadastro, não um campo novo no corpo da requisição.
  expect(Object.keys(JSON.parse(String(init.body))).sort())
    .toEqual(['cnpj', 'email', 'gymName', 'name', 'password', 'requestId', 'timezone']);
});

test('links de Termos de Uso e Política de Privacidade abrem as páginas oficiais', () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const view = render(<TrialSignupScreen onCancel={() => undefined} onCreated={() => undefined} />);
  fireEvent.press(view.getByTestId('trial-terms-link'));
  fireEvent.press(view.getByTestId('trial-privacy-link'));
  expect(open).toHaveBeenNthCalledWith(1, 'https://ironfitcore.com.br/termos/');
  expect(open).toHaveBeenNthCalledWith(2, 'https://ironfitcore.com.br/privacidade/');
  // Abrir um link não marca o aceite.
  expect(view.getByTestId('trial-terms-checkbox').props.accessibilityState).toEqual({ checked: false });
  open.mockRestore();
});
