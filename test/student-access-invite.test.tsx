import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { StudentInviteScreen } from '../src/web/StudentInviteScreen';
import { inviteTokenFrom } from '../src/web/WebAuthEntry';
import { inviteLink, whatsappHref } from '../src/components/StudentAccessInviteCard';

const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({ api: (...args: unknown[]) => mockApi(...args) }));

const TOKEN = 'a'.repeat(43);

it('lê o convite do link e ignora valores malformados', () => {
  expect(inviteTokenFrom(`https://app.ironfitcore.com.br/?convite=${TOKEN}`)).toBe(TOKEN);
  expect(inviteTokenFrom('https://app.ironfitcore.com.br/?convite=curto')).toBe('');
  expect(inviteTokenFrom('https://app.ironfitcore.com.br/')).toBe('');
});

it('monta link e WhatsApp com DDI do Brasil', () => {
  expect(inviteLink(TOKEN)).toMatch(new RegExp(`/\\?convite=${TOKEN}$`));
  expect(whatsappHref('(11) 98888-7771', 'oi')).toBe('https://wa.me/5511988887771?text=oi');
  expect(whatsappHref(null, 'oi')).toBe('https://wa.me/?text=oi');
});

it('aluno cria a senha e ativa o acesso pelo convite', async () => {
  mockApi.mockResolvedValueOnce({ activated: true });
  const view = render(<StudentInviteScreen token={TOKEN} onDone={jest.fn()} />);
  fireEvent.changeText(view.getByTestId('student-invite-password'), 'Senha-Forte-2026');
  fireEvent.changeText(view.getByTestId('student-invite-confirm'), 'Senha-Forte-2026');
  fireEvent.press(view.getByTestId('student-invite-submit'));
  await waitFor(() => expect(view.getByText('Acesso ativado')).toBeTruthy());
  const [path, , options] = mockApi.mock.calls[0];
  expect(path).toBe('/student-onboarding/accept-invite');
  expect(JSON.parse(options.body)).toEqual({ token: TOKEN, password: 'Senha-Forte-2026' });
  expect(options.auth).toBe(false);
});

it('recusa senha fraca ou diferente sem chamar o servidor e explica convite expirado', async () => {
  const view = render(<StudentInviteScreen token={TOKEN} onDone={jest.fn()} />);
  fireEvent.changeText(view.getByTestId('student-invite-password'), 'fraca');
  fireEvent.changeText(view.getByTestId('student-invite-confirm'), 'fraca');
  fireEvent.press(view.getByTestId('student-invite-submit'));
  expect(view.getByText('A senha precisa ter de 12 a 128 caracteres.')).toBeTruthy();
  expect(mockApi).not.toHaveBeenCalled();
  mockApi.mockRejectedValueOnce(Object.assign(new Error('Convite invalido ou expirado'), { status: 401 }));
  fireEvent.changeText(view.getByTestId('student-invite-password'), 'Senha-Forte-2026');
  fireEvent.changeText(view.getByTestId('student-invite-confirm'), 'Senha-Forte-2026');
  fireEvent.press(view.getByTestId('student-invite-submit'));
  await view.findByText(/expirou ou já foi usado/);
});
