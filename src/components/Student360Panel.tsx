import React, { useEffect, useState } from 'react';
import { StudentAccessInviteCard, type AccessInvite } from './StudentAccessInviteCard';
import { levelLabel } from '../utils/labels';
import { formatCivilDate } from '../utils/civil-date';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../services/api';
import { GlowCard } from './GlowCard';
import { brlFromMinor } from '../utils/academy-money';

type StudentSummary = { id: string; name: string; email?: string; status?: string };
type StudentProfile = StudentSummary & {
  cpf?: string | null; photoUrl?: string | null; birthDate?: string | null;
  phone?: string | null; goal?: string | null; level?: string | null;
  enrollmentDate?: string; consentHealth?: boolean; consentComm?: boolean; consentBiometry?: boolean;
};
type Assessment = { id: string; createdAt: string; weight?: number; bmi?: number; bodyFatPercent?: number };
type Workout = { id: string; goal?: string; status: string; sessions?: unknown[] };
type WorkoutExecution = {
  id: string; workoutId: string; sessionId: string; sessionName: string;
  workoutGoal: string | null; completedSets: number; completedAt: string;
  source: 'STUDENT_SELF_REPORTED';
};
function validWorkoutHistory(value: unknown): value is WorkoutExecution[] {
  return Array.isArray(value) && value.length <= 30 && value.every((row: unknown) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
    const item = row as Record<string, unknown>;
    return typeof item.id === 'string' && typeof item.workoutId === 'string' &&
      typeof item.sessionId === 'string' && typeof item.sessionName === 'string' &&
      (item.workoutGoal === null || typeof item.workoutGoal === 'string') &&
      Number.isSafeInteger(item.completedSets) && Number(item.completedSets) > 0 &&
      typeof item.completedAt === 'string' && !Number.isNaN(Date.parse(item.completedAt)) &&
      item.source === 'STUDENT_SELF_REPORTED';
  });
}
type Booking = { id: string; date: string; status: string; slot?: { name?: string; startTime?: string } };
type Credential = { id: string; active: boolean; type?: string; expiresAt?: string };
type Charge = { id: string; amount: number; status?: string; dueDate?: string };
type Subscription = { id: string; planName?: string; status?: string };

const statusText: Record<string, string> = {
  ACTIVE: 'Ativo', INACTIVE: 'Inativo', SUSPENDED: 'Suspenso',
  SCHEDULED: 'Agendado', CHECKED_IN: 'Presença confirmada', CANCELED: 'Cancelado',
  NO_SHOW: 'Não compareceu', DRAFT: 'Rascunho', PENDING_REVIEW: 'Aguardando revisão',
  APPROVED: 'Aprovado', EXPIRED: 'Expirado', PAID: 'Pago', PENDING: 'Pendente',
};
function status(value?: string) { return statusText[value ?? ''] ?? value ?? 'Não informado'; }
function day(value?: string) {
  if (!value) return '—';
  return formatCivilDate(value, '—');
}
function money(value: number) { return brlFromMinor(value); }
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <GlowCard style={styles.block}><Text style={styles.heading}>{title}</Text><View style={styles.blockBody}>{children}</View></GlowCard>;
}
function Action({ label, onPress, testID, disabled }: { label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  return <TouchableOpacity accessibilityRole="button" testID={testID} onPress={onPress} disabled={disabled}
    style={[styles.action, disabled && styles.disabled]}><Text style={styles.actionLabel}>{label}</Text></TouchableOpacity>;
}

export function Student360Panel({ students, canReadWorkouts, canReadAssessments = canReadWorkouts, canReadAccess, canReadFinance, canEditConsents }: {
  students: StudentSummary[];
  canReadWorkouts: boolean;
  canReadAssessments?: boolean; // Defaults to the existing clinical staff role set.
  canReadAccess: boolean;
  canReadFinance: boolean;
  canEditConsents: boolean;
}) {
  const [search, setSearch] = useState('');
  const [studentId, setStudentIdState] = useState('');
  const setStudentId = (id: string) => { setStudentIdState(id); setAccessInvite(null); setInviteMessage(''); };
  const [reloadId, setReloadId] = useState(0);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutExecution[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [accessInvite, setAccessInvite] = useState<AccessInvite | null>(null);
  const [inviteMessage, setInviteMessage] = useState('');
  const [pendingConsent, setPendingConsent] = useState<keyof Pick<StudentProfile, 'consentHealth' | 'consentComm' | 'consentBiometry'> | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let current = true;
    // Refetch from canonical student-scoped endpoints after selection or consent change.
    Promise.all([
      api(`/students/${studentId}`),
      canReadAssessments ? api(`/students/${studentId}/assessments`) : Promise.resolve([]),
      api(`/students/${studentId}/schedules`),
      canReadWorkouts ? api(`/students/${studentId}/workouts`) : Promise.resolve([]),
      canReadWorkouts ? api(`/students/${studentId}/workout-executions`).catch(() => null) : Promise.resolve(null),
      canReadAccess ? api(`/access/credentials?studentId=${encodeURIComponent(studentId)}`) : Promise.resolve([]),
      canReadFinance ? api(`/financial/charges?studentId=${encodeURIComponent(studentId)}`) : Promise.resolve([]),
      canReadFinance ? api(`/financial/subscriptions?studentId=${encodeURIComponent(studentId)}`) : Promise.resolve([]),
    ]).then(([person, history, schedule, training, executions, access, debt, plans]) => {
      if (!current) return;
      setProfile(person);
      setAssessments(Array.isArray(history) ? history : []);
      setBookings(Array.isArray(schedule) ? schedule : []);
      setWorkouts(Array.isArray(training) ? training : []);
      setWorkoutHistory(validWorkoutHistory(executions) ? executions : null);
      setCredentials(Array.isArray(access) ? access : []);
      setCharges(Array.isArray(debt) ? debt : []);
      setSubscriptions(Array.isArray(plans) ? plans : []);
      setLoading(false);
    }).catch((reason: unknown) => {
      if (current) { setError(reason instanceof Error ? reason.message : 'Falha ao consultar o aluno.'); setLoading(false); }
    });
    return () => { current = false; };
  }, [studentId, reloadId, canReadWorkouts, canReadAssessments, canReadAccess, canReadFinance]);
  useEffect(() => { if (!canReadAssessments) setAssessments([]); }, [canReadAssessments]);

  function choose(id: string) {
    setStudentId(id); setProfile(null); setLoading(true); setError('');
    setPendingConsent(null); setAssessments([]); setCharges([]); setSubscriptions([]); setWorkoutHistory(null);
  }
  function refresh() {
    setLoading(true); setError(''); setReloadId((v) => v + 1);
  }
  async function generateInvite() {
    if (!studentId || saving) return;
    setSaving(true); setInviteMessage(''); setAccessInvite(null);
    try {
      const result = await api(`/students/${encodeURIComponent(studentId)}/access-invite`, undefined, { method: 'POST' });
      if (typeof result?.token !== 'string') throw new Error('O servidor não devolveu o link de acesso.');
      setAccessInvite({ token: result.token, expiresAt: result.expiresAt ?? null });
    } catch (reason) {
      setInviteMessage(reason instanceof Error ? reason.message : 'Não foi possível gerar o link de acesso.');
    } finally { setSaving(false); }
  }
  async function updateConsent(field: 'consentHealth' | 'consentComm' | 'consentBiometry') {
    if (!profile || !canEditConsents || saving || pendingConsent !== field) return;
    setSaving(true); setError('');
    try {
      await api(`/students/${studentId}/consents`, undefined, {
        method: 'PATCH', body: JSON.stringify({ [field]: !profile[field] }),
      });
      setPendingConsent(null);
      refresh();
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível alterar o consentimento.');
    } finally { setSaving(false); }
  }

  const filtered = students.filter((s) =>
    `${s.name ?? ''} ${s.email ?? ''}`.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')),
  );
  const consents: { key: 'consentHealth' | 'consentComm' | 'consentBiometry'; label: string }[] = [
    { key: 'consentHealth', label: 'Dados de saúde' },
    { key: 'consentComm', label: 'Comunicações' },
    { key: 'consentBiometry', label: 'Biometria' },
  ];

  return <View>
    <Block title="Localizar aluno">
      <TextInput testID="student360-search" placeholder="Buscar pelo nome ou e-mail" placeholderTextColor="#64748b"
        value={search} onChangeText={setSearch} style={styles.input} />
      <ScrollView horizontal contentContainerStyle={styles.chips}>
        {filtered.slice(0, 60).map((s) => <TouchableOpacity key={s.id} accessibilityRole="button"
          testID={`student360-select-${s.id}`} onPress={() => choose(s.id)}
          style={[styles.chip, studentId === s.id && styles.selected]}>
          <Text style={styles.white}>{s.name}</Text>
        </TouchableOpacity>)}
      </ScrollView>
      {filtered.length === 0 ? <Text style={styles.muted}>Nenhum aluno corresponde à busca.</Text> : null}
    </Block>
    {!studentId ? <Text style={styles.muted}>Selecione um aluno para consultar o espaço 360°.</Text> : null}
    {error ? <View style={styles.alert}><Text testID="student360-error" style={styles.error}>{error}</Text><Action label="Tentar novamente" onPress={refresh} /></View> : null}
    {loading ? <ActivityIndicator color="#2BF47A" /> : null}
    {profile && !loading ? <>
      <Block title="Perfil do aluno">
        <Text style={styles.title}>{profile.name}</Text>
        {profile.photoUrl ? <Image source={{ uri: profile.photoUrl }} accessibilityLabel="Foto do aluno" style={{ width: 80, height: 80, borderRadius: 40 }} /> : null}
        <Text style={styles.muted}>CPF: {profile.cpf ?? 'Não informado'} · Nascimento: {profile.birthDate ? day(profile.birthDate) : 'Não informado'}</Text>
        <Text style={styles.muted}>{profile.email ?? 'Sem e-mail'} · {profile.phone ?? 'Sem telefone'}</Text>
        <Text style={styles.white}>Matrícula: {status(profile.status)} · Início: {day(profile.enrollmentDate)}</Text>
        <Text style={styles.white}>Objetivo: {profile.goal ?? 'Não definido'} · Nível: {levelLabel(profile.level, 'Não definido')}</Text>
        <Action label="Atualizar dados" testID="student360-refresh" onPress={refresh} />
        {canEditConsents ? <Action label={saving ? 'Gerando…' : 'Gerar link de primeiro acesso ao app'} testID="student360-access-invite" disabled={saving}
          onPress={() => { void generateInvite(); }} /> : null}
        {inviteMessage ? <Text testID="student360-access-invite-message" style={styles.muted}>{inviteMessage}</Text> : null}
        {accessInvite ? <StudentAccessInviteCard invite={accessInvite} studentName={profile.name} phone={profile.phone} onClose={() => setAccessInvite(null)} /> : null}
      </Block>
      <Block title="Consentimentos e privacidade">
        {consents.map(({ key, label }) => <View key={key} style={styles.entry}>
          <Text style={styles.white}>{label}: {profile[key] === true ? 'Autorizado' : 'Não autorizado'}</Text>
          {canEditConsents ? pendingConsent === key ? <View style={styles.actions}>
            <Text style={styles.muted}>Confirma {profile[key] ? 'revogar' : 'conceder'} este consentimento?</Text>
            <Action label="Confirmar alteração" testID={`student360-consent-confirm-${key}`} disabled={saving}
              onPress={() => { void updateConsent(key); }} />
            <Action label="Cancelar" onPress={() => setPendingConsent(null)} />
          </View> : <Action label="Alterar" testID={`student360-consent-${key}`}
            disabled={saving} onPress={() => setPendingConsent(key)} /> : null}
        </View>)}
      </Block>
      {canReadAssessments ? <Block title="Avaliações e evolução">
        {assessments.length ? assessments.slice(0, 12).map((a) => <View key={a.id} style={styles.entry}>
          <Text style={styles.white}>{day(a.createdAt)}</Text>
          <Text style={styles.muted}>Peso: {a.weight ?? '—'} kg · IMC: {a.bmi ?? '—'} · Gordura: {a.bodyFatPercent ?? '—'}%</Text>
        </View>) : <Text style={styles.muted}>Sem avaliações registradas.</Text>}
      </Block> : null}
      {canReadWorkouts ? <Block title="Treinos do aluno">
        {workouts.length ? workouts.slice(0, 12).map((w) => <Text key={w.id} style={styles.white}>
          {w.goal ?? 'Treino'} · {status(w.status)} · {w.sessions?.length ?? 0} sessão(ões)
        </Text>) : <Text style={styles.muted}>Sem treinos registrados.</Text>}
        <Text style={styles.heading}>Sessões realizadas</Text>
        <Text style={styles.muted}>Histórico autodeclarado pelo aluno, confirmado no servidor. Não equivale a presença física.</Text>
        {workoutHistory === null ? <Text testID="student360-workout-history-unavailable" style={styles.muted}>
          Histórico de execução indisponível. Atualize para consultar novamente.
        </Text> : workoutHistory.length === 0 ? <Text style={styles.muted}>Nenhuma sessão realizada registrada.</Text>
          : workoutHistory.map(entry => <View key={entry.id} testID="student360-workout-execution" style={styles.entry}>
              <Text style={styles.white}>{entry.sessionName}</Text>
              <Text style={styles.muted}>{entry.completedSets} séries · {day(entry.completedAt)}</Text>
            </View>)}
      </Block> : null}
      <Block title="Agenda e presenças">
        {bookings.length ? bookings.slice(0, 20).map((b) => <Text key={b.id} style={styles.white}>
          {day(b.date)} · {b.slot?.name ?? b.slot?.startTime ?? 'Horário'} · {status(b.status)}
        </Text>) : <Text style={styles.muted}>Sem agendamentos registrados.</Text>}
      </Block>
      {canReadAccess ? <Block title="Credenciais de acesso">
        {credentials.length ? credentials.map((c) => <Text key={c.id} style={styles.white}>
          {c.type ?? 'Credencial'} · {c.active ? 'Ativa' : 'Inativa'} · Expira: {day(c.expiresAt)}
        </Text>) : <Text style={styles.muted}>Sem credenciais cadastradas.</Text>}
      </Block> : null}
      {canReadFinance ? <Block title="Plano e financeiro da academia">
        <Text style={styles.muted}>Visível somente após a autenticação administrativa reforçada.</Text>
        {subscriptions.length ? subscriptions.map((s) => <Text key={s.id} style={styles.white}>
          {s.planName ?? 'Plano'} · {status(s.status)}
        </Text>) : <Text style={styles.muted}>Sem plano financeiro cadastrado.</Text>}
        {charges.length ? charges.map((c) => <Text key={c.id} style={styles.white}>
          Cobrança: {money(c.amount)} · {day(c.dueDate)} · {status(c.status)}
        </Text>) : <Text style={styles.muted}>Sem cobranças registradas.</Text>}
      </Block> : null}
    </> : null}
  </View>;
}

const styles = StyleSheet.create({
  block: { padding: 16, marginBottom: 12 }, blockBody: { marginTop: 10, gap: 9 },
  heading: { color: '#F1F5F9', fontSize: 17, fontWeight: '800' },
  title: { color: '#f8fafc', fontSize: 19, fontWeight: '800' },
  white: { color: '#e2e8f0', fontSize: 13 },
  muted: { color: '#94a3b8', fontSize: 12, lineHeight: 19 },
  chips: { gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 12, padding: 10 },
  selected: { borderColor: '#2BF47A', backgroundColor: 'rgba(43, 244, 122, 0.12)' },
  input: { color: '#f8fafc', borderColor: 'rgba(148, 163, 184, 0.24)', borderWidth: 1, borderRadius: 9, padding: 10, backgroundColor: '#121826' },
  entry: { borderBottomColor: 'rgba(148, 163, 184, 0.14)', borderBottomWidth: 1, paddingVertical: 8, gap: 6 },
  action: { padding: 8, borderRadius: 8, backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', alignSelf: 'flex-start' },
  actionLabel: { color: '#2BF47A', fontSize: 12, fontWeight: '700' }, disabled: { opacity: 0.45 },
  actions: { gap: 5 }, alert: { padding: 12, gap: 6 }, error: { color: '#fca5a5', fontSize: 13 },
});
