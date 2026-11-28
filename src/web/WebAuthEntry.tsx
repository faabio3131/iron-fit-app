import React, { useState } from 'react';
import { LoginScreen } from '../screens/LoginScreen';
import { PasswordRecoveryScreen } from '../screens/PasswordRecoveryScreen';
import { TrialSignupScreen } from './TrialSignupScreen';
import { StudentInviteScreen } from './StudentInviteScreen';

type Mode = 'login' | 'trial' | 'recovery';

/**
 * The institutional site's "Teste grátis" CTA opens the existing canonical
 * signup screen directly. The query string only selects UI, never grants a
 * role, tenant, trial, or entitlement; those are created by the guarded API.
 */
export function initialTrialEntryMode(href?: string): Mode {
  if (!href) return 'login';
  try {
    return new URL(href).searchParams.get('iniciar-teste') === '1' ? 'trial' : 'login';
  } catch {
    return 'login';
  }
}

function currentTrialEntryMode(): Mode {
  // React Native/Jest may provide a window object without a location object.
  const runtime = globalThis as typeof globalThis & { location?: { href?: string } };
  return initialTrialEntryMode(runtime.location?.href);
}

/** Convite de primeiro acesso do aluno: ?convite=TOKEN no link enviado pela academia. */
export function inviteTokenFrom(href?: string): string {
  if (!href) return '';
  try {
    const token = new URL(href).searchParams.get('convite') ?? '';
    return /^[A-Za-z0-9_-]{32,}$/.test(token) ? token : '';
  } catch {
    return '';
  }
}

function clearInviteFromAddress() {
  const runtime = globalThis as typeof globalThis & { location?: { href?: string; pathname?: string }; history?: { replaceState?: (a: unknown, b: string, c: string) => void } };
  try { runtime.history?.replaceState?.(null, '', runtime.location?.pathname ?? '/'); } catch { /* sem histórico no ambiente */ }
}

export function WebAuthEntry() {
  const [inviteToken, setInviteToken] = useState(() => inviteTokenFrom((globalThis as typeof globalThis & { location?: { href?: string } }).location?.href));
  const [mode, setMode] = useState<Mode>(currentTrialEntryMode);
  const [createdEmail, setCreatedEmail] = useState('');
  const [notice, setNotice] = useState('');

  if (inviteToken) {
    return <StudentInviteScreen token={inviteToken} onDone={() => { clearInviteFromAddress(); setInviteToken(''); setMode('login'); }} />;
  }

  if (mode === 'trial') {
    return (
      <TrialSignupScreen
        onCancel={() => setMode('login')}
        onCreated={(email, trialEndsAt) => {
          setCreatedEmail(email);
          setNotice(
            trialEndsAt
              ? `Período gratuito iniciado. Acesso disponível até ${new Date(trialEndsAt).toLocaleDateString('pt-BR')}. Entre com a conta criada.`
              : 'Período gratuito iniciado. Entre com a conta criada.',
          );
          setMode('login');
        }}
      />
    );
  }

  if (mode === 'recovery') {
    return <PasswordRecoveryScreen onBack={() => setMode('login')} />;
  }

  return (
    <LoginScreen
      initialEmail={createdEmail}
      notice={notice}
      onStartTrial={() => setMode('trial')}
      onForgotPassword={() => setMode('recovery')}
    />
  );
}
