import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../services/api';
import { PASSWORD_POLICY_TEXT, strongPassword } from '../security/password-policy';
import { trialRequestFor, type TrialRequestState } from './trial-request-idempotency';
import { PRIVACY_URL, TERMS_URL, TRIAL_OFFER_TEXT } from '../utils/trial-policy';

export const TERMS_ACCEPTANCE_REQUIRED = 'Aceite os Termos de Uso e a Política de Privacidade para continuar.';

function uuidV4() {
  const runtimeCrypto = (globalThis as typeof globalThis & { crypto?: { randomUUID?: () => string } }).crypto;
  if (runtimeCrypto?.randomUUID) return runtimeCrypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
    const random = Math.floor(Math.random() * 16);
    const value = token === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

function browserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  } catch {
    return 'America/Sao_Paulo';
  }
}

export function TrialSignupScreen({ onCancel, onCreated }: { onCancel: () => void; onCreated: (email: string, trialEndsAt?: string) => void }) {
  const pendingRequest = useRef<TrialRequestState | null>(null);
  const [name, setName] = useState('');
  const [gymName, setGymName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [timezone, setTimezone] = useState(browserTimezone());
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const missing = name.trim().length < 2 ? 'Informe seu nome (mínimo de 2 caracteres).'
    : gymName.trim().length < 2 ? 'Informe o nome da academia (mínimo de 2 caracteres).'
    : !/^(?:[A-Z0-9]{12}[0-9]{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-[0-9]{2})$/i.test(cnpj.trim()) ? 'Informe o CNPJ da academia.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Informe um e-mail válido.'
    : !strongPassword(password) ? PASSWORD_POLICY_TEXT
    : !timezone.trim() ? 'Informe o fuso horário.'
    : !termsAccepted ? TERMS_ACCEPTANCE_REQUIRED : '';
  const disabled = loading;

  async function submit() {
    if (loading) return;
    if (missing) { setError(missing); return; }
    setLoading(true);
    setError('');
    const request = trialRequestFor(pendingRequest.current, {
      email, name, gymName, cnpj, timezone, phone,
    }, uuidV4);
    pendingRequest.current = request;
    try {
      const result = await api('/commercial/trial/start', undefined, {
        method: 'POST',
        auth: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          requestId: request.requestId,
          email: email.trim().toLowerCase(),
          password,
          name: name.trim(),
          gymName: gymName.trim(),
          cnpj: cnpj.trim().toUpperCase(),
          timezone: timezone.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        }),
      });
      onCreated(email.trim().toLowerCase(), result?.trialEndsAt);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível iniciar o trial.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.kicker}>IRON · TESTE GRÁTIS</Text>
        <Text style={styles.title}>Crie sua academia</Text>
        <Text testID="trial-offer" style={styles.offer}>{TRIAL_OFFER_TEXT}</Text>
        <Text style={styles.subtitle}>Sua academia e seu acesso de proprietário são configurados com segurança ao iniciar o período gratuito.</Text>

        <TextInput testID="trial-name" style={styles.input} value={name} onChangeText={setName} placeholder="Seu nome" placeholderTextColor="#64748b" />
        <TextInput testID="trial-gym-name" style={styles.input} value={gymName} onChangeText={setGymName} placeholder="Nome da academia" placeholderTextColor="#64748b" />
        <TextInput testID="trial-cnpj" accessibilityLabel="CNPJ da academia" style={styles.input} value={cnpj} onChangeText={setCnpj} autoCapitalize="characters" autoCorrect={false} maxLength={18} placeholder="CNPJ da academia (obrigatório)" placeholderTextColor="#64748b" />
        <TextInput testID="trial-email" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="E-mail" placeholderTextColor="#64748b" />
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Telefone (opcional)" placeholderTextColor="#64748b" />
        <Text style={styles.policy}>De 12 a 128 caracteres, incluindo pelo menos uma letra maiúscula, uma minúscula, um número e um símbolo.</Text>
        <View style={styles.passwordGroup}>
          <TextInput testID="trial-password" style={styles.passwordInput} value={password} onChangeText={setPassword}
            secureTextEntry={!passwordVisible} autoCapitalize="none" autoCorrect={false}
            placeholder="Senha" placeholderTextColor="#64748b" />
          <TouchableOpacity testID="trial-password-toggle" accessibilityRole="button"
            accessibilityLabel={passwordVisible ? "Ocultar senha" : "Mostrar senha"}
            accessibilityState={{ expanded: passwordVisible }}
            style={styles.passwordToggle} onPress={() => setPasswordVisible((value) => !value)}>
            <Ionicons name={passwordVisible ? "eye-off-outline" : "eye-outline"} size={22} color="#94a3b8" />
          </TouchableOpacity>
        </View>
        <TextInput style={styles.input} value={timezone} onChangeText={setTimezone} autoCapitalize="none" placeholder="Fuso horário (ex.: America/Sao_Paulo)" placeholderTextColor="#64748b" />

        <TouchableOpacity testID="trial-terms-checkbox" accessibilityRole="button"
          accessibilityLabel="Li e aceito os Termos de Uso e a Política de Privacidade"
          accessibilityState={{ checked: termsAccepted }}
          style={styles.consentRow} onPress={() => { setTermsAccepted((value) => !value); setError(''); }}>
          <Ionicons name={termsAccepted ? 'checkbox' : 'square-outline'} size={24} color={termsAccepted ? '#2BF47A' : '#94a3b8'} />
          <Text style={styles.consentText}>Li e aceito os Termos de Uso e a Política de Privacidade (LGPD) do Iron Fit Core.</Text>
        </TouchableOpacity>
        <View style={styles.legalLinks}>
          <TouchableOpacity testID="trial-terms-link" accessibilityRole="button" accessibilityHint="Abre ironfitcore.com.br/termos"
            style={styles.legalLink} onPress={() => { void Linking.openURL(TERMS_URL); }}>
            <Text style={styles.link}>Termos de Uso</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="trial-privacy-link" accessibilityRole="button" accessibilityHint="Abre ironfitcore.com.br/privacidade"
            style={styles.legalLink} onPress={() => { void Linking.openURL(PRIVACY_URL); }}>
            <Text style={styles.link}>Política de Privacidade</Text>
          </TouchableOpacity>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity accessibilityRole="button" testID="trial-submit" style={[styles.primary, disabled && styles.disabled]} onPress={submit} disabled={disabled}>
          {loading ? <ActivityIndicator color="#04140b" /> : <Text style={styles.primaryText}>Iniciar período gratuito</Text>}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={onCancel} disabled={loading}>
          <Text style={styles.secondaryText}>Já tenho conta</Text>
        </TouchableOpacity>
        <Text style={styles.finePrint}>Nenhuma cobrança é criada nesta etapa e nenhum cartão é solicitado. A assinatura do Iron Fit Core é gerenciada pela FM Tecnologia.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#090C12', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 560, backgroundColor: '#121a2b', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.14)', borderRadius: 20, padding: 28 },
  kicker: { color: '#2BF47A', fontWeight: '800', fontSize: 11, letterSpacing: 1.5 },
  title: { color: '#f8fafc', fontSize: 30, fontWeight: '900', marginTop: 8 },
  offer: { color: '#2BF47A', fontSize: 15, fontWeight: '800', lineHeight: 22, marginTop: 10 },
  subtitle: { color: '#94a3b8', fontSize: 14, lineHeight: 21, marginTop: 7, marginBottom: 20 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 4, minHeight: 44, paddingVertical: 4 },
  consentText: { flex: 1, color: '#cbd5e1', fontSize: 13, lineHeight: 20, paddingTop: 2 },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginLeft: 34, marginBottom: 12 },
  legalLink: { minHeight: 32, justifyContent: 'center' },
  link: { color: '#2BF47A', fontWeight: '700', fontSize: 13, textDecorationLine: 'underline' },
  input: { color: '#f8fafc', backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 13, fontSize: 15, marginBottom: 10 },
  policy: { color: '#94a3b8', fontSize: 12, lineHeight: 18, marginBottom: 8 },
  passwordGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 11, marginBottom: 10 },
  passwordInput: { flex: 1, color: '#f8fafc', paddingHorizontal: 13, paddingVertical: 13, fontSize: 15 },
  passwordToggle: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#fca5a5', fontSize: 13, marginBottom: 10 },
  primary: { backgroundColor: '#2BF47A', borderRadius: 11, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { color: '#04140b', fontWeight: '800', fontSize: 15 },
  secondary: { alignItems: 'center', paddingVertical: 13 },
  secondaryText: { color: '#2BF47A', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  finePrint: { color: '#64748b', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 4 },
});
