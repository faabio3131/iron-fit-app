import { ReceptionAccessTerminal } from './ReceptionAccessTerminal';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { api } from '../services/api';
import { IronBarChart, type BarDatum } from './charts';
import { chartColors } from '../design/tokens';

type Student = { id: string; cpf?: string | null; photoUrl?: string | null; name?: string; user?: { name?: string } };
type Credential = {
  id: string; type?: string; status?: string; active?: boolean; expiresAt?: string | null;
  studentId?: string; student?: { user?: { name?: string } };
};
type Device = {
  id: string; name?: string; type?: string; protocol?: string; manufacturer?: string | null; model?: string | null; firmwareVersion?: string | null; certificationStatus?: string | null; certificationRef?: string | null;
  active?: boolean; lastSyncAt?: string | null; tokenRotatedAt?: string | null;
};
type PhysicalAttempt = {
  id: string;
  studentId?: string | null;
  deviceId: string;
  manufacturer?: string;
  state: string;
  denialReason?: string | null;
  direction: string;
  createdAt?: string;
};
type Event = {
  id: string; allowed: boolean; occurredAt?: string; denialReason?: string | null;
  student?: { user?: { name?: string } }; device?: { name?: string };
};
/** Distribuição horária real das decisões recebidas (eventos sem horário ficam de fora). */
export function hourlyAccessBars(events: Array<{ allowed?: boolean; occurredAt?: string }>): BarDatum[] {
  const buckets = new Map<number, { allowed: number; denied: number }>();
  for (const event of events) {
    if (!event.occurredAt) continue;
    const date = new Date(event.occurredAt);
    if (Number.isNaN(date.getTime())) continue;
    const hour = date.getHours();
    const bucket = buckets.get(hour) ?? { allowed: 0, denied: 0 };
    if (event.allowed === true) bucket.allowed += 1;
    else if (event.allowed === false) bucket.denied += 1;
    else continue;
    buckets.set(hour, bucket);
  }
  return [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([hour, b]) => ({
    label: String(hour).padStart(2, '0') + 'h',
    segments: [
      { key: 'allowed', label: 'Permitidas', value: b.allowed, color: chartColors.primary },
      { key: 'denied', label: 'Negadas', value: b.denied, color: chartColors.danger },
    ],
  }));
}

type CredentialResponse = { credentialId?: string; qrToken?: string; type?: string };

function Action({ label, onPress, testID, disabled = false, secondary = false, chip = false }: {
  label: string; onPress: () => void; testID?: string; disabled?: boolean; secondary?: boolean; chip?: boolean;
}) {
  const selectedChip = chip && !secondary;
  return <TouchableOpacity accessibilityRole="button" testID={testID} disabled={disabled} onPress={onPress}
    accessibilityState={chip ? { selected: selectedChip, disabled } : undefined}
    style={[styles.button, (secondary || chip) && styles.secondary, selectedChip && styles.chipSelected, disabled && styles.disabled]}>
    <Text style={[styles.buttonText, (secondary || chip) && styles.secondaryText, selectedChip && styles.chipSelectedText]}>{label}</Text>
  </TouchableOpacity>;
}
function formattedDate(value?: string | null) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Não informado' : date.toLocaleString('pt-BR');
}
function failure(reason: unknown) {
  if (reason instanceof Error && (reason as Error & { status?: number }).status === 403)
    return 'Você não possui permissão para esta operação.';
  return reason instanceof Error ? reason.message : 'Operação não concluída.';
}
function extractDate(value: string, boundary: 'from' | 'to') {
  if (!value.trim()) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const day = value.trim();
  const [year, month, date] = day.split('-').map(Number);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1970 || month < 1 || month > 12 || date < 1 || date > monthDays[month - 1]) return null;
  return day + (boundary === 'from' ? 'T00:00:00.000Z' : 'T23:59:59.999Z');
}

export function AccessCenterPanel({
  students, credentials, devices, events, physicalAttempts = [], canManageDevices, canEnrollDevices = false, canOperateTerminal = false, onUpdated,
}: {
  students: Student[];
  credentials: Credential[];
  devices: Device[];
  events: Event[];
  physicalAttempts?: PhysicalAttempt[];
  canManageDevices: boolean;
  canEnrollDevices?: boolean;
  canOperateTerminal?: boolean;
  onUpdated: () => Promise<void>;
}) {
  const [studentSearch, setStudentSearch] = useState('');
  const [studentId, setStudentId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [oneTime, setOneTime] = useState<CredentialResponse | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [decision, setDecision] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filteredEvents, setFilteredEvents] = useState<Event[] | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventError, setEventError] = useState('');
  const [eventFilterApplied, setEventFilterApplied] = useState(false);
  const [hardwareName, setHardwareName] = useState('');
  const [hardwareModel, setHardwareModel] = useState('');
  const [hardwareManufacturer, setHardwareManufacturer] = useState<'CONTROL_ID' | 'TOPDATA' | 'HENRY' | 'DIMEP'>('CONTROL_ID');
  const [hardwareType, setHardwareType] = useState<'QR_CODE' | 'BIOMETRIC' | 'FACIAL' | 'TAG'>('QR_CODE');
  const [hardwareBusy, setHardwareBusy] = useState(false);
  const [hardwareNotice, setHardwareNotice] = useState('');
  const [hardwareError, setHardwareError] = useState('');
  const [oneTimeDeviceToken, setOneTimeDeviceToken] = useState<{ id: string; token: string } | null>(null);
  const [deviceFirmwareInputs, setDeviceFirmwareInputs] = useState<Record<string, string>>({});


  const studentMatches = students.filter((entry) => (entry.name ?? entry.user?.name ?? '').toLocaleLowerCase('pt-BR')
    .includes(studentSearch.toLocaleLowerCase('pt-BR'))).slice(0, 30);
  const displayedCredentials = credentials.filter((entry) => status === 'ALL' ||
    (status === 'ACTIVE' ? entry.status === 'ACTIVE' : entry.status !== 'ACTIVE'));
  const shownEvents = filteredEvents ?? events;
  const allowedCount = events.filter((event) => event.allowed === true).length;
  const deniedCount = events.filter((event) => event.allowed === false).length;

  async function issue() {
    if (!studentId || busy) return;
    const typed = expiresAt.trim();
    // Data simples (AAAA-MM-DD) vale até o fim daquele dia no horário local.
    const expiry = /^\d{4}-\d{2}-\d{2}$/.test(typed) ? new Date(typed + 'T23:59:59').toISOString() : typed;
    if (expiry && Number.isNaN(new Date(expiry).getTime())) {
      setError('Informe a validade no formato AAAA-MM-DD ou deixe o campo vazio.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    setOneTime(null);
    try {
      const result: CredentialResponse = await api('/access/credentials', undefined, {
        method: 'POST',
        body: JSON.stringify({ studentId, type: 'QR_CODE', ...(expiry ? { expiresAt: expiry } : {}) }),
      });
      if (!result?.credentialId || !result.qrToken) {
        setError('A resposta não confirmou os dados da credencial. Consulte a lista antes de emitir novamente.');
        return;
      }
      setOneTime(result);
      setNotice('Credencial emitida. O código de acesso abaixo será exibido apenas nesta sessão da tela.');
      try {
        await onUpdated();
      } catch {
        setError('Credencial emitida, mas a lista não foi atualizada. Consulte as credenciais antes de repetir.');
      }
    } catch (reason) {
      setError(failure(reason));
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    if (busy || pendingRevoke !== id) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api('/access/credentials/' + encodeURIComponent(id) + '/revoke', undefined, { method: 'PATCH' });
      setPendingRevoke('');
      setNotice('Revogação registrada no backend.');
      try { await onUpdated(); } catch {
        setError('Revogação confirmada, mas a lista não pôde ser atualizada. Atualize antes de tentar outra ação.');
      }
    } catch (reason) { setError(failure(reason)); } finally { setBusy(false); }
  }
  async function consultEvents() {
    const parsedFrom = extractDate(from, 'from');
    const parsedTo = extractDate(to, 'to');
    if (parsedFrom === null || parsedTo === null || (from && to && from > to)) {
      setEventError('Informe um período válido no formato AAAA-MM-DD, com início anterior ao fim.');
      return;
    }
    setLoadingEvents(true); setEventError('');
    try {
      const params: string[] = [];
      if (decision !== 'ALL') params.push('allowed=' + encodeURIComponent(decision));
      if (parsedFrom) params.push('from=' + encodeURIComponent(parsedFrom));
      if (parsedTo) params.push('to=' + encodeURIComponent(parsedTo));
      const path = '/access/events' + (params.length ? '?' + params.join('&') : '');
      const result = await api(path);
      if (!Array.isArray(result)) throw new Error('O backend não retornou um histórico válido.');
      setFilteredEvents(result);
      setEventFilterApplied(true);
    } catch (reason) {
      setEventError(failure(reason));
      setFilteredEvents([]);
      setEventFilterApplied(true);
    } finally { setLoadingEvents(false); }
  }
  function resetFilters() {
    setDecision('ALL'); setFrom(''); setTo(''); setFilteredEvents(null); setEventError(''); setEventFilterApplied(false);
  }


  async function configureHardwareFirmware(deviceId: string) {
    if (!canEnrollDevices || hardwareBusy) return;
    const firmwareVersion = (deviceFirmwareInputs[deviceId] ?? '').trim();
    if (!firmwareVersion) return;
    setHardwareBusy(true);
    setHardwareError('');
    setHardwareNotice('');
    try {
      const result = await api('/access/devices/' + encodeURIComponent(deviceId) + '/firmware', undefined, {
        method: 'PATCH', body: JSON.stringify({ firmwareVersion }),
      });
      if (!result || result.firmwareVersion !== firmwareVersion) {
        setHardwareError('Não foi possível confirmar a versão do firmware.');
        return;
      }
      setHardwareNotice('Firmware registrado. A homologação anterior foi invalidada quando houve alteração.');
      setDeviceFirmwareInputs((current) => ({ ...current, [deviceId]: '' }));
      try { await onUpdated(); } catch {
        setHardwareError('Firmware registrado, mas o inventário não atualizou.');
      }
    } catch (reason) {
      setHardwareError(failure(reason));
    } finally {
      setHardwareBusy(false);
    }
  }

  async function provisionHardwareDevice(deviceId: string) {
    if (!canEnrollDevices || hardwareBusy) return;
    setHardwareBusy(true);
    setHardwareError('');
    setOneTimeDeviceToken(null);
    try {
      const response = await api('/access/devices/' + encodeURIComponent(deviceId) + '/provision', undefined, { method: 'POST' });
      if (!response?.deviceToken) {
        setHardwareError('O servidor não confirmou o provisionamento do dispositivo.');
        return;
      }
      setOneTimeDeviceToken({ id: deviceId, token: response.deviceToken });
      setHardwareNotice('Token de instalação emitido. Ele será exibido apenas nesta sessão.');
      try { await onUpdated(); } catch {
        setHardwareError('Token emitido, mas a lista não atualizou. Não repita o provisionamento sem conferir.');
      }
    } catch (reason) {
      const status = reason instanceof Error ? (reason as Error & { status?: number }).status : undefined;
      setHardwareError(status === 403 ? 'Reautenticação administrativa do proprietário obrigatória.' : failure(reason));
    } finally {
      setHardwareBusy(false);
    }
  }

  async function enrollHardware() {
    if (!canEnrollDevices || hardwareBusy || !hardwareName.trim() || !hardwareModel.trim()) return;
    setHardwareBusy(true);
    setHardwareError('');
    setHardwareNotice('');
    try {
      const result = await api('/access/devices', undefined, {
        method: 'POST',
        body: JSON.stringify({
          name: hardwareName.trim(),
          model: hardwareModel.trim(),
          manufacturer: hardwareManufacturer,
          type: hardwareType,
        }),
      });
      if (!result?.id || result.active !== false) {
        setHardwareError('O dispositivo não foi confirmado como inativo. Atualize a lista antes de repetir.');
        return;
      }
      setHardwareName('');
      setHardwareModel('');
      setHardwareNotice('Dispositivo cadastrado em estado inativo. A liberação física requer instalação e homologação do conector.');
      try { await onUpdated(); } catch {
        setHardwareError('Cadastro confirmado, mas a listagem não atualizou. Atualize antes de repetir.');
      }
    } catch (reason) {
      const status = reason instanceof Error ? (reason as Error & { status?: number }).status : undefined;
      setHardwareError(status === 403 ? 'Ação restrita ao proprietário com reautenticação administrativa ativa.' : failure(reason));
    } finally {
      setHardwareBusy(false);
    }
  }
  return <View>
    {canOperateTerminal ? <ReceptionAccessTerminal students={students} /> : null}
    <GlowCard style={styles.card}>
      <Text style={styles.title}>Central de acessos</Text>
      <Text style={styles.muted}>Credenciais, decisões e dispositivos da academia autenticada. A autorização de entrada física é sempre decidida pelo backend/dispositivo autorizado.</Text>
      <View style={styles.kpis}>
        <View style={styles.kpi}><Text style={styles.kpiValue}>{credentials.filter((c) => c.status === 'ACTIVE').length}</Text><Text style={styles.muted}>Credenciais ativas</Text></View>
        <View style={styles.kpi}><Text style={styles.kpiValue}>{allowedCount}</Text><Text style={styles.muted}>Autorizações permitidas (não comprovam passagem)</Text></View>
        <View style={styles.kpi}><Text style={styles.kpiValue}>{deniedCount}</Text><Text style={styles.muted}>Entradas negadas (histórico recebido)</Text></View>
      </View>
      {allowedCount + deniedCount > 0 ? <View testID="access-decision-rate" accessibilityRole="progressbar"
        accessibilityLabel={`Decisões recebidas: ${allowedCount} permitidas e ${deniedCount} negadas`} style={styles.rateTrack}>
        <View style={[styles.rateAllowed, { flex: allowedCount }]} />
        <View style={[styles.rateDenied, { flex: deniedCount }]} />
      </View> : null}
    </GlowCard>
    <GlowCard style={styles.card}>
      <Text style={styles.title}>Emitir credencial de aluno</Text>
      <Text style={styles.muted}>Credencial QR: o token só pode ser visualizado uma vez. Ele não será gravado no navegador e a academia não decide permissões de acesso pela interface.</Text>
      <TextInput accessibilityLabel="Buscar aluno" testID="access-student-search" value={studentSearch}
        onChangeText={setStudentSearch} style={styles.input} placeholder="Buscar aluno" placeholderTextColor="#8395ab" />
      <View style={styles.actions}>
        {studentMatches.map((student) => <Action key={student.id} testID={'access-student-' + student.id}
          secondary={studentId !== student.id} label={(student.name ?? student.user?.name ?? 'Aluno') + (studentId === student.id ? ' ✓' : '')}
          onPress={() => setStudentId(student.id)} disabled={busy} />)}
      </View>
      {!students.length ? <Text style={styles.muted}>Nenhum aluno disponível nesta academia.</Text> : null}
      <Text style={styles.label}>Validade da credencial (opcional, AAAA-MM-DD)</Text>
      <TextInput accessibilityLabel="Expiração da credencial" testID="access-expiry" value={expiresAt}
        onChangeText={setExpiresAt} style={styles.input} placeholder="AAAA-MM-DD" placeholderTextColor="#8395ab" />
      <Action testID="access-credential-create" label={busy ? 'Emitindo…' : 'Emitir credencial QR'} disabled={!studentId || busy}
        onPress={() => { void issue(); }} />
      {oneTime?.qrToken ? <View style={styles.secret} testID="access-one-time-credential">
        <Text style={styles.warning}>Código de acesso confidencial — exibição única</Text>
        <Text selectable style={styles.secretText}>{oneTime.qrToken}</Text>
        <Action secondary testID="access-hide-token" label="Ocultar definitivamente" onPress={() => setOneTime(null)} />
      </View> : null}
      {notice ? <Text style={styles.success}>{notice}</Text> : null}
      {error ? <Text testID="access-error" style={styles.error}>{error}</Text> : null}
    </GlowCard>
    <GlowCard style={styles.card}>
      <Text style={styles.title}>Credenciais dos alunos</Text>
      <View style={styles.actions}>
        <Action testID="access-credentials-all" chip label="Todas" secondary={status !== 'ALL'} onPress={() => setStatus('ALL')} />
        <Action testID="access-credentials-active" chip label="Ativas" secondary={status !== 'ACTIVE'} onPress={() => setStatus('ACTIVE')} />
        <Action testID="access-credentials-inactive" chip label="Inativas/expiradas" secondary={status !== 'INACTIVE'} onPress={() => setStatus('INACTIVE')} />
      </View>
      {displayedCredentials.slice(0, 100).map((credential) => <View key={credential.id} style={styles.entry}>
        <Text style={styles.entryTitle}>{credential.student?.user?.name ?? 'Aluno'}</Text>
        <Text style={styles.muted}>{credential.type === 'QR_CODE' ? 'Código QR' : credential.type ?? 'Credencial'} · {credential.status === 'ACTIVE' ? 'Ativa' : credential.status === 'EXPIRED' ? 'Expirada' : 'Inativa'} · Validade: {formattedDate(credential.expiresAt)}</Text>
        {credential.active && credential.status === 'ACTIVE' ? pendingRevoke === credential.id ? <View style={styles.actions}>
          <Text style={styles.warning}>Confirma a revogação desta credencial?</Text>
          <Action testID={'access-revoke-confirm-' + credential.id} label="Confirmar revogação"
            disabled={busy} onPress={() => { void revoke(credential.id); }} />
          <Action secondary label="Cancelar" disabled={busy} onPress={() => setPendingRevoke('')} />
        </View> : <Action secondary testID={'access-revoke-' + credential.id} label="Revogar credencial"
          disabled={busy} onPress={() => setPendingRevoke(credential.id)} /> : null}
      </View>)}
      {!displayedCredentials.length ? <Text style={styles.muted}>Nenhuma credencial com este filtro.</Text> : null}
      {displayedCredentials.length > 100 ? <Text style={styles.muted}>Exibindo as primeiras 100 credenciais. Refine o filtro ou consulte o histórico.</Text> : null}
    </GlowCard>
    <GlowCard style={styles.card}>
      <Text style={styles.title}>Histórico de acessos</Text>
      <Text style={styles.muted}>Entradas e recusas registradas pelo sistema. Filtre por decisão ou período; a API mantém o isolamento por academia.</Text>
      <View style={styles.actions}>
        <Action label="Todos" chip secondary={decision !== 'ALL'} onPress={() => setDecision('ALL')} />
        <Action label="Permitidos" chip secondary={decision !== 'true'} onPress={() => setDecision('true')} />
        <Action label="Negados" chip secondary={decision !== 'false'} onPress={() => setDecision('false')} />
      </View>
      <View style={styles.actions}>
        <View style={styles.field}><Text style={styles.label}>De (AAAA-MM-DD)</Text>
          <TextInput testID="access-events-from" style={styles.input} value={from} onChangeText={setFrom} placeholderTextColor="#8395ab" placeholder="2026-10-01" /></View>
        <View style={styles.field}><Text style={styles.label}>Até (AAAA-MM-DD)</Text>
          <TextInput testID="access-events-to" style={styles.input} value={to} onChangeText={setTo} placeholderTextColor="#8395ab" placeholder="2026-10-31" /></View>
      </View>
      <View style={styles.actions}>
        <Action testID="access-events-filter" label="Aplicar filtros" disabled={loadingEvents} onPress={() => { void consultEvents(); }} />
        <Action secondary testID="access-events-clear" label="Limpar" disabled={loadingEvents} onPress={resetFilters} />
      </View>
      {loadingEvents ? <ActivityIndicator color="#2BF47A" /> : null}
      {eventError ? <Text testID="access-events-error" style={styles.error}>{eventError}</Text> : null}
      {eventFilterApplied ? <Text style={styles.muted}>Consulta filtrada · até 200 eventos recentes por consulta</Text> : null}
      {!loadingEvents && !eventError && shownEvents.length ? <View testID="access-hourly-chart">
        <IronBarChart bars={hourlyAccessBars(shownEvents)} showAverage={false} height={180}
          accessibilityLabel="Decisões de acesso por hora do dia"
          emptyMessage="Eventos sem horário registrado."
          legend={[{ label: 'Permitidas', color: chartColors.primary }, { label: 'Negadas', color: chartColors.danger }]} />
      </View> : null}
      {shownEvents.slice(0, 80).map((event) => <View key={event.id} testID={'access-event-' + event.id} style={styles.entry}>
        <Text style={[styles.entryTitle, event.allowed ? styles.allowed : styles.denied]}>{event.allowed ? 'Entrada permitida' : 'Entrada negada'}</Text>
        <Text style={styles.muted}>{event.student?.user?.name ?? 'Aluno não identificado'} · {event.device?.name ?? 'Dispositivo não identificado'} · {formattedDate(event.occurredAt)}</Text>
        {!event.allowed && event.denialReason ? <Text style={styles.warning}>Motivo: {event.denialReason}</Text> : null}
      </View>)}
      {!loadingEvents && !eventError && !shownEvents.length ? <Text style={styles.muted}>Nenhum evento registrado com os filtros atuais.</Text> : null}
      {shownEvents.length > 80 ? <Text style={styles.muted}>Exibindo os primeiros 80 eventos mais recentes.</Text> : null}
    </GlowCard>
    <GlowCard style={styles.card}>
      <Text style={styles.title}>Passagens físicas</Text>
      <Text style={styles.muted}>Separadas das decisões de QR Code. Apenas giro confirmado comprova passagem; comando aceito não equivale à entrada.</Text>
      {physicalAttempts.slice(0, 60).map((item) => <View key={item.id} testID={'access-physical-'+item.id} style={styles.entry}>
        <Text style={styles.entryTitle}>{
          item.state === 'PASSAGE_CONFIRMED' ? 'Passagem confirmada'
          : item.state === 'RELEASE_UNCERTAIN' ? 'Liberação incerta — verificar equipamento'
          : item.state === 'COMMAND_ACCEPTED' ? 'Aguardando confirmação de giro'
          : item.state === 'PASSAGE_NOT_CONFIRMED' ? 'Giro não realizado'
          : item.state === 'DENIED' ? 'Acesso físico negado'
          : item.state === 'EXPIRED' ? 'Autorização expirada'
          : 'Solicitação em processamento'
        }</Text>
        <Text style={styles.muted}>{item.manufacturer ?? 'Fabricante'} · {item.direction === 'ENTRY' ? 'Entrada' : 'Saída'} · {formattedDate(item.createdAt)}</Text>
        {item.state === 'DENIED' && item.denialReason ? <Text style={styles.warning}>Motivo: {item.denialReason}</Text> : null}
      </View>)}
      {!physicalAttempts.length ? <Text style={styles.muted}>Nenhuma passagem física registrada.</Text> : null}
    </GlowCard>
    {canManageDevices ? <GlowCard style={styles.card}>
      <Text style={styles.title}>Dispositivos de acesso</Text>
      <Text style={styles.muted}>Inventário de dispositivos configurados. Sincronização não comprova integração física homologada. Tokens e chaves não são exibidos.</Text>
      {canEnrollDevices ? <View testID="access-hardware-enrollment" style={styles.entry}>
        <Text style={styles.entryTitle}>Cadastrar catraca</Text>
        <Text style={styles.muted}>O cadastro não ativa uma catraca. A ativação exige conector homologado e reautenticação administrativa.</Text>
        <View style={styles.actions}>
          {([
            ['CONTROL_ID', 'Control iD'],
            ['TOPDATA', 'Topdata'],
            ['HENRY', 'Henry'],
            ['DIMEP', 'DIMEP'],
          ] as const).map(([code, label]) => <Action
            key={code} testID={'access-hardware-brand-' + code}
            label={label}
            secondary={hardwareManufacturer !== code}
            disabled={hardwareBusy}
            onPress={() => setHardwareManufacturer(code)}
          />)}
        </View>
        <Text style={styles.label}>Leitor/identificação</Text>
        <View style={styles.actions}>
          {([
            ['QR_CODE', 'QR Code'],
            ['BIOMETRIC', 'Digital'],
            ['FACIAL', 'Facial'],
            ['TAG', 'Cartão/Tag'],
          ] as const).map(([code, label]) => <Action
            key={code} testID={'access-hardware-type-' + code}
            label={label} secondary={hardwareType !== code}
            disabled={hardwareBusy}
            onPress={() => setHardwareType(code)}
          />)}
        </View>
        <TextInput
          testID="access-hardware-name" accessibilityLabel="Nome da catraca"
          style={styles.input} value={hardwareName} onChangeText={setHardwareName}
          placeholder="Ex.: Entrada principal" placeholderTextColor="#8395ab"
        />
        <TextInput
          testID="access-hardware-model" accessibilityLabel="Modelo da catraca"
          style={styles.input} value={hardwareModel} onChangeText={setHardwareModel}
          placeholder="Ex.: iDBlock Next / Fit 4" placeholderTextColor="#8395ab"
        />
        <Action testID="access-hardware-create" label={hardwareBusy ? 'Cadastrando…' : 'Cadastrar dispositivo inativo'}
          disabled={hardwareBusy || !hardwareName.trim() || !hardwareModel.trim()}
          onPress={() => { void enrollHardware(); }} />
        {hardwareNotice ? <Text style={styles.success}>{hardwareNotice}</Text> : null}
        {hardwareError ? <Text testID="access-hardware-error" style={styles.error}>{hardwareError}</Text> : null}
      </View> : null}
      {devices.map((device) => <View key={device.id} testID={'access-device-' + device.id} style={styles.entry}>
        <Text style={styles.entryTitle}>{device.name ?? 'Dispositivo'}</Text>
        <Text style={styles.muted}>Fabricante: {device.manufacturer ?? 'Não informado'} · Modelo: {device.model ?? 'Não informado'} · Tipo: {device.type ?? 'Não informado'} · Protocolo: {device.protocol ?? 'Não informado'} · {device.active ? 'Ativo' : 'Inativo'}</Text>
        <Text style={styles.muted}>Homologação: {device.certificationStatus === 'PRODUCTION_HOMOLOGATED' && device.certificationRef
          ? 'Homologado para este dispositivo'
          : 'Pendente de homologação externa — acesso físico desativado'}</Text>
        <Text style={styles.muted}>Firmware: {device.firmwareVersion ?? 'Não configurado'}</Text>
        {canEnrollDevices && device.active !== true ? <View style={styles.actions}>
          <TextInput
            testID={'access-hardware-firmware-' + device.id}
            accessibilityLabel={'Firmware do dispositivo ' + (device.name ?? device.id)}
            style={styles.input}
            value={deviceFirmwareInputs[device.id] ?? ''}
            onChangeText={(value) => setDeviceFirmwareInputs((current) => ({ ...current, [device.id]: value }))}
            placeholder="Versão exata do firmware" placeholderTextColor="#8395ab"
          />
          <Action secondary testID={'access-hardware-save-firmware-' + device.id}
            label="Salvar firmware" disabled={hardwareBusy || !(deviceFirmwareInputs[device.id] ?? '').trim()}
            onPress={() => { void configureHardwareFirmware(device.id); }} />
        </View> : null}
        <Text style={styles.muted}>Última sincronização: {formattedDate(device.lastSyncAt)}</Text>
        {canEnrollDevices && device.active !== true ? <Action
          testID={'access-hardware-provision-' + device.id}
          label="Gerar token de instalação"
          secondary disabled={hardwareBusy}
          onPress={() => { void provisionHardwareDevice(device.id); }}
        /> : null}
        {canEnrollDevices && oneTimeDeviceToken?.id === device.id ? <View testID="access-hardware-one-time-token" style={styles.secret}>
          <Text style={styles.warning}>Token confidencial — exibição única. Entregue somente ao instalador autorizado.</Text>
          <Text selectable style={styles.secretText}>{oneTimeDeviceToken.token}</Text>
          <Action secondary label="Ocultar token" testID="access-hardware-hide-token" onPress={() => setOneTimeDeviceToken(null)} />
        </View> : null}
      </View>)}
      {!devices.length ? <Text style={styles.muted}>Nenhum dispositivo cadastrado. Para configurar dispositivos, utilize uma integração de acesso homologada ou o cadastro autorizado acima.</Text> : null}
    </GlowCard> : null}
  </View>;
}

const styles = StyleSheet.create({
  chipSelected: { backgroundColor: 'rgba(43, 244, 122, 0.12)', borderColor: '#2BF47A' },
  chipSelectedText: { color: '#2BF47A' },
  rateTrack: { flexDirection: 'row', height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: chartColors.track, marginTop: 4 },
  rateAllowed: { backgroundColor: chartColors.primary },
  rateDenied: { backgroundColor: chartColors.danger },
  card: { padding: 16, marginBottom: 12, gap: 10 },
  title: { color: '#F1F5F9', fontSize: 18, fontWeight: '800' },
  muted: { color: '#aebdd1', fontSize: 12, lineHeight: 18 },
  label: { color: '#94A3B8', fontWeight: '700', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexGrow: 1, flexBasis: 150, backgroundColor: '#121d29', borderRadius: 10, padding: 12, gap: 4 },
  kpiValue: { color: '#2BF47A', fontSize: 24, fontWeight: '900' },
  button: { minHeight: 44, justifyContent: 'center', backgroundColor: '#2BF47A', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 9, alignSelf: 'flex-start' },
  buttonText: { color: '#04140b', fontWeight: '800', fontSize: 12 },
  secondary: { backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)' },
  secondaryText: { color: '#dce9fa' },
  disabled: { opacity: 0.4 },
  input: { backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', color: '#f8fafc', borderRadius: 9, padding: 10, minWidth: 175 },
  field: { flexGrow: 1, flexBasis: 175, gap: 5 },
  entry: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(148, 163, 184, 0.14)', gap: 5 },
  entryTitle: { color: '#eff7ff', fontWeight: '800', fontSize: 14 },
  allowed: { color: '#2BF47A' },
  denied: { color: '#fda4af' },
  warning: { color: '#fbbf84', fontSize: 12 },
  error: { color: '#fca5a5', fontSize: 12 },
  success: { color: '#2BF47A', fontSize: 12 },
  secret: { backgroundColor: '#123024', borderWidth: 1, borderColor: '#2BF47A', borderRadius: 10, padding: 12, gap: 8 },
  secretText: { color: '#e5fff0', fontSize: 12 },
});