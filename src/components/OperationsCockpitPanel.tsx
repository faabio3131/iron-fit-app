import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { GlowCard } from './GlowCard';
import { brlFromMinor } from '../utils/academy-money';
import { chartColors, layout, tabularNums, tokens } from '../design/tokens';
import { IronAreaChart, IronBarChart, IronDonutGauge, IronSparkline, movingAverage } from './charts';

type Summary = {
  students?: { total?: number; active?: number; inactive?: number };
  equipments?: { total?: number };
  workouts?: { total?: number; approved?: number; drafts?: number };
  charges?: { pending?: number; overdue?: number };
  generatedAt?: string;
};
type Attendance = { date: string; count: number };
type Revenue = { date: string; amount: number };
type Birthday = { studentId: string; name: string; nextBirthday?: string; daysUntil?: number };
type CockpitSlot = { id: string; weekday?: number; startTime?: string; endTime?: string; capacity?: number; active?: boolean };
type CockpitWorkout = { id: string; status?: string; createdByAI?: boolean; student?: { user?: { name?: string } }; goal?: string };
type Overdue = { id: string; dueDate?: string; student?: { user?: { name?: string } } };
export type CockpitShortcut = 'students' | 'team' | 'equipment' | 'workouts' | 'schedule' | 'access' | 'financial';
type Props = {
  academyName?: string; operatorName?: string; summary: Summary | null; attendance: Attendance[] | null;
  revenue: Revenue[] | null; overdue: Overdue[] | null; birthdays: Birthday[] | null;
  financialAuthorized: boolean; availableModules: readonly CockpitShortcut[];
  slots?: CockpitSlot[] | null; workouts?: CockpitWorkout[] | null;
  onNavigate: (key: CockpitShortcut) => void; onRefresh: () => void; refreshing: boolean;
};
const shortcuts: { key: CockpitShortcut; label: string; description: string }[] = [
  { key: 'students', label: 'Alunos', description: 'Cadastros e acompanhamento' },
  { key: 'schedule', label: 'Agenda', description: 'Horários e presenças' },
  { key: 'workouts', label: 'Treinos', description: 'Criação e revisão' },
  { key: 'equipment', label: 'Equipamentos', description: 'Inventário da academia' },
  { key: 'team', label: 'Equipe', description: 'Membros e permissões' },
  { key: 'access', label: 'Acessos', description: 'Credenciais e ocorrências' },
  { key: 'financial', label: 'Financeiro', description: 'Cobranças da academia' },
];
function number(value: number | undefined) {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value)
    : '—';
}
function date(value?: string) {
  if (!value) return 'Não informado';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'Não informado' : parsed.toLocaleDateString('pt-BR',
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? { timeZone: 'UTC' } : undefined);
}
function Kpi({ label, value, note, testID, accent, trend }: { label: string; value: number | undefined; note: string; testID?: string; accent?: string; trend?: React.ReactNode }) {
  return <GlowCard style={trend ? [styles.kpi, styles.kpiWide] : styles.kpi} testID={testID}>
    <View style={styles.kpiTop}><Text style={styles.kpiLabel}>{label}</Text>{trend}</View>
    <Text style={[styles.kpiValue, tabularNums, accent ? { color: accent } : null]}>{number(value)}</Text>
    <Text style={styles.kpiNote}>{note}</Text></GlowCard>;
}
function Section({ title, description, children, style, highlighted }: { title: string; description?: string; children: React.ReactNode; style?: ViewStyle; highlighted?: boolean }) {
  return <GlowCard style={[styles.card, style ?? {}]} highlighted={highlighted}><Text style={styles.title}>{title}</Text>
    {description ? <Text style={styles.hint}>{description}</Text> : null}<View style={styles.inner}>{children}</View></GlowCard>;
}
function dayLabel(value: string) {
  return date(value).slice(0, 5);
}
function rate(part: number | undefined, whole: number | undefined): string | null {
  if (typeof part !== 'number' || typeof whole !== 'number' || !Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return `${Math.round((part / whole) * 1000) / 10}`.replace('.', ',') + '%';
}
export function OperationsCockpitPanel({ academyName, operatorName, summary, attendance, revenue,
  overdue, birthdays, slots, workouts, financialAuthorized, availableModules, onNavigate, onRefresh, refreshing }: Props) {
  const checkins = (Array.isArray(attendance) ? attendance : []).filter((item) =>
    typeof item.date === 'string' && typeof item.count === 'number' && Number.isFinite(item.count));
  const upcoming = Array.isArray(birthdays) ? birthdays : [];
  const overdueRows = financialAuthorized && Array.isArray(overdue) ? overdue : [];
  const revenueRows = financialAuthorized && Array.isArray(revenue) ? revenue.filter((row) => typeof row.date === 'string') : [];
  const shortcutsAvailable = shortcuts.filter((item) => availableModules.includes(item.key));
  const agendaSlots = availableModules.includes('schedule') && Array.isArray(slots) ? slots.filter((slot) => slot.active !== false) : [];
  const candidates = availableModules.includes('workouts') && Array.isArray(workouts)
    ? workouts.filter((workout) => workout.createdByAI === true && workout.status === 'PENDING_REVIEW') : [];
  const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const activeRate = rate(summary?.students?.active, summary?.students?.total);
  const revenueValues = revenueRows.map((row) => (typeof row.amount === 'number' && Number.isSafeInteger(row.amount) && row.amount >= 0 ? row.amount : null));
  const checkinValues = checkins.map((row) => row.count);
  return <View testID="dashboard-overview">
    <GlowCard style={styles.hero} highlighted>
      <View style={styles.heroRow}>
        <View style={styles.heroText}>
          <Text style={styles.eyebrow}>PAINEL DE OPERAÇÃO</Text>
          <Text style={styles.heroTitle}>{academyName?.trim() || 'Sua academia'}</Text>
          <Text style={styles.hint}>Visão operacional de {operatorName || 'sua equipe'}</Text>
          <Text style={styles.freshness}>Data de referência: {summary?.generatedAt ? date(summary.generatedAt) : 'Não informada'}</Text>
          <View style={styles.chips}>
            {activeRate ? <Text style={[styles.chip, styles.chipOk, tabularNums]}>{activeRate} da base ativa</Text> : null}
            {financialAuthorized && typeof summary?.charges?.overdue === 'number'
              ? <Text style={[styles.chip, summary.charges.overdue > 0 ? styles.chipBad : styles.chipOk, tabularNums]}>{summary.charges.overdue > 0 ? `${number(summary.charges.overdue)} cobrança(s) vencida(s)` : 'Sem cobranças vencidas'}</Text>
              : null}
            {availableModules.includes('workouts')
              ? <Text style={[styles.chip, candidates.length ? styles.chipWarn : styles.chipOk, tabularNums]}>{candidates.length ? `${candidates.length} treino(s) de IA para revisar` : 'Nenhum treino de IA pendente'}</Text>
              : null}
          </View>
        </View>
        <TouchableOpacity accessibilityRole="button" testID="cockpit-refresh" style={[styles.button, refreshing && styles.disabled]}
          onPress={onRefresh} disabled={refreshing}>
          {refreshing ? <ActivityIndicator color={tokens.onAccent} /> : <Text style={styles.buttonText}>Atualizar painel</Text>}
        </TouchableOpacity>
      </View>
    </GlowCard>
    <Section title="Operação da academia" description="Dados do tenant autenticado. Informações indisponíveis não são contabilizadas como zero.">
      <View style={styles.kpis}>
        <Kpi testID="cockpit-students-total" label="Alunos cadastrados" value={summary?.students?.total} note="Total de matrículas" />
        <Kpi label="Alunos ativos" value={summary?.students?.active} note={activeRate ? `Matrículas ativas · ${activeRate} da base` : 'Matrículas ativas'} accent={tokens.accent} />
        <Kpi label="Equipamentos" value={summary?.equipments?.total} note="Inventário ativo" />
        <Kpi label="Treinos aprovados" value={summary?.workouts?.approved} note="Aprovados ou em execução" />
        <Kpi label="Treinos em elaboração" value={summary?.workouts?.drafts} note="Ainda não aprovados" accent={chartColors.warning} />
        {checkins.length ? <Kpi label="Presenças na semana" value={checkinValues.reduce((a, b) => a + b, 0)} note="Check-ins confirmados em 7 dias"
          trend={<IronSparkline values={checkinValues} accessibilityLabel="Tendência de presenças nos últimos 7 dias" />} /> : null}
        {financialAuthorized && revenueValues.some((v) => v !== null) ? <GlowCard style={[styles.kpi, styles.kpiWide]}>
          <View style={styles.kpiTop}><Text style={styles.kpiLabel}>Recebido em 30 dias</Text>
            <IronSparkline values={movingAverage(revenueValues, 7)} accessibilityLabel="Tendência de recebimentos nos últimos 30 dias" /></View>
          <Text style={[styles.kpiValue, styles.kpiMoney, tabularNums]}>{brlFromMinor(revenueValues.reduce<number>((a, b) => a + (b ?? 0), 0))}</Text>
          <Text style={styles.kpiNote}>Recebimentos confirmados da academia</Text>
        </GlowCard> : null}
      </View>
    </Section>
    <View style={styles.grid}>
      {financialAuthorized ? <Section style={styles.wide} title="Recebimentos — últimos 30 dias" description="Recebimentos da academia em reais, convertidos dos centavos registrados pelo backend; não representam billing da FM.">
        <IronAreaChart
          testID="cockpit-revenue-chart"
          points={revenueRows.map((row, index) => ({ label: dayLabel(row.date), value: revenueValues[index] }))}
          formatValue={brlFromMinor}
          formatAxis={(value) => compactBrl(value)}
          movingAverageWindow={7}
          movingAverageLabel="Média móvel 7 dias"
          seriesLabel="Total recebido no período"
          accessibilityLabel="Recebimentos diários da academia nos últimos 30 dias"
          emptyMessage="Não há movimentações no período consultado."
        />
        {revenueRows.length ? <View style={styles.recordList}>
          <Text style={styles.subtitle}>Últimos recebimentos</Text>
          {revenueRows.slice(-5).reverse().map((row) => <View key={row.date} style={styles.record}>
            <Text style={styles.recordName}>{date(row.date)}</Text>
            <Text style={[styles.hint, tabularNums]}>Valor recebido: {brlFromMinor(row.amount)}</Text>
          </View>)}
        </View> : null}
      </Section> : null}
      <Section style={financialAuthorized ? styles.narrowCol : styles.wide} title="Presenças nos últimos 7 dias" description="Check-ins confirmados, não apenas agendamentos.">
        <View testID="cockpit-attendance-chart">
          <IronBarChart
            bars={checkins.map((point) => ({ label: dayLabel(point.date), value: point.count }))}
            formatValue={number}
            averageLabel="Média diária"
            legend={checkins.length ? [{ label: 'Total na semana', color: chartColors.primary, value: number(checkinValues.reduce((a, b) => a + b, 0)) }] : undefined}
            accessibilityLabel="Check-ins confirmados por dia"
            emptyMessage="Ainda não há dados para este período."
          />
        </View>
      </Section>
    </View>
    <View style={styles.grid}>
      <Section style={styles.third} title="Composição da base" description="Alunos ativos × inativos.">
        <IronDonutGauge
          slices={[
            { key: 'active', label: 'Ativos', value: summary?.students?.active, color: chartColors.primary, display: number(summary?.students?.active) },
            { key: 'inactive', label: 'Inativos', value: summary?.students?.inactive, color: chartColors.danger, display: number(summary?.students?.inactive) },
          ]}
          centerValue={activeRate ?? undefined}
          centerLabel="ativos"
          accessibilityLabel="Composição da base de alunos"
          emptyMessage="Composição da base não informada."
        />
      </Section>
      <Section style={styles.third} title="Pipeline de treinos" description="Aprovados × em elaboração.">
        <IronDonutGauge
          slices={[
            { key: 'approved', label: 'Aprovados', value: summary?.workouts?.approved, color: chartColors.primary, display: number(summary?.workouts?.approved) },
            { key: 'drafts', label: 'Em elaboração', value: summary?.workouts?.drafts, color: chartColors.warning, display: number(summary?.workouts?.drafts) },
          ]}
          centerValue={typeof summary?.workouts?.approved === 'number' ? number(summary.workouts.approved) : undefined}
          centerLabel="aprovados"
          accessibilityLabel="Situação dos treinos"
          emptyMessage="Situação dos treinos não informada."
        />
      </Section>
      {availableModules.includes('workouts') ? <Section style={styles.third} title="IRON Intelligence" description="Candidatos consultivos: a IA não aprova nem ativa treinos.">
        {candidates.length ? candidates.slice(0, 6).map((workout) => <View key={workout.id} style={styles.record}>
          <Text style={styles.recordName}>{workout.student?.user?.name ?? workout.goal ?? 'Treino candidato'}</Text>
          <Text style={[styles.pill, styles.pillWarn]}>Aguardando revisão humana</Text>
        </View>) : <Text style={styles.hint}>Nenhum candidato aguardando revisão.</Text>}
        <TouchableOpacity accessibilityRole="button" testID="cockpit-workouts-open" style={styles.button} onPress={() => onNavigate('workouts')}>
          <Text style={styles.buttonText}>Revisar treinos</Text>
        </TouchableOpacity>
      </Section> : null}
    </View>
    <View style={styles.grid}>
      <Section style={styles.half} title="Alertas operacionais" description="Pendências não financeiras baseadas nas atividades autorizadas.">
        <Text style={styles.hint}>{availableModules.includes('workouts')
          ? `Treinos de IA aguardando revisão profissional: ${candidates.length}`
          : 'Alertas de treinos indisponíveis para este perfil.'}</Text>
      </Section>
      <Section style={styles.half} title="Próximos aniversários" description="Alunos ativos com aniversário nos próximos 30 dias.">
        {upcoming.length ? upcoming.slice(0, 10).map((birthday) => <View key={birthday.studentId} style={styles.record}>
          <Text style={styles.recordName}>{birthday.name || 'Aluno'}</Text>
          <Text style={styles.hint}>{typeof birthday.daysUntil === 'number'
            ? birthday.daysUntil === 0 ? 'Hoje' : 'Em ' + birthday.daysUntil + ' dia(s)'
            : date(birthday.nextBirthday)}</Text>
        </View>) : <Text style={styles.hint}>Nenhum aniversário próximo.</Text>}
      </Section>
    </View>
    {availableModules.includes('schedule') ? <Section title="Agenda operacional" description="Horários da academia conforme calendário canônico.">
      {agendaSlots.length ? agendaSlots.slice(0, 8).map((slot) => <View key={slot.id} style={styles.record}>
        <Text style={styles.recordName}>{typeof slot.weekday === 'number' && dayNames[slot.weekday] ? dayNames[slot.weekday] : 'Dia não informado'} · {slot.startTime ?? '—'}–{slot.endTime ?? '—'}</Text>
        <Text style={[styles.hint, tabularNums]}>{typeof slot.capacity === 'number' ? `Capacidade: ${slot.capacity}` : 'Capacidade não informada'}</Text>
      </View>) : <Text style={styles.hint}>Nenhum horário ativo retornado.</Text>}
      <TouchableOpacity accessibilityRole="button" testID="cockpit-agenda-open" style={styles.button} onPress={() => onNavigate('schedule')}>
        <Text style={styles.buttonText}>Abrir agenda</Text>
      </TouchableOpacity>
    </Section> : null}
    {financialAuthorized ? <Section title="Cobranças da academia" description="Somente proprietário ou superadministrador com reautenticação ativa. Financeiro academia → aluno, separado do billing FM → academia.">
      <View style={styles.kpis}>
        <Kpi testID="cockpit-financial-pending" label="Cobranças pendentes" value={summary?.charges?.pending} note="Aguardando pagamento" accent={chartColors.warning} />
        <Kpi label="Cobranças vencidas" value={summary?.charges?.overdue} note="Prazo ultrapassado" accent={chartColors.danger} />
      </View>
      {overdueRows.length ? <View style={styles.recordList}>
        <Text style={styles.subtitle}>Vencimentos prioritários</Text>
        {overdueRows.slice(0, 8).map((row) => <View key={row.id} style={styles.record}>
          <Text style={styles.recordName}>{row.student?.user?.name ?? 'Aluno'}</Text>
          <Text style={[styles.pill, styles.pillBad]}>Vencimento: {date(row.dueDate)}</Text>
        </View>)}
      </View> : <Text style={styles.hint}>Nenhuma cobrança vencida retornada pela consulta.</Text>}
    </Section> : null}
    {shortcutsAvailable.length ? <Section title="Acesso rápido" description="Atalhos apenas para módulos permitidos ao seu perfil e plano.">
      <View style={styles.shortcuts}>
        {shortcutsAvailable.map((item) => <GlowCard key={item.key} accessibilityRole="button"
          testID={'cockpit-shortcut-' + item.key} onPress={() => onNavigate(item.key)} style={styles.shortcut}>
          <Text style={styles.shortcutTitle}>{item.label}</Text>
          <Text style={styles.hint}>{item.description}</Text>
        </GlowCard>)}
      </View>
    </Section> : null}
  </View>;
}
function compactBrl(minor: number): string {
  const reais = minor / 100;
  if (reais >= 1000) return `R$ ${(reais / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(reais).toLocaleString('pt-BR')}`;
}
const styles = StyleSheet.create({
  hero: { padding: 22, marginBottom: 16 },
  heroRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroText: { flexGrow: 1, flexBasis: 220, gap: 6 },
  eyebrow: { color: tokens.accent, letterSpacing: 1.6, fontSize: 12, fontWeight: '800' },
  heroTitle: { color: tokens.text, fontWeight: '900', fontSize: 24, letterSpacing: -0.4 },
  freshness: { color: tokens.textMuted, fontSize: 13, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  chipOk: { color: tokens.accent, backgroundColor: tokens.accentSoft, borderColor: 'rgba(43, 244, 122, 0.3)' },
  chipWarn: { color: chartColors.warning, backgroundColor: 'rgba(251, 191, 36, 0.12)', borderColor: 'rgba(251, 191, 36, 0.3)' },
  chipBad: { color: chartColors.danger, backgroundColor: 'rgba(248, 113, 113, 0.12)', borderColor: 'rgba(248, 113, 113, 0.3)' },
  hint: { color: tokens.textMuted, fontSize: 13, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 0 },
  wide: { flexGrow: 2, flexShrink: 1, flexBasis: 520, minWidth: 0 },
  narrowCol: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0 },
  third: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0 },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 380, minWidth: 0 },
  card: { padding: 18, marginBottom: 12 }, inner: { marginTop: 12, gap: 8 },
  title: { color: tokens.text, fontSize: 15, fontWeight: '800' },
  subtitle: { color: tokens.text, fontSize: 13, fontWeight: '800', marginTop: 10 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpi: { padding: 16, flexGrow: 1, flexShrink: 1, flexBasis: 140, minWidth: 128, gap: 4, backgroundColor: tokens.surfaceAlt },
  kpiWide: { flexBasis: 300 },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 30 },
  kpiLabel: { color: tokens.textMuted, fontWeight: '600', fontSize: 12, flexShrink: 1 },
  kpiValue: { color: tokens.text, fontWeight: '900', fontSize: 28, letterSpacing: -0.8 },
  kpiMoney: { fontSize: 22 },
  kpiNote: { color: tokens.textDim, fontSize: 12, lineHeight: 18 },
  recordList: { gap: 4 },
  record: { paddingVertical: 10, borderBottomColor: tokens.border, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  recordName: { color: tokens.text, fontWeight: '700', fontSize: 13 },
  pill: { fontSize: 11, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  pillWarn: { color: chartColors.warning, backgroundColor: 'rgba(251, 191, 36, 0.12)', borderColor: 'rgba(251, 191, 36, 0.3)' },
  pillBad: { color: chartColors.danger, backgroundColor: 'rgba(248, 113, 113, 0.12)', borderColor: 'rgba(248, 113, 113, 0.3)' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { minWidth: 158, flexBasis: 185, flexGrow: 1, padding: 14, gap: 4, backgroundColor: tokens.surfaceAlt },
  shortcutTitle: { color: tokens.accent, fontWeight: '800', fontSize: 13 },
  button: { minHeight: 44, maxWidth: '100%', justifyContent: 'center', backgroundColor: tokens.accent, paddingHorizontal: 16, paddingVertical: 12, borderRadius: layout.radii.button, alignSelf: 'flex-start' },
  buttonText: { color: tokens.onAccent, fontWeight: '800', fontSize: 13 },
  disabled: { opacity: 0.5 },
});
