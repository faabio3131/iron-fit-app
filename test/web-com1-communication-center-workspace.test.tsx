import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CommunicationCenter } from '../src/web/CommunicationCenter';

const mockApi = jest.fn();

jest.mock('../src/services/api', () => ({
  api: (...args: unknown[]) => mockApi(...args),
}));

describe('COM-1 Communication Center', () => {
  beforeEach(() => {
    mockApi.mockReset();
  });

  test('RECEPTION surface does not request automations or integration administration and blocks queue without consent', async () => {
    mockApi.mockImplementation(async (path: string) => {
      if (path === '/communication/templates') return [];
      if (path === '/communication/messages') return [];
      if (path === '/students') return [{ id: 'student-a', name: 'Aluno A' }];
      if (path === '/students/student-a') return { id: 'student-a', name: 'Aluno A', consentComm: false };
      throw new Error('Unexpected API path: ' + path);
    });

    const view = render(<CommunicationCenter />);

    await waitFor(() => expect(view.getByText('Aluno A')).toBeTruthy());
    fireEvent.press(view.getByText('Aluno A'));

    await waitFor(() => expect(view.getByText('Comunicação não autorizada')).toBeTruthy());
    expect(view.getByTestId('communication-queue-message').props.accessibilityState.disabled).toBe(true);

    const paths = mockApi.mock.calls.map(([path]) => path);
    expect(paths).not.toContain('/communication/automations');
    expect(paths).not.toContain('/integrations/connections');
    expect(paths).not.toContain('/integrations/providers');
  });

  test('queues WhatsApp through canonical backend without tenant/provider authority in payload', async () => {
    mockApi.mockImplementation(async (path: string, _legacy?: unknown, options?: any) => {
      if (path === '/communication/templates') return [];
      if (path === '/communication/messages' && !options) return [];
      if (path === '/students') return [{ id: 'student-a', name: 'Aluno A' }];
      if (path === '/students/student-a') return { id: 'student-a', name: 'Aluno A', consentComm: true, status: 'ACTIVE' };
      if (path === '/communication/messages' && options?.method === 'POST') {
        return { id: 'message-a', status: 'QUEUED' };
      }
      throw new Error('Unexpected API path: ' + path);
    });

    const view = render(<CommunicationCenter />);

    await waitFor(() => expect(view.getByText('Aluno A')).toBeTruthy());
    fireEvent.press(view.getByText('Aluno A'));
    await waitFor(() => expect(view.getByText('Comunicação autorizada')).toBeTruthy());

    fireEvent.changeText(view.getByLabelText('Mensagem'), 'Lembrete de treino');
    fireEvent.press(view.getByTestId('communication-queue-message'));
    expect(mockApi.mock.calls.filter(([path, , options]) => path === '/communication/messages' && options?.method === 'POST')).toHaveLength(0);
    fireEvent.press(view.getByTestId('communication-confirm-queue'));

    await waitFor(() =>
      expect(mockApi).toHaveBeenCalledWith(
        '/communication/messages',
        undefined,
        expect.objectContaining({ method: 'POST' }),
      ),
    );

    const call = mockApi.mock.calls.find(
      ([path, _legacy, options]) => path === '/communication/messages' && options?.method === 'POST',
    );
    const body = JSON.parse(String(call?.[2]?.body ?? '{}'));
    expect(body).toEqual({
      studentId: 'student-a',
      channel: 'WHATSAPP',
      body: 'Lembrete de treino',
    });
    expect(body).not.toHaveProperty('gymId');
    expect(body).not.toHaveProperty('providerCode');
    expect(body).not.toHaveProperty('credential');
  });

  test('OWNER surface can inspect governed Meta connection and automation list without exposing secrets', async () => {
    mockApi.mockImplementation(async (path: string) => {
      if (path === '/communication/templates') return [];
      if (path === '/communication/messages') return [];
      if (path === '/students') return [];
      if (path === '/communication/automations') {
        return [{ id: 'auto-a', name: 'Lembrete', triggerEvent: 'SCHEDULE_REMINDER', active: true }];
      }
      if (path === '/integrations/connections') {
        return [{ providerCode: 'meta', status: 'ACTIVE', capabilities: ['meta.whatsapp'] }];
      }
      if (path === '/integrations/providers') return { environment: 'HOMOLOG', providers: [] };
      throw new Error('Unexpected API path: ' + path);
    });

    const view = render(
      <CommunicationCenter canManageAutomations canInspectIntegrations />,
    );

    await waitFor(() => expect(view.getByText('Conexão Meta ativa')).toBeTruthy());
    expect(view.getByTestId('communication-automations')).toBeTruthy();
    expect(view.getByText('Lembrete')).toBeTruthy();
    expect(view.getByText('Ativa')).toBeTruthy();
  });
});

test('workspace read failure blocks all writes and retries only the read', async () => {
  mockApi.mockReset();
  let unavailable = true;
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/communication/messages' && unavailable) throw new Error('readback unavailable');
    return [];
  });
  const view = render(<CommunicationCenter />);
  await waitFor(() => expect(view.getByTestId('communication-read-error')).toBeTruthy());
  expect(view.queryByTestId('communication-create-template')).toBeNull();
  expect(view.queryByTestId('communication-queue-message')).toBeNull();
  unavailable = false;
  fireEvent.press(view.getByTestId('communication-retry'));
  await waitFor(() => expect(view.getByTestId('communication-center')).toBeTruthy());
  expect(mockApi.mock.calls.filter(([, , options]) => options?.method === 'POST')).toHaveLength(0);
});

test('student consent read failure and invalid identity can be retried without queueing or changing selection', async () => {
  mockApi.mockReset();
  let reads = 0;
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/communication/templates' || path === '/communication/messages') return [];
    if (path === '/students') return [{ id: 'student-a', name: 'Aluno A' }];
    if (path === '/students/student-a') {
      reads++;
      if (reads === 1) throw new Error('temporarily unavailable');
      if (reads === 2) return { id: 'student-b', consentComm: true, status: 'ACTIVE' };
      return { id: 'student-a', consentComm: true, status: 'ACTIVE' };
    }
    throw new Error('Unexpected API path: ' + path);
  });
  const view = render(<CommunicationCenter />);
  await waitFor(() => expect(view.getByText('Aluno A')).toBeTruthy());
  fireEvent.press(view.getByText('Aluno A'));
  await waitFor(() => expect(view.getByTestId('communication-student-error')).toBeTruthy());
  fireEvent.changeText(view.getByLabelText('Mensagem'), 'Lembrete');
  expect(view.getByTestId('communication-queue-message').props.accessibilityState.disabled).toBe(true);
  fireEvent.press(view.getByTestId('communication-student-retry'));
  await waitFor(() => expect(reads).toBe(2));
  await waitFor(() => expect(view.getByTestId('communication-student-error')).toBeTruthy());
  expect(view.getByTestId('communication-queue-message').props.accessibilityState.disabled).toBe(true);
  fireEvent.press(view.getByText('Aluno A'));
  await waitFor(() => expect(view.getByText('Comunicação autorizada')).toBeTruthy());
  expect(reads).toBe(3);
  expect(view.getByTestId('communication-queue-message').props.accessibilityState.disabled).toBe(false);
  fireEvent.press(view.getByText('Aluno A'));
  await waitFor(() => expect(reads).toBe(4));
  await waitFor(() => expect(view.getByText('Comunicação autorizada')).toBeTruthy());
  expect(mockApi.mock.calls.filter(([, , options]) => options?.method === 'POST')).toHaveLength(0);
});
