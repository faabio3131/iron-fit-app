import React, { useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export type AccessInvite = { token: string; expiresAt?: string | null };

export function inviteLink(token: string): string {
  const origin = (globalThis as typeof globalThis & { location?: { origin?: string } }).location?.origin;
  const base = origin && /^https?:\/\//.test(origin) ? origin : 'https://app.ironfitcore.com.br';
  return `${base}/?convite=${encodeURIComponent(token)}`;
}

export function whatsappHref(phone: string | null | undefined, text: string): string {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
  return `https://wa.me/${digits.length >= 12 ? digits : ''}?text=${encodeURIComponent(text)}`;
}

/**
 * Link de primeiro acesso do aluno, exibido uma única vez para a equipe enviar.
 * O link vale até a data informada e só pode ser usado uma vez.
 */
export function StudentAccessInviteCard({ invite, studentName, phone, onClose }: {
  invite: AccessInvite; studentName?: string | null; phone?: string | null; onClose?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const link = inviteLink(invite.token);
  const expires = invite.expiresAt ? new Date(invite.expiresAt) : null;
  const expiresText = expires && !Number.isNaN(expires.getTime())
    ? expires.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'não informada';
  const message = `Olá${studentName ? ', ' + studentName.split(' ')[0] : ''}! Seu acesso ao app da academia (IRON) está pronto. Crie sua senha por este link: ${link}`;

  async function copy() {
    try {
      const clipboard = (globalThis as typeof globalThis & { navigator?: { clipboard?: { writeText?: (v: string) => Promise<void> } } }).navigator?.clipboard;
      if (!clipboard?.writeText) throw new Error('sem área de transferência');
      await clipboard.writeText(link); setCopied(true);
    } catch { setCopied(false); }
  }

  return <View testID="student-access-invite" style={styles.box}>
    <Text style={styles.title}>Link de primeiro acesso{studentName ? ` — ${studentName}` : ''}</Text>
    <Text style={styles.muted}>Envie ao aluno para ele criar a senha e entrar no app. Uso único, válido até {expiresText}. Ele aparece só agora; se perder, gere outro no perfil do aluno.</Text>
    <Text selectable style={styles.link} testID="student-access-invite-link">{link}</Text>
    <View style={styles.actions}>
      <TouchableOpacity accessibilityRole="button" testID="student-access-invite-whatsapp" style={styles.primary}
        onPress={() => { void Linking.openURL(whatsappHref(phone, message)); }}>
        <Text style={styles.primaryText}>Enviar pelo WhatsApp</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" testID="student-access-invite-copy" style={styles.secondary} onPress={() => { void copy(); }}>
        <Text style={styles.secondaryText}>{copied ? 'Link copiado' : 'Copiar link'}</Text>
      </TouchableOpacity>
      {onClose ? <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={onClose}>
        <Text style={styles.secondaryText}>Fechar</Text>
      </TouchableOpacity> : null}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(43, 244, 122, 0.35)', backgroundColor: 'rgba(43, 244, 122, 0.06)', marginTop: 10 },
  title: { color: '#F1F5F9', fontWeight: '800', fontSize: 14 },
  muted: { color: '#94A3B8', fontSize: 12, lineHeight: 18 },
  link: { color: '#2BF47A', fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primary: { minHeight: 44, justifyContent: 'center', backgroundColor: '#2BF47A', borderRadius: 10, paddingHorizontal: 14 },
  primaryText: { color: '#04140b', fontWeight: '800' },
  secondary: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', backgroundColor: '#121826', borderRadius: 10, paddingHorizontal: 14 },
  secondaryText: { color: '#E2E8F0', fontWeight: '700' },
});
