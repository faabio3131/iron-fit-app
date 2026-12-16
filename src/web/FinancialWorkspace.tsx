import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ReceptionDeskAdmin } from './ReceptionDesk';
import { AcademyFinanceOverview } from '../components/AcademyFinanceOverview';
import { AcademyChargesPanel } from '../components/AcademyChargesPanel';
import { GlowCard } from '../components/GlowCard';
import { tokens, layout } from '../design/tokens';
import { brlFromMinor, brlToMinor, positiveBrlToMinor } from '../utils/academy-money';
import { api } from '../services/api';

// Single live academy-finance workspace. The older, unmounted UI duplicated
// money parsing and could not enforce the real receipt/provider workflows.
function financialDateIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const candidate = value.trim() + 'T00:00:00.000Z';
  const parsed = new Date(candidate);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString() !== candidate ? null : candidate;
}
function Field({ label, value, onChangeText, secureTextEntry, numeric, testID }: { label: string; value: string; onChangeText: (value: string) => void; secureTextEntry?: boolean; numeric?: boolean; testID?: string }) {
  return <View style={styles.fieldWrap}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} testID={testID} style={styles.input} value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry} keyboardType={numeric ? 'numeric' : 'default'} placeholderTextColor="#64748b" /></View>;
}
function Button({ label, onPress, disabled, secondary, testID }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; testID?: string }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} testID={testID} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]} onPress={onPress} disabled={disabled}><Text style={[styles.buttonText, !secondary && styles.buttonTextOnAccent]}>{label}</Text></TouchableOpacity>;
}
function Section({ title, children, subtitle }: { title: string; children: React.ReactNode; subtitle?: string }) {
  return (
    <GlowCard style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      <View style={styles.sectionBody}>{children}</View>
    </GlowCard>
  );
}
const ACCOUNT_TYPES = [
  { id: 'CASH', name: 'Caixa (dinheiro)' },
  { id: 'BANK', name: 'Conta bancária' },
  { id: 'DIGITAL', name: 'Carteira digital / maquininha' },
];
function accountTypeLabel(type?: string | null) {
  return ACCOUNT_TYPES.find((option) => option.id === type)?.name ?? (type ? type : 'Tipo não informado');
}
function Chips({ rows, selected, onSelect }: { rows: any[]; selected: string; onSelect: (id: string) => void }) {
  return <View style={styles.chips}>{rows.map((row) => <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: selected === row.id }} key={row.id} style={[styles.chip, selected === row.id && styles.chipActive]} onPress={() => onSelect(row.id)}><Text style={[styles.chipText, selected === row.id && styles.chipTextActive]}>{row.name ?? row.user?.name ?? row.id}</Text></TouchableOpacity>)}</View>;
}


function studentLabel(row: any, students: any[]) {
  return row.student?.user?.name ?? row.student?.name ??
    students.find(student => student.id === row.studentId)?.user?.name ??
    students.find(student => student.id === row.studentId)?.name ?? 'Aluno';
}
function financeStatus(value: string) {
  const labels: Record<string,string> = { ACTIVE:'Ativo', TRIALING:'Em avaliação', PAST_DUE:'Em atraso', PAUSED:'Pausado',
    CANCELED:'Cancelado', PAID:'Pago', PLANNED:'Planejado', PENDING:'Pendente', FAILED:'Falhou', REFUNDED:'Estornado', EXPIRED:'Expirado' };
  return labels[value] ?? 'Situação não informada';
}
function financeDate(value: unknown) {
  if (typeof value !== 'string') return 'Não informada';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('pt-BR', {timeZone:'UTC'}).format(date) : 'Não informada';
}

export function FinancialWorkspace({ students, accounts, charges, subscriptions, transactions, saving, canManageReception, mutate, onUpdated }: {
  students: any[];
  accounts: any[];
  charges: any[];
  subscriptions: any[];
  transactions: any[];
  saving: boolean;
  canManageReception: boolean;
  mutate: (operation: () => Promise<unknown>, reset?: () => void) => Promise<void>;
  onUpdated: () => Promise<void>;
}) {
  const [selectedFinancialStudent, setSelectedFinancialStudent] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [account, setAccount] = useState({ name: '', type: 'CASH', initialBalance: '0' });
  const [studentPlan, setStudentPlan] = useState({ planName: '', amount: '', nextBillingAt: '' });
  const [charge, setCharge] = useState({ amount: '', dueDate: '', paymentMethod: '' });
  const [historySearch, setHistorySearch] = useState('');
  const [historyAccount, setHistoryAccount] = useState('');
  const [planSearch, setPlanSearch] = useState('');
    // The IRON finance API stores integer minor units (centavos). The user
    // enters reais; only the exact parser result is submitted to the backend.
    const initialMinor = brlToMinor(account.initialBalance);
    const subscriptionMinor = positiveBrlToMinor(studentPlan.amount);
    const chargeMinor = positiveBrlToMinor(charge.amount);
    const subscriptionDate = studentPlan.nextBillingAt.trim()
      ? financialDateIso(studentPlan.nextBillingAt) : undefined;
    const dueDate = financialDateIso(charge.dueDate);
    const accountValid = !!account.name.trim() && initialMinor !== null;
    const subscriptionValid = !!selectedFinancialStudent && !!studentPlan.planName.trim() &&
      subscriptionMinor !== null && (!studentPlan.nextBillingAt.trim() || !!subscriptionDate);
    const chargeValid = !!selectedFinancialStudent && chargeMinor !== null && !!dueDate;
    return <View testID="financial-workspace">
      <AcademyFinanceOverview charges={charges} accounts={accounts} />
      {canManageReception ? <ReceptionDeskAdmin accounts={accounts} /> : null}
      <Section title="Contas financeiras" subtitle="Caixa e contas pertencem somente à academia; cobrança da FM Tecnologia é gerida no FM Command.">
        <View style={styles.form}>
          <Field testID="finance-account-name" label="Nome da conta" value={account.name}
            onChangeText={(name) => setAccount((current) => ({ ...current, name }))} />
          <View><Text style={styles.label}>Tipo de conta</Text>
            <Chips rows={ACCOUNT_TYPES} selected={account.type} onSelect={(type) => setAccount((current) => ({ ...current, type }))} /></View>
          <Field testID="finance-account-balance" label="Saldo inicial (R$)" value={account.initialBalance}
            onChangeText={(initialBalance) => setAccount((current) => ({ ...current, initialBalance }))} />
        </View>
        {initialMinor === null ? <Text testID="finance-account-invalid" style={styles.error}>Informe o saldo inicial em reais (ex.: 0 ou 100,00), sem valor negativo.</Text> : null}
        <Button testID="finance-create-account" label="Criar conta" disabled={saving || !accountValid}
          onPress={() => {
            if (initialMinor === null) return;
            void mutate(() => api('/financial/accounts', undefined, {
              method: 'POST',
              body: JSON.stringify({ name: account.name.trim(), type: account.type.trim(), initialBalance: initialMinor }),
            }), () => setAccount({ name: '', type: 'CASH', initialBalance: '0' }));
          }} />
        {accounts.length ? accounts.map((item: any) => <View key={item.id} style={styles.row}>
          <Text style={styles.rowTitle}>{item.name ?? 'Conta financeira'}</Text>
          <Text style={styles.muted}>{accountTypeLabel(item.type)} · Saldo inicial: {brlFromMinor(item.initialBalance)} · {item.active === false ? 'Inativa' : 'Ativa'}</Text>
        </View>) : <Text style={styles.muted}>Nenhuma conta cadastrada.</Text>}
        <Text style={styles.label}>Conta para registrar recebimentos</Text>
        <Chips rows={accounts.filter((item: any) => item.active !== false)} selected={selectedAccount} onSelect={setSelectedAccount} />
      </Section>
      <Section title="Assinatura e cobranças do aluno"
        subtitle="Academia → aluno. Informe valores em reais; o IRON registra os centavos exatos. Não é a assinatura SaaS da FM.">
        <Text style={styles.label}>Aluno</Text>
        <Chips rows={students} selected={selectedFinancialStudent} onSelect={setSelectedFinancialStudent} />
        <View style={styles.form}>
          <Field testID="finance-plan-name" label="Nome do plano" value={studentPlan.planName}
            onChangeText={(planName) => setStudentPlan((v) => ({ ...v, planName }))} />
          <Field testID="finance-subscription-amount" label="Mensalidade ou valor do plano (R$)" value={studentPlan.amount}
            onChangeText={(amount) => setStudentPlan((v) => ({ ...v, amount }))} />
          <Field testID="finance-subscription-date" label="Próxima cobrança (AAAA-MM-DD, opcional)" value={studentPlan.nextBillingAt}
            onChangeText={(nextBillingAt) => setStudentPlan((v) => ({ ...v, nextBillingAt }))} />
        </View>
        {studentPlan.amount.trim() && subscriptionMinor === null ?
          <Text testID="finance-subscription-invalid" style={styles.error}>Informe um valor positivo em reais, por exemplo 149,90.</Text> : null}
        {studentPlan.nextBillingAt.trim() && !subscriptionDate ?
          <Text testID="finance-subscription-date-invalid" style={styles.error}>Informe uma data real no formato AAAA-MM-DD.</Text> : null}
        <Button testID="finance-create-subscription" label="Criar assinatura do aluno"
          disabled={saving || !subscriptionValid}
          onPress={() => {
            if (!subscriptionValid || subscriptionMinor === null) return;
            void mutate(() => api('/financial/subscriptions', undefined, {
              method: 'POST',
              body: JSON.stringify({
                studentId: selectedFinancialStudent, planName: studentPlan.planName.trim(),
                amount: subscriptionMinor, ...(subscriptionDate ? { nextBillingAt: subscriptionDate } : {}),
              }),
            }));
          }} />
        <View style={styles.form}>
          <Field testID="finance-charge-amount" label="Valor da cobrança (R$)" value={charge.amount}
            onChangeText={(amount) => setCharge((v) => ({ ...v, amount }))} />
          <Field testID="finance-charge-due" label="Vencimento (AAAA-MM-DD)" value={charge.dueDate}
            onChangeText={(dueDateInput) => setCharge((v) => ({ ...v, dueDate: dueDateInput }))} />
          <Field label="Meio previsto (opcional)" value={charge.paymentMethod}
            onChangeText={(paymentMethod) => setCharge((v) => ({ ...v, paymentMethod }))} />
        </View>
        {charge.amount.trim() && chargeMinor === null ?
          <Text testID="finance-charge-invalid" style={styles.error}>Informe o valor positivo em reais (ex.: 99,90).</Text> : null}
        {charge.dueDate.trim() && !dueDate ?
          <Text testID="finance-charge-date-invalid" style={styles.error}>Vencimento inválido. Utilize AAAA-MM-DD.</Text> : null}
        <Button testID="finance-create-charge" secondary label="Criar cobrança"
          disabled={saving || !chargeValid}
          onPress={() => {
            if (!chargeValid || chargeMinor === null || !dueDate) return;
            void mutate(() => api('/financial/charges', undefined, {
              method: 'POST',
              body: JSON.stringify({
                studentId: selectedFinancialStudent, amount: chargeMinor, dueDate,
                ...(charge.paymentMethod.trim() ? { paymentMethod: charge.paymentMethod.trim() } : {}),
              }),
            }));
          }} />
      </Section>
      <AcademyChargesPanel charges={charges} accounts={accounts} selectedAccountId={selectedAccount}
        onUpdated={() => { void onUpdated(); }}
        saving={saving}
        onPay={(chargeId, accountId, paymentMethod) => {
          void mutate(() => api('/financial/charges/' + encodeURIComponent(chargeId) + '/pay', undefined, {
            method: 'PATCH', body: JSON.stringify({ accountId, paymentMethod }),
          }));
        }} />
      <Section title="Planos dos alunos" subtitle="Assinaturas da academia, consultadas na fonte canônica.">
        <Field label="Buscar plano ou aluno" testID="finance-subscription-search" value={planSearch} onChangeText={setPlanSearch} />
        {subscriptions.filter(row => [row.planName, studentLabel(row, students)].join(' ').toLocaleLowerCase('pt-BR').includes(planSearch.trim().toLocaleLowerCase('pt-BR'))).map(row =>
          <View key={row.id} testID={'finance-subscription-row-' + row.id} style={styles.row}>
            <Text style={styles.rowTitle}>{row.planName || 'Plano do aluno'}</Text>
            <Text style={styles.muted}>{studentLabel(row, students)} · {brlFromMinor(row.amount)} · {financeStatus(row.status)}</Text>
            <Text style={styles.muted}>Próxima cobrança: {financeDate(row.nextBillingAt)}</Text>
          </View>)}
        {!subscriptions.length ? <Text style={styles.muted}>Nenhuma assinatura cadastrada.</Text> : null}
      </Section>
      <Section title="Histórico financeiro" subtitle="Até 500 lançamentos retornados pela consulta canônica. Os filtros abaixo atuam nesses registros; não representam o total histórico da academia.">
        <Field label="Buscar lançamento" testID="finance-history-search" value={historySearch} onChangeText={setHistorySearch} />
        <Chips rows={[{id: '', name: 'Todas as contas'}, ...accounts]} selected={historyAccount} onSelect={setHistoryAccount} />
        {transactions.filter(row => (!historyAccount || row.accountId === historyAccount) &&
          [row.description, studentLabel(row, students), row.account?.name].join(' ').toLocaleLowerCase('pt-BR').includes(historySearch.trim().toLocaleLowerCase('pt-BR'))).map(row =>
          <View key={row.id} testID={'finance-transaction-row-' + row.id} style={styles.row}>
            <Text style={styles.rowTitle}>{row.description || 'Lançamento financeiro'}</Text>
            <Text style={styles.muted}>{row.account?.name || 'Conta não informada'} · {financeDate(row.paidAt ?? row.createdAt)} · {financeStatus(row.status)}</Text>
            <Text style={styles.muted}>{row.type === 'INCOME' ? 'Receita' : row.type === 'EXPENSE' ? 'Despesa' : 'Movimentação'} · {brlFromMinor(row.amount)}</Text>
          </View>)}
        {!transactions.length ? <Text style={styles.muted}>Nenhum lançamento retornado.</Text> : null}
      </Section>
    </View>;
}

const styles = StyleSheet.create({
  section: { padding: 16, marginBottom: 12 },
  sectionTitle: { color: tokens.text, fontSize: 15, fontWeight: '800', marginBottom: 6 },
  sectionBody: { marginTop: 8 },
  row: { padding: 12, marginBottom: 0 },
  rowTitle: { color: tokens.text, fontWeight: '700', marginBottom: 4 },
  muted: { color: '#c0ccda', fontSize: 14, lineHeight: 21 },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginVertical: 10 },
  fieldWrap: { minWidth: 180, flexGrow: 1, flexBasis: 210 },
  label: { color: '#c0ccda', fontSize: 13, fontWeight: '700', marginBottom: 5 },
  input: { minHeight: 44, color: tokens.text, backgroundColor: tokens.surfaceAlt, borderWidth: 1, borderColor: tokens.borderStrong, borderRadius: layout.radii.input, padding: 10 },
  button: { minHeight: 44, alignSelf: 'flex-start', backgroundColor: tokens.accent, borderRadius: layout.radii.button, paddingHorizontal: 16, paddingVertical: 10, marginTop: 4, justifyContent: 'center' },
  secondary: { backgroundColor: tokens.surfaceAlt, borderWidth: 1, borderColor: tokens.borderStrong },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  buttonTextOnAccent: { color: '#04140b' },
  disabled: { opacity: 0.45 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  chip: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: tokens.borderStrong, backgroundColor: tokens.surfaceAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipActive: { backgroundColor: tokens.accentSoft, borderColor: tokens.accent },
  chipText: { color: '#cbd5e1', fontSize: 12 },
  chipTextActive: { color: '#2BF47A', fontWeight: '700' },
  error: { color: '#fca5a5', backgroundColor: '#301215', padding: 10, borderRadius: 8, marginBottom: 10 },
});
