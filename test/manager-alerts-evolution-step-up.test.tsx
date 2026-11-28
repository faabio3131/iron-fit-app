import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { ManagerAlertsPanel } from '../src/components/ManagerAlertsPanel';

const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({ api: (...args: unknown[]) => mockApi(...args) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ profile: { roles: ['OWNER'], mfaEnabled: false }, activeTenantId: 'g1' }) }));

function forbidden(message: string) { return Object.assign(new Error(message), { status: 403 }); }

it('pede a senha quando conectar o WhatsApp exige reautenticação e repete a conexão', async () => {
  let stepUpActive = false;
  mockApi.mockImplementation(async (path: string, _t?: string, options?: { method?: string; body?: string }) => {
    if (path === '/integrations/evolution/connect') {
      if (!stepUpActive) throw forbidden('Reautenticacao administrativa necessaria');
      return { status: 'QR_PENDING', qr: { base64: 'abc' } };
    }
    if (path === '/auth/step-up') { expect(JSON.parse(options?.body ?? '{}')).toEqual({ currentPassword: 'senha-atual' }); stepUpActive = true; return { active: true }; }
    if (path === '/integrations/evolution/status') return { status: 'DISCONNECTED' };
    if (path === '/manager-alerts/counters') return { unread: 0 };
    return [];
  });
  const view = render(<ManagerAlertsPanel />);
  fireEvent.press(await view.findByTestId('evolution-connect'));
  await view.findByTestId('evolution-step-up');
  expect(view.queryByText('Confirme sua identidade e a autorização do seu perfil.')).toBeNull();
  fireEvent.changeText(view.getByTestId('evolution-step-up-password'), 'senha-atual');
  fireEvent.press(view.getByTestId('evolution-step-up-submit'));
  await waitFor(() => expect(view.getByText('QR gerado; ele não será armazenado pelo IRON.')).toBeTruthy());
  expect(view.queryByTestId('evolution-step-up')).toBeNull();
  expect(mockApi.mock.calls.filter(([p]) => p === '/integrations/evolution/connect')).toHaveLength(2);
});

it('senha recusada mantém o formulário e não conecta', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/integrations/evolution/connect') throw forbidden('Reautenticacao administrativa necessaria');
    if (path === '/auth/step-up') throw Object.assign(new Error('Senha atual inválida.'), { status: 401 });
    if (path === '/integrations/evolution/status') return { status: 'DISCONNECTED' };
    return [];
  });
  const view = render(<ManagerAlertsPanel />);
  fireEvent.press(await view.findByTestId('evolution-connect'));
  fireEvent.changeText(await view.findByTestId('evolution-step-up-password'), 'errada');
  fireEvent.press(view.getByTestId('evolution-step-up-submit'));
  await view.findByText('Senha atual inválida.');
  expect(view.getByTestId('evolution-step-up')).toBeTruthy();
});

it('depois do QR, consulta a situação e mostra Conectado sem clicar em Atualizar', async () => {
  jest.useFakeTimers();
  let statusCalls = 0;
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/integrations/evolution/connect') return { status: 'QR_PENDING', qr: { base64: 'abc' } };
    if (path === '/integrations/evolution/status') { statusCalls += 1; return { configured: true, status: statusCalls > 1 ? 'CONNECTED' : 'DISCONNECTED' }; }
    return [];
  });
  const view = render(<ManagerAlertsPanel />);
  fireEvent.press(await view.findByTestId('evolution-connect'));
  await view.findByLabelText('QR Code para conectar o WhatsApp');
  jest.advanceTimersByTime(5_000);
  await waitFor(() => expect(view.getByText('Situação: Conectado')).toBeTruthy());
  expect(view.queryByLabelText('QR Code para conectar o WhatsApp')).toBeNull();
  jest.useRealTimers();
});
