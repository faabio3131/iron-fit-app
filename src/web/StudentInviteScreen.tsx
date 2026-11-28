import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../services/api';

export const PASSWORD_RULE = 'Use 12–128 caracteres com maiúscula, minúscula, número e símbolo.';

function passwordProblems(value: string): string | null {
  if (value.length < 12 || value.length > 128) return 'A senha precisa ter de 12 a 128 caracteres.';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value) || !/[^A-Za-z0-9]/.test(value)) return PASSWORD_RULE;
  return null;
}

/**
 * Primeiro acesso do aluno: o link enviado pela academia traz um convite de
 * uso único. O aluno cria a própria senha; a ativação é feita pelo backend.
 */
export function StudentInviteScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function activate() {
    const problem = passwordProblems(password);
    if (problem) { setError(problem); return; }
    if (password !== confirm) { setError('As senhas não conferem.'); return; }
    setBusy(true); setError('');
    try {
      await api('/student-onboarding/accept-invite', undefined, {
        method: 'POST', auth: false, retryOnUnauthorized: false,
        body: JSON.stringify({ token, password }),
      });
      setDone(true); setPassword(''); setConfirm('');
    } catch (reason) {
      const status = reason && typeof reason === 'object' && 'status' in reason ? Number((reason as { status?: number }).status) : 0;
      setError(status === 401 ? 'Este link de acesso expirou ou já foi usado. Peça um novo link à recepção da academia.'
        : reason instanceof Error ? reason.message : 'Não foi possível ativar seu acesso.');
    } finally { setBusy(false); }
  }

  return <ScrollView contentContainerStyle={styles.container} testID="student-invite-screen">
    <View style={styles.card}>
      <Text style={styles.kicker}>IRON · PRIMEIRO ACESSO</Text>
      <Text style={styles.title}>{done ? 'Acesso ativado' : 'Crie sua senha'}</Text>
      {done ? <>
        <Text style={styles.subtitle}>Pronto! Agora entre com o seu e-mail cadastrado na academia e a senha que você acabou de criar.</Text>
        <TouchableOpacity accessibilityRole="button" testID="student-invite-login" style={styles.primary} onPress={onDone}>
          <Text style={styles.primaryText}>Ir para o login</Text>
        </TouchableOpacity>
      </> : <>
        <Text style={styles.subtitle}>Sua academia cadastrou você no IRON. Defina uma senha para acessar seus treinos, agenda, evolução e plano.</Text>
        <TextInput testID="student-invite-password" accessibilityLabel="Nova senha" placeholder="Nova senha" placeholderTextColor="#64748b"
          secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} value={password} onChangeText={setPassword} style={styles.input} />
        <TextInput testID="student-invite-confirm" accessibilityLabel="Confirme a senha" placeholder="Confirme a senha" placeholderTextColor="#64748b"
          secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} value={confirm} onChangeText={setConfirm} style={styles.input}
          onSubmitEditing={() => void activate()} />
        <TouchableOpacity accessibilityRole="button" onPress={() => setVisible((v) => !v)} style={styles.secondary}>
          <Text style={styles.secondaryText}>{visible ? 'Ocultar senha' : 'Mostrar senha'}</Text>
        </TouchableOpacity>
        <Text style={styles.policy}>{PASSWORD_RULE}</Text>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <TouchableOpacity accessibilityRole="button" testID="student-invite-submit" disabled={busy || !password || !confirm}
          style={[styles.primary, (busy || !password || !confirm) && styles.disabled]} onPress={() => void activate()}>
          <Text style={styles.primaryText}>{busy ? 'Ativando…' : 'Ativar meu acesso'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={onDone} style={styles.secondary}>
          <Text style={styles.secondaryText}>Já tenho senha</Text>
        </TouchableOpacity>
      </>}
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#06080D', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 480, backgroundColor: '#0C1018', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.14)', borderRadius: 20, padding: 26, gap: 10 },
  kicker: { color: '#2BF47A', fontWeight: '800', fontSize: 11, letterSpacing: 1.5 },
  title: { color: '#F1F5F9', fontSize: 26, fontWeight: '900' },
  subtitle: { color: '#94A3B8', fontSize: 14, lineHeight: 21, marginBottom: 6 },
  input: { minHeight: 48, color: '#F1F5F9', backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 11, paddingHorizontal: 13, fontSize: 15 },
  policy: { color: '#94A3B8', fontSize: 12, lineHeight: 18 },
  error: { color: '#FCA5A5', fontSize: 13 },
  primary: { backgroundColor: '#2BF47A', borderRadius: 11, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { color: '#04140b', fontWeight: '800', fontSize: 15 },
  secondary: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  secondaryText: { color: '#2BF47A', fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
