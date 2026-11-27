import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { IronBarChart, IronDonutGauge } from './charts';
import { chartColors, tabularNums, tokens } from '../design/tokens';
import { brlFromMinor } from '../utils/academy-money';

type Charge = { id: string; amount?: number; status?: string; dueDate?: string | null };
type Account = { id: string; name?: string; active?: boolean; initialBalance?: number };

type Bucket = 'paid' | 'pending' | 'overdue' | 'closed';

function minor(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Civil date (YYYY-MM-DD) of a due date, or null when absent/invalid. */
function civilDay(value?: string | null): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (match) return match[1];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function todayCivil(now: Date): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Classifica pela situação registrada; "vencida" = pendente com vencimento já passado. */
export function chargeBucket(charge: Charge, today: string): Bucket | null {
  switch (charge.status) {
    case 'PAID': return 'paid';
    case 'PENDING': {
      const due = civilDay(charge.dueDate);
      return due !== null && due < today ? 'overdue' : 'pending';
    }
    case 'REFUNDED': case 'CANCELED': case 'CANCELLED': return 'closed';
    default: return null;
  }
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/**
 * Visão de saúde financeira da academia (academia → aluno), calculada apenas
 * sobre as cobranças e contas já carregadas. Não cria nem altera nada;
 * valores sem registro válido ficam fora da soma e são informados.
 */
export function AcademyFinanceOverview({ charges, accounts, now = new Date() }: { charges: Charge[]; accounts: Account[]; now?: Date }) {
  const today = todayCivil(now);
  const totals: Record<Bucket, number> = { paid: 0, pending: 0, overdue: 0, closed: 0 };
  const counts: Record<Bucket, number> = { paid: 0, pending: 0, overdue: 0, closed: 0 };
  let unknown = 0;
  const byMonth = new Map<string, Record<Bucket, number>>();
  for (const charge of charges) {
    const bucket = chargeBucket(charge, today);
    const amount = minor(charge.amount);
    if (bucket === null || amount === null) { unknown += 1; continue; }
    totals[bucket] += amount;
    counts[bucket] += 1;
    const due = civilDay(charge.dueDate);
    if (due) {
      const key = due.slice(0, 7);
      const row = byMonth.get(key) ?? { paid: 0, pending: 0, overdue: 0, closed: 0 };
      row[bucket] += amount;
      byMonth.set(key, row);
    }
  }
  const open = totals.paid + totals.pending + totals.overdue;
  const received = open > 0 ? `${Math.round((totals.paid / open) * 100)}%` : undefined;
  const months = [...byMonth.keys()].sort().slice(-6);
  const balances = accounts.map((a) => minor(a.initialBalance));
  const maxBalance = Math.max(0, ...balances.filter((v): v is number => v !== null));

  return (
    <View style={styles.grid} testID="finance-overview">
      <GlowCard style={[styles.card, styles.health]}>
        <Text style={styles.title}>Saúde das cobranças</Text>
        <Text style={styles.hint}>Cobranças da academia aos alunos, em reais. Separado da assinatura IRON.</Text>
        <View style={styles.inner}>
          <IronDonutGauge
            size={148}
            thickness={15}
            slices={[
              { key: 'paid', label: 'Pagas', value: totals.paid, color: chartColors.primary, display: brlFromMinor(totals.paid) },
              { key: 'pending', label: 'Pendentes no prazo', value: totals.pending, color: chartColors.warning, display: brlFromMinor(totals.pending) },
              { key: 'overdue', label: 'Vencidas', value: totals.overdue, color: chartColors.danger, display: brlFromMinor(totals.overdue) },
              { key: 'closed', label: 'Canceladas ou estornadas', value: totals.closed, color: chartColors.neutral, display: brlFromMinor(totals.closed) },
            ]}
            centerValue={received}
            centerLabel="recebido"
            accessibilityLabel="Distribuição das cobranças por situação"
            emptyMessage="Nenhuma cobrança registrada ainda."
          />
          {unknown > 0 ? <Text style={styles.note}>{unknown} cobrança(s) sem valor ou situação válida ficaram fora do gráfico.</Text> : null}
        </View>
      </GlowCard>
      <GlowCard style={[styles.card, styles.months]}>
        <Text style={styles.title}>Volume por mês de vencimento</Text>
        <Text style={styles.hint}>Últimos meses com cobranças, por situação.</Text>
        <View style={styles.inner}>
          <IronBarChart
            bars={months.map((key) => {
              const row = byMonth.get(key)!;
              return {
                label: `${MONTHS[Number(key.slice(5, 7)) - 1]}/${key.slice(2, 4)}`,
                segments: [
                  { key: 'paid', label: 'Pagas', value: row.paid, color: chartColors.primary },
                  { key: 'pending', label: 'Pendentes', value: row.pending, color: chartColors.warning },
                  { key: 'overdue', label: 'Vencidas', value: row.overdue, color: chartColors.danger },
                ],
              };
            })}
            formatValue={(value) => compactBrl(value)}
            showAverage={false}
            legend={[
              { label: 'Pagas', color: chartColors.primary },
              { label: 'Pendentes', color: chartColors.warning },
              { label: 'Vencidas', color: chartColors.danger },
            ]}
            accessibilityLabel="Valor das cobranças por mês de vencimento"
            emptyMessage="Sem cobranças com vencimento registrado."
          />
        </View>
      </GlowCard>
      <GlowCard style={[styles.card, styles.accounts]}>
        <Text style={styles.title}>Resumo de contas</Text>
        <Text style={styles.hint}>Saldo inicial registrado em cada conta da academia.</Text>
        <View style={styles.inner}>
          {accounts.length ? accounts.map((account, index) => {
            const balance = balances[index];
            const ratio = balance !== null && maxBalance > 0 ? balance / maxBalance : 0;
            const active = account.active !== false;
            return (
              <View key={account.id} style={styles.account}>
                <View style={styles.accountTop}>
                  <View style={styles.accountHead}>
                    <Text style={styles.accountName}>{account.name ?? 'Conta financeira'}</Text>
                    <Text style={[styles.accountState, active ? styles.accountActive : null]}>{active ? 'Ativa' : 'Inativa'}</Text>
                  </View>
                  <Text style={[balance === null ? styles.accountMissing : styles.accountValue, tabularNums]}>{balance === null ? 'Saldo não informado' : brlFromMinor(balance)}</Text>
                </View>
                <View style={styles.track}>
                  {balance !== null && ratio > 0 ? <View style={[styles.fill, { width: `${Math.max(2, ratio * 100)}%`, backgroundColor: active ? chartColors.primary : chartColors.neutral }]} /> : null}
                </View>
              </View>
            );
          }) : <Text style={styles.hint}>Nenhuma conta cadastrada.</Text>}
          <View style={styles.counts}>
            <Text style={[styles.count, tabularNums]}>{counts.paid} paga(s)</Text>
            <Text style={[styles.count, tabularNums]}>{counts.pending} no prazo</Text>
            <Text style={[styles.count, styles.countBad, tabularNums]}>{counts.overdue} em atraso</Text>
          </View>
        </View>
      </GlowCard>
    </View>
  );
}

function compactBrl(minorValue: number): string {
  const reais = minorValue / 100;
  if (reais >= 1000) return `R$ ${(reais / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(reais).toLocaleString('pt-BR')}`;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  card: { padding: 18, minWidth: 0 },
  health: { flexGrow: 1, flexShrink: 1, flexBasis: 360 },
  months: { flexGrow: 1, flexShrink: 1, flexBasis: 360 },
  accounts: { flexGrow: 1, flexShrink: 1, flexBasis: 300 },
  title: { color: tokens.text, fontSize: 15, fontWeight: '800' },
  hint: { color: tokens.textMuted, fontSize: 12, lineHeight: 18, marginTop: 2 },
  inner: { marginTop: 14, gap: 10 },
  note: { color: chartColors.warning, fontSize: 12 },
  account: { gap: 6, paddingVertical: 4 },
  accountTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' },
  accountName: { color: tokens.text, fontSize: 13, fontWeight: '700' },
  accountHead: { flexShrink: 1, gap: 2 },
  accountState: { color: tokens.textMuted, fontSize: 11, fontWeight: '700' },
  accountActive: { color: chartColors.primary },
  accountMissing: { color: tokens.textMuted, fontSize: 12 },
  accountValue: { color: tokens.text, fontSize: 13, fontWeight: '800' },
  track: { height: 8, borderRadius: 999, backgroundColor: chartColors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  count: { color: tokens.textMuted, fontSize: 12, fontWeight: '700' },
  countBad: { color: chartColors.danger },
});
