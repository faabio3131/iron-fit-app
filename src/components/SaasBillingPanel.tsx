import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { api } from '../services/api';
import { colors } from '../theme/colors';
import { planRank, TRIAL_LIMIT_LABELS } from '../utils/trial-policy';

type BillingAuthority = {
  billingAuthority: string;
  productCode: string;
  localMutationsEnabled: boolean;
  providerWebhooksAccepted: boolean;
  mode: string;
};
type LegacyPrice = { priceCode?: string; currency?: string; amountMinor?: number;
  planVersion?: { productPlan?: { name?: string } } };
type LegacyAgreement = { status?: string; nextBillingAt?: string | null; price?: LegacyPrice | null };
type Invoice = {
  id: string; status?: string; amountDueMinor?: number | null; amountPaidMinor?: number | null;
  currency?: string | null; dueAt?: string | null;
};
type CommercialOffer = {
  planCode: string; name: string; interval: 'monthly' | 'yearly';
  amountMinor: number; currency: 'BRL';
};
export function commercialOffersErrorMessage(reason: unknown): string {
  const status = (reason as { status?: unknown } | null)?.status;
  if (status === 401) return 'Sua sessão não está válida. Entre novamente para consultar os planos.';
  if (status === 403) return 'É necessário acesso de proprietário e reautenticação para consultar as ofertas.';
  if (status === 404) return 'O catálogo comercial não está disponível nesta versão do servidor.';
  if (status === 503 || (typeof status === 'number' && status >= 500))
    return 'O serviço de planos está temporariamente indisponível. Atualize a situação ou tente mais tarde.';
  if (reason instanceof Error && reason.message === 'INVALID_COMMERCIAL_CATALOG')
    return 'O serviço comercial retornou um catálogo inválido. A contratação permanece bloqueada.';
  return 'Não foi possível consultar os planos. Atualize a situação ou tente novamente.';
}
function offerAttemptKey(offer: CommercialOffer) {
  // A new price or cycle must never reuse the idempotency key of another offer.
  return [offer.planCode, offer.interval, offer.amountMinor, offer.currency].join(':');
}
function validOffer(value: unknown): value is CommercialOffer {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  return typeof p.planCode === 'string' && /^[A-Z][A-Z0-9_]{1,63}$/.test(p.planCode) &&
    typeof p.name === 'string' && p.name.length >= 2 && p.name.length <= 120 &&
    (p.interval === 'monthly' || p.interval === 'yearly') &&
    typeof p.amountMinor === 'number' && Number.isSafeInteger(p.amountMinor) &&
    p.amountMinor > 0 && p.currency === 'BRL';
}
export function validCaktoCheckout(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'pay.cakto.com.br' &&
      !url.username && !url.password && !url.hash &&
      /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(url.searchParams.get('sck') ?? '');
  } catch { return false; }
}
type CanonicalBillingReadback = {
  source: 'FM_COMMAND_CANONICAL';
  authority: 'FM_COMMAND';
  checkedAt: string;
  subscription: null | {
    planCode: string;
    planName: string | null;
    interval: 'monthly' | 'yearly' | null;
    status: string;
    paidThrough: string | null;
    nextPaymentAt?: string | null;
    scheduleObservedAt?: string | null;
    caktoManagementAvailable?: boolean;
  };
  invoices: Array<{
    status: string;
    amountMinor: number;
    currency: 'BRL';
    periodEnd: string | null;
    createdAt?: string | null;
    paymentRecordedAt?: string | null;
    recordedPaymentStatus?: string | null;
    receiptReference?: string | null;
  }>;
  historyTruncated?: boolean | null;
  settlementConfirmedByThisView: false;
};
function optionalDate(value: unknown): boolean {
  return value == null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));
}
function validCanonicalBilling(value: unknown): value is CanonicalBillingReadback {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  if (data.source !== 'FM_COMMAND_CANONICAL' || data.authority !== 'FM_COMMAND' ||
      data.settlementConfirmedByThisView !== false || typeof data.checkedAt !== 'string' ||
      !Number.isFinite(Date.parse(data.checkedAt)) ||
      (data.historyTruncated != null && typeof data.historyTruncated !== 'boolean') ||
      !Array.isArray(data.invoices) || data.invoices.length > 24) return false;
  if (data.subscription !== null) {
    if (!data.subscription || typeof data.subscription !== 'object' ||
        Array.isArray(data.subscription)) return false;
    const record = data.subscription as Record<string, unknown>;
    if (typeof record.planCode !== 'string' || !/^[A-Z][A-Z0-9_]{1,63}$/.test(record.planCode) ||
        typeof record.status !== 'string' || record.status.length > 40 ||
        (record.planName !== null && typeof record.planName !== 'string') ||
        (record.interval !== null && !['monthly', 'yearly'].includes(String(record.interval))) ||
        record.paidThrough === undefined || !optionalDate(record.paidThrough) ||
        !optionalDate(record.nextPaymentAt) || !optionalDate(record.scheduleObservedAt) ||
        (record.nextPaymentAt != null && record.scheduleObservedAt == null) ||
        (record.caktoManagementAvailable != null && typeof record.caktoManagementAvailable !== 'boolean')) return false;
  }
  return data.invoices.every((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const row = item as Record<string, unknown>;
    return typeof row.status === 'string' && typeof row.amountMinor === 'number' &&
      Number.isSafeInteger(row.amountMinor) && row.amountMinor > 0 &&
      row.currency === 'BRL' && row.periodEnd !== undefined && optionalDate(row.periodEnd) &&
      optionalDate(row.createdAt) && optionalDate(row.paymentRecordedAt) &&
      (row.recordedPaymentStatus == null || (typeof row.recordedPaymentStatus === 'string' && /^[a-zA-Z_]{1,40}$/.test(row.recordedPaymentStatus))) &&
      (row.receiptReference == null || (typeof row.receiptReference === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.receiptReference) && row.status === 'paid' && row.recordedPaymentStatus === 'received'));
  });
}
export type TrialSummary = {
  status: 'TRIALING' | 'EXPIRED';
  endsAt: string | null;
  daysRemaining: number | null;
  limits: { featureKey: string; label: string; value: number | null }[];
};
function finiteDate(value: unknown): string | null {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}
function wholeDays(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
/**
 * Combina a leitura do período gratuito (`/commercial/trial/status`) com os
 * limites efetivos (`/product-entitlements/tenant/current`). Nada é inventado:
 * o que o backend não informa aparece como "Não informado".
 */
export function trialSummaryFrom(status: unknown, current: unknown): TrialSummary | null {
  const s = status && typeof status === 'object' ? status as Record<string, unknown> : null;
  const c = current && typeof current === 'object' ? current as Record<string, unknown> : null;
  const trial = c?.trial && typeof c.trial === 'object' && !Array.isArray(c.trial)
    ? c.trial as Record<string, unknown> : null;
  const state = s?.status === 'TRIALING' || s?.status === 'EXPIRED' ? s.status
    : trial ? 'TRIALING' : null;
  if (!state) return null;
  const rows = Array.isArray(trial?.limits) ? trial!.limits as unknown[] : [];
  const limits = TRIAL_LIMIT_LABELS.map(([featureKey, label]) => {
    const row = rows.find((item) => !!item && typeof item === 'object' &&
      (item as Record<string, unknown>).featureKey === featureKey) as Record<string, unknown> | undefined;
    const value = row && typeof row.value === 'number' && Number.isSafeInteger(row.value) && row.value >= 0 ? row.value : null;
    return { featureKey, label, value };
  });
  return {
    status: state,
    endsAt: finiteDate(trial?.endsAt) ?? finiteDate(s?.trialEndsAt),
    daysRemaining: state === 'EXPIRED' ? 0 : wholeDays(trial?.daysRemaining) ?? wholeDays(s?.trialDaysRemaining),
    limits,
  };
}
/** Start → Growth → Scale → Enterprise; dentro do plano, mensal antes de anual. */
export function sortOffers<T extends { planCode: string; name: string; interval: 'monthly' | 'yearly'; amountMinor: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => planRank(a.name, a.planCode) - planRank(b.name, b.planCode)
    || (a.interval === b.interval ? 0 : a.interval === 'monthly' ? -1 : 1)
    || a.amountMinor - b.amountMinor);
}
type BillingState = {
  agreement?: LegacyAgreement | null;
  invoices?: Invoice[];
  projection?: string;
  authority?: BillingAuthority;
};

function UpgradeAtRenewal({ offer, upgrade, loading, resume, onPress }: {
  offer: CommercialOffer; upgrade: { open: boolean; opensAt: string; renewalAt: string };
  loading: boolean; resume: boolean; onPress: () => void;
}) {
  const busy = loading || !upgrade.open;
  return <View testID={'iron-upgrade-' + offer.planCode}>
    <Text style={styles.muted}>
      {upgrade.open
        ? 'Mude para este plano agora: o novo período começa em ' + readableDate(upgrade.renewalAt) + ', quando termina o período já pago. Sem cobrança de diferença.'
        : 'A mudança para este plano fica disponível a partir de ' + readableDate(upgrade.opensAt) + ', nos ' + UPGRADE_WINDOW_DAYS + ' dias antes da renovação em ' + readableDate(upgrade.renewalAt) + '.'}
    </Text>
    <TouchableOpacity testID={'iron-upgrade-buy-' + offer.planCode} accessibilityRole="button"
      accessibilityState={{ disabled: busy }} disabled={busy}
      style={[styles.button, busy && styles.disabled]} onPress={onPress}>
      <Text style={styles.buttonText}>{loading ? 'Preparando...' : upgrade.open
        ? (resume ? 'Retomar checkout na Cakto' : 'Mudar para ' + offer.name + ' na renovação')
        : 'Disponível a partir de ' + readableDate(upgrade.opensAt)}</Text>
    </TouchableOpacity>
  </View>;
}

/** Must match IRON_UPGRADE_WINDOW_DAYS in FM Command, which enforces it. */
export const UPGRADE_WINDOW_DAYS = 5;

const statuses: Record<string, string> = {
  ACTIVE: 'Ativa', TRIALING: 'Em avaliação', PENDING_CHECKOUT: 'Aguardando contratação',
  PAST_DUE: 'Pagamento em atraso', SUSPENDED: 'Suspensa', CANCELED: 'Cancelada',
  CANCELLED: 'Cancelada', PAID: 'Paga', PENDING: 'Pendente', OVERDUE: 'Vencida',
  OPEN: 'Aberta', FAILED: 'Falhou', VOID: 'Anulada', DRAFT: 'Rascunho',
  GRACE: 'Em período de tolerância', UNPAID: 'Não paga',
  RECEIVED: 'Recebimento registrado', REFUNDED: 'Estornada', CHARGEBACK: 'Contestada',
};
function statusLabel(value?: string) {
  return value ? statuses[value] ?? 'Estado não identificado' : 'Não informado';
}
function readableDate(value?: string | null) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  // Billing read-model dates use the canonical UTC calendar day, including ISO midnight.
  return Number.isNaN(date.getTime()) ? 'Não informado' : date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}
function money(amountMinor?: number | null, currency?: string | null) {
  if (typeof amountMinor !== 'number' || !Number.isSafeInteger(amountMinor) ||
    !currency || !/^[A-Z]{3}$/.test(currency)) return 'Não informado';
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amountMinor / 100);
  } catch { return 'Não informado'; }
}

export function SaasBillingPanel({ onCommercialStateChanged, canPurchase = false }: {
  onCommercialStateChanged?: () => Promise<void> | void;
  canPurchase?: boolean;
}) {
  const [authority, setAuthority] = useState<BillingAuthority | null>(null);
  // Clock for the upgrade window, read when the official state is loaded (not during render).
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [canonical, setCanonical] = useState<CanonicalBillingReadback | null>(null);
  const [canonicalError, setCanonicalError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [offers, setOffers] = useState<CommercialOffer[]>([]);
  const [trial, setTrial] = useState<TrialSummary | null>(null);
  const [offersError, setOffersError] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const receiptInFlight = useRef(false);
  const [checkoutPendingKey, setCheckoutPendingKey] = useState<string | null>(null);
  // The same invoice-bound request ID survives uncertain HTTP/URL-opening retries
  // while this authenticated tenant panel remains mounted. Never send a price.
  const checkoutAttempts = useRef(new Map<string, string>());
  // Unlike React state, this prevents duplicate synchronous rapid presses.
  const checkoutInFlight = useRef(false);
  const load = useCallback(async () => {
    setLoading(true); setError(''); setCheckedAt(Date.now());
    try {
      const [authorityResponse, current] = await Promise.all([
        api('/saas-billing/authority'),
        api('/saas-billing/current').catch(() => null),
      ]);
      if (
        authorityResponse?.billingAuthority !== 'FM_COMMAND' ||
        authorityResponse?.productCode !== 'IRON_FIT_CORE' ||
        authorityResponse?.localMutationsEnabled !== false ||
        authorityResponse?.providerWebhooksAccepted !== false ||
        authorityResponse?.mode !== 'COMMAND_CENTRALIZED' ||
        (current !== null && (
          current?.authority?.billingAuthority !== 'FM_COMMAND' ||
          current?.authority?.localMutationsEnabled !== false ||
          current?.authority?.providerWebhooksAccepted !== false
        ))
      ) {
        throw new Error('Autoridade de cobrança não confirmada. Operações comerciais permanecem bloqueadas.');
      }
      setAuthority(authorityResponse);
      // Período gratuito e limites efetivos: leitura complementar, nunca bloqueia a assinatura.
      const [trialStatus, tenantCurrent] = await Promise.all([
        api('/commercial/trial/status').catch(() => null),
        api('/product-entitlements/tenant/current').catch(() => null),
      ]);
      setTrial(trialSummaryFrom(trialStatus, tenantCurrent));
      // Legacy compatibility is not an authority dependency. Its unavailability
      // must not block canonical readback or validated offers.
      setBilling(current);
      try {
        const official: unknown = await api('/commercial/billing/current');
        if (!validCanonicalBilling(official)) throw new Error('INVALID_COMMAND_READBACK');
        setCanonical(official);
        setCanonicalError('');
      } catch (reason) {
        setCanonical(null);
        const status = (reason as { status?: number } | null)?.status;
        setCanonicalError(status === 403
          ? 'Revalide o acesso administrativo para consultar sua assinatura atual.'
          : 'Não foi possível consultar sua assinatura agora. Os registros antigos abaixo não representam sua assinatura atual.');
      }
      if (canPurchase) {
        try {
          const result = await api('/commercial/billing/offers');
          const rows: unknown = result?.plans;
          if (!Array.isArray(rows) || rows.length > 30 || !rows.every(validOffer))
            throw new Error('INVALID_COMMERCIAL_CATALOG');
          setOffers(sortOffers(rows));
          setOffersError(rows.length ? '' : 'Nenhuma oferta comercial está habilitada para contratação nesta academia.');
        } catch (reason) {
          setOffers([]);
          setOffersError(commercialOffersErrorMessage(reason));
        }
      } else {
        setOffers([]); setOffersError('');
      }
    } catch (reason) {
      setAuthority(null); setBilling(null); setCanonical(null); setCanonicalError(''); setTrial(null);
      setOffers([]); setOffersError('');
      setError(reason instanceof Error ? reason.message : 'Não foi possível consultar a assinatura.');
    } finally { setLoading(false); }
  }, [canPurchase]);
  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function refresh() {
    setNotice('');
    await load();
    try {
      await onCommercialStateChanged?.();
    } catch {
      setNotice('A consulta de assinatura foi solicitada, mas o estado comercial geral não pôde ser atualizado.');
    }
  }

  async function beginCheckout(offer: CommercialOffer) {
    if (!canPurchase || !authority || !canonical || loading || checkoutLoading || checkoutInFlight.current || !validOffer(offer) ||
        !(canOpenOffer(offer) || upgradeAtRenewal(offer)?.open)) return;
    checkoutInFlight.current = true;
    setCheckoutLoading(true);
    setNotice('');
    setError('');
    try {
      const fingerprint = offerAttemptKey(offer);
      let requestId = checkoutAttempts.current.get(fingerprint);
      if (!requestId) {
        // Not an authentication credential: the Command S2S validates tenant,
        // subscription, plan and the persisted invoice idempotency binding.
        requestId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.floor(Math.random() * 16);
          return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
        });
        checkoutAttempts.current.set(fingerprint, requestId);
      }
      const result = await api('/commercial/billing/checkout', undefined, {
        method: 'POST', body: JSON.stringify({ planCode: offer.planCode, requestId }),
      });
      if (result?.provider !== 'CAKTO' || result?.productCode !== 'IRON_FIT_CORE' ||
        result?.pendingConfirmation !== true || !validCaktoCheckout(result?.checkoutUrl)) {
        throw new Error('A autoridade comercial não confirmou um checkout válido.');
      }
      await Linking.openURL(result.checkoutUrl);
      setCheckoutPendingKey(fingerprint);
      setNotice('Checkout aberto na Cakto. Após o pagamento, aguarde a confirmação oficial e atualize a situação.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível abrir o checkout.');
    } finally { checkoutInFlight.current = false; setCheckoutLoading(false); }
  }

  async function resendReceipt(reference: string) {
    if (!canPurchase || !authority || receiptInFlight.current || !canonical?.invoices.some(invoice =>
      invoice.receiptReference === reference && invoice.status === 'paid' && invoice.recordedPaymentStatus === 'received')) return;
    receiptInFlight.current = true;
    setReceiptBusy(true);
    setNotice('');
    setError('');
    try {
      const requestId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
      const result = await api('/commercial/billing/receipt/resend', undefined, {
        method: 'POST', body: JSON.stringify({ invoiceId: reference, requestId }),
      });
      if (result?.provider !== 'CAKTO' || result?.status !== 'EMAIL_RESEND_ACCEPTED' ||
          result?.deliveryConfirmed !== false) throw new Error('unconfirmed');
      setNotice('A Cakto aceitou o reenvio ao e-mail original da compra. Confira a caixa de entrada e o spam; a entrega ainda não foi confirmada.');
    } catch (reason) {
      const status = (reason as {status?:number}|null)?.status;
      setError(status === 429 ? 'Aguarde antes de solicitar outro comprovante.' :
        'O reenvio não foi confirmado. Confira a caixa de entrada e tente novamente mais tarde.');
    } finally {
      receiptInFlight.current = false;
      setReceiptBusy(false);
    }
  }

  async function openSubscriptionManagement() {
    if (!canPurchase || !canonical?.subscription || canonical.subscription.caktoManagementAvailable !== true ||
        !['active', 'past_due', 'pending', 'suspended'].includes(canonical.subscription.status.toLowerCase())) return;
    setError('');
    try {
      // Official buyer portal: no tenant IDs, emails, tokens or secrets in URL;
      // Cakto independently authenticates the buyer. A visit is NOT a cancellation.
      await Linking.openURL('https://assinatura.cakto.com.br/');
      setNotice('Gerencie a assinatura com o e-mail usado na compra. Após qualquer alteração, atualize a situação para consultar a confirmação oficial.');
    } catch {
      setError('Não foi possível abrir a área de assinaturas da Cakto.');
    }
  }

  const agreement = billing?.agreement ?? null;
  const invoices = Array.isArray(billing?.invoices) ? billing!.invoices! : [];
  const legacy = billing?.projection === 'LEGACY_READ_ONLY';
  const currentSubscription = canonical?.subscription;
  const currentStatus = currentSubscription?.status.toUpperCase();
  // Período de teste e assinaturas encerradas não impedem contratar um plano pago.
  const existingContract = !!currentSubscription && !['PENDING', 'CANCELED', 'CANCELLED', 'TRIAL', 'TRIALING', 'EXPIRED'].includes(currentStatus ?? '');
  const pendingMatchesOffer = (offer: CommercialOffer) =>
    currentSubscription?.planCode === offer.planCode && currentSubscription?.interval === offer.interval;
  // Uma contratação pendente só é "retomável" se ainda existir a oferta dela.
  // Sem oferta correspondente, todas ficariam bloqueadas para sempre: libera a escolha
  // (o FM Command continua decidindo a fatura e impedindo cobrança duplicada).
  const pendingResumable = currentStatus === 'PENDING' && offers.some(pendingMatchesOffer);
  const pendingContract = pendingResumable;
  const stalePending = currentStatus === 'PENDING' && !pendingResumable && offers.length > 0;
  const canOpenOffer = (offer: CommercialOffer) => canonical !== null && !existingContract &&
    (!pendingContract || pendingMatchesOffer(offer));

  // Commercial rule: only upgrades are offered. The current price comes from the
  // same-cycle official offer; without it no change is offered (fail closed).
  const currentOffer = offers.find((o) => o.planCode === currentSubscription?.planCode && o.interval === currentSubscription?.interval);
  const isUpgradeOffer = (offer: CommercialOffer) => !!currentOffer && offer.amountMinor > currentOffer.amountMinor;
  // The higher plan is bought for the next cycle, through its own Cakto checkout,
  // during the last UPGRADE_WINDOW_DAYS before renewal. FM Command enforces the
  // same window and starts the new paid period when the current one ends.
  const upgradeAtRenewal = (offer: CommercialOffer) => {
    if (currentStatus !== 'ACTIVE' || currentSubscription?.interval !== offer.interval ||
        currentSubscription.planCode === offer.planCode || !isUpgradeOffer(offer)) return null;
    const renewal = currentSubscription.paidThrough ? Date.parse(currentSubscription.paidThrough) : NaN;
    if (!Number.isFinite(renewal)) return null;
    const opensAt = renewal - UPGRADE_WINDOW_DAYS * 86_400_000;
    const now = checkedAt ?? 0;
    return { open: now >= opensAt && now < renewal, opensAt: new Date(opensAt).toISOString(),
      renewalAt: new Date(renewal).toISOString() };
  };

  return <View testID="saas-billing-panel">
    <GlowCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.title}>Assinatura Iron Fit Core</Text>
          <Text style={styles.muted}>Consulte seu plano, pagamentos e opções de contratação.</Text>
        </View>
        <TouchableOpacity testID="saas-billing-refresh" accessibilityRole="button" style={[styles.button, loading && styles.disabled]}
          disabled={loading} onPress={() => { void refresh(); }}>
          <Text style={styles.buttonText}>Atualizar situação</Text>
        </TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
      {error ? <Text testID="saas-billing-authority-error" style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.warning}>{notice}</Text> : null}
      {authority ? <View testID="saas-billing-command-authority" style={styles.authority}>
        <Text style={styles.authorityTitle}>Assinatura administrada pela FM Tecnologia</Text>
        <Text style={styles.muted}>A contratação e os pagamentos são realizados pela Cakto. Os dados comerciais abaixo vêm do serviço oficial de cobrança.</Text>
        <Text style={styles.warning}>O acesso aos recursos é atualizado após a confirmação oficial do pagamento.</Text>
      </View> : null}
    </GlowCard>

    {authority && !loading && trial ? <GlowCard testID="iron-trial-summary" style={styles.card}>
      <Text style={styles.title}>Teste grátis</Text>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Situação</Text>
        <Text testID="iron-trial-status" style={styles.statusValue}>{trial.status === 'EXPIRED' ? 'Encerrado' : 'Em andamento'}</Text>
      </View>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>{trial.status === 'EXPIRED' ? 'Terminou em' : 'Termina em'}</Text>
        <Text testID="iron-trial-ends-at" style={styles.statusValue}>{readableDate(trial.endsAt)}</Text>
      </View>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Dias restantes</Text>
        <Text testID="iron-trial-days-remaining" style={styles.statusValue}>{trial.daysRemaining === null ? 'Não informado' : trial.daysRemaining === 1 ? '1 dia' : trial.daysRemaining + ' dias'}</Text>
      </View>
      {trial.limits.map((limit) => <View key={limit.featureKey} style={styles.statusRow}>
        <Text style={styles.statusLabel}>{limit.label}</Text>
        <Text testID={'iron-trial-limit-' + limit.featureKey} style={styles.statusValue}>{limit.value === null ? 'Não informado' : 'Até ' + limit.value.toLocaleString('pt-BR')}</Text>
      </View>)}
      <Text style={styles.muted}>{trial.status === 'EXPIRED'
        ? 'O período gratuito terminou. Escolha um plano abaixo para continuar usando o Iron Fit Core.'
        : 'Escolha um plano antes do fim do teste para continuar sem interrupção. Os dados e as configurações da academia são mantidos.'}</Text>
    </GlowCard> : null}

    {authority && !loading && canPurchase ? <GlowCard style={styles.card}>
      <Text style={styles.title}>Planos do Iron Fit Core</Text>
      <Text style={styles.muted}>Veja os valores oficiais de contratação. A compra é vinculada à sua academia e finalizada na Cakto.</Text>
      <Text testID="iron-plan-change-guidance" style={styles.muted}>Para trocar de plano, use o botão do novo plano: o pagamento é feito na Cakto, que envia o comprovante ao e-mail da compra. Subir de plano fica disponível nos {UPGRADE_WINDOW_DAYS} dias antes da renovação e vale a partir do novo período. Descer de plano não está disponível pelo autoatendimento.</Text>
      {!canonical ? <Text testID="iron-cakto-readback-required" style={styles.warning}>A assinatura atual não pôde ser confirmada. Atualize a situação antes de contratar.</Text> : null}
      {existingContract ? <Text testID="iron-existing-contract" style={styles.muted}>Você já possui uma assinatura registrada. Uma nova contratação não substitui o contrato atual. Para subir de plano, a mudança abre nos {UPGRADE_WINDOW_DAYS} dias antes da renovação; descer de plano não está disponível.</Text> : null}
      {pendingContract ? <Text style={styles.muted}>Há uma contratação pendente. Retome a oferta correspondente à fatura já gerada.</Text> : null}
      {stalePending ? <Text testID="iron-stale-pending" style={styles.muted}>A contratação iniciada antes não corresponde a um plano vigente. Escolha um plano abaixo para contratar.</Text> : null}
      {offersError ? <Text testID="iron-cakto-offers-unavailable" style={styles.warning}>{offersError}</Text> : null}
      {offers.map((offer) => <View key={offer.planCode + ':' + offer.interval} style={styles.offerRow}>
        <View style={styles.offerHeading}>
          <Text style={styles.offerTitle}>{offer.name} · {offer.interval === 'monthly' ? 'Mensal' : 'Anual'}</Text>
          <Text style={styles.offerPrice}>{money(offer.amountMinor, offer.currency)}</Text>
        </View>
        {upgradeAtRenewal(offer) ? <UpgradeAtRenewal offer={offer} upgrade={upgradeAtRenewal(offer)!}
          loading={checkoutLoading} resume={checkoutPendingKey === offerAttemptKey(offer)}
          onPress={() => { void beginCheckout(offer); }} /> : <TouchableOpacity testID={'iron-cakto-buy-' + offer.planCode} accessibilityRole="button"
          accessibilityState={{ disabled: checkoutLoading || !canOpenOffer(offer) }}
          disabled={checkoutLoading || !canOpenOffer(offer)} style={[styles.button, (checkoutLoading || !canOpenOffer(offer)) && styles.disabled]}
          onPress={() => { void beginCheckout(offer); }}>
          <Text style={styles.buttonText}>{checkoutLoading ? 'Preparando...' : !canOpenOffer(offer) ? 'Indisponível para o contrato atual' : pendingContract || checkoutPendingKey === offerAttemptKey(offer) ? 'Retomar checkout na Cakto' : 'Contratar na Cakto'}</Text>
        </TouchableOpacity>}
      </View>)}
      {checkoutPendingKey ? <Text testID="iron-cakto-await-webhook" style={styles.warning}>Pagamento aguardando confirmação oficial. Use “Atualizar situação” após a aprovação.</Text> : null}
    </GlowCard> : null}
        {authority && !loading ? <>
      <GlowCard style={styles.card}>
        <Text style={styles.title}>Minha assinatura</Text>
        {canonical ? (canonical.subscription ? <>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Plano contratado</Text>
            <Text testID="saas-billing-canonical-plan" style={styles.statusValue}>
              {canonical.subscription.planName ?? 'Plano comercial registrado'}
              {canonical.subscription.interval === 'monthly' ? ' · Mensal' : canonical.subscription.interval === 'yearly' ? ' · Anual' : ''}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Situação comercial</Text>
            <Text testID="saas-billing-canonical-status" style={styles.statusValue}>
              {statusLabel(canonical.subscription.status.toUpperCase())}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Cobertura paga registrada até</Text>
            <Text style={styles.statusValue}>{readableDate(canonical.subscription.paidThrough)}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Próxima renovação confirmada</Text>
            <Text testID="iron-next-renewal" style={styles.statusValue}>{canonical.subscription.nextPaymentAt ? readableDate(canonical.subscription.nextPaymentAt) : 'Não informada pelo serviço de cobrança'}</Text>
          </View>
          <Text style={styles.muted}>Dados consultados em {readableDate(canonical.checkedAt)}. A cobertura registrada não confirma a próxima cobrança.</Text>
          {canonical.subscription.scheduleObservedAt ? <Text style={styles.muted}>Agenda de cobrança consultada em {readableDate(canonical.subscription.scheduleObservedAt)}.</Text> : null}
          {canPurchase && canonical.subscription.caktoManagementAvailable === true && ['active', 'past_due', 'pending', 'suspended'].includes(canonical.subscription.status.toLowerCase()) ? <>
            <TouchableOpacity testID="iron-cakto-manage-subscription" accessibilityRole="button"
              style={styles.button} onPress={() => { void openSubscriptionManagement(); }}>
              <Text style={styles.buttonText}>Gerenciar ou cancelar na Cakto</Text>
            </TouchableOpacity>
            <Text style={styles.muted}>O portal oficial solicita o e-mail da compra. O IRON não cancela ou altera o plano localmente; consulte a situação após a confirmação.</Text>
          </> : null}
        </> : <Text testID="saas-billing-canonical-empty" style={styles.muted}>
          Ainda não há um plano pago contratado para esta academia. Se ela está no período gratuito, a situação aparece no quadro Teste grátis.
        </Text>) : <Text testID="saas-billing-command-unavailable" style={styles.warning}>
          {canonicalError || 'Posição comercial oficial ainda não disponível.'}
        </Text>}
      </GlowCard>
      {canonical ? <GlowCard style={styles.card}>
        <Text style={styles.title}>Faturas</Text>
        <Text style={styles.muted}>Faturas registradas para sua academia. O recibo de pagamento é enviado pela Cakto ao e-mail original da compra; não substitui a nota fiscal.</Text>
        {canonical.historyTruncated === true ? <Text style={styles.muted}>Exibindo as 24 faturas mais recentes.</Text> : canonical.historyTruncated == null ? <Text style={styles.muted}>A consulta não informa se o histórico está completo.</Text> : null}
        {canonical.invoices.length ? canonical.invoices.map((invoice, index) => <View key={index} style={styles.invoice}>
          <View style={styles.invoiceHeader}>
            <Text style={styles.invoiceTitle}>{statusLabel(invoice.status.toUpperCase())}</Text>
            <Text style={styles.invoiceTitle}>{money(invoice.amountMinor, invoice.currency)}</Text>
          </View>
          <Text style={styles.muted}>Data da fatura: {readableDate(invoice.createdAt)} · Período até: {readableDate(invoice.periodEnd)}</Text>
          {invoice.recordedPaymentStatus ? <Text testID={'iron-invoice-payment-' + index} style={styles.muted}>Pagamento: {statusLabel(invoice.recordedPaymentStatus.toUpperCase())} · Registro: {readableDate(invoice.paymentRecordedAt)}</Text> : null}
          {canPurchase && invoice.receiptReference ? <TouchableOpacity testID={'iron-receipt-resend-' + index} accessibilityRole="button" accessibilityState={{disabled:receiptBusy}} disabled={receiptBusy} style={[styles.button,receiptBusy&&styles.disabled]} onPress={()=>{void resendReceipt(invoice.receiptReference!);}}><Text style={styles.buttonText}>{receiptBusy?'Solicitando…':'Reenviar comprovante ao e-mail da compra'}</Text></TouchableOpacity> : null}
        </View>) : <Text style={styles.muted}>Nenhuma fatura registrada para esta academia.</Text>}
      </GlowCard> : <GlowCard style={styles.card}>
        <Text style={styles.title}>Registros anteriores da assinatura</Text>
        <Text style={styles.muted}>{legacy
          ? 'Histórico antigo, somente para consulta. Não representa a situação atual da assinatura.'
          : 'Histórico antigo, somente para consulta. Confirme cobranças e pagamentos em Minha assinatura.'}</Text>
        {billing === null ? <Text testID="saas-billing-legacy-unavailable" style={styles.warning}>
          Histórico anterior indisponível nesta consulta. Não representa ausência de assinatura ou faturas.
        </Text> : agreement ? <>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Status no registro antigo</Text>
            <Text testID="saas-billing-state" style={styles.statusValue}>{statusLabel(agreement.status)}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Plano no registro antigo</Text>
            <Text style={styles.statusValue}>{agreement.price?.planVersion?.productPlan?.name ?? 'Não informado'}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Próxima data no registro antigo</Text>
            <Text style={styles.statusValue}>{readableDate(agreement.nextBillingAt)}</Text>
          </View>
        </> : <Text testID="saas-billing-legacy-absence" style={styles.muted}>
          Nenhum histórico de assinatura encontrado no módulo antigo. Isso não significa que sua academia não tenha assinatura.
        </Text>}
      </GlowCard>}
      {!canonical ? <GlowCard style={styles.card}>
        <Text style={styles.title}>Histórico de faturas do IRON</Text>
        <Text style={styles.muted}>Registros do módulo anterior, disponibilizados somente para consulta. Eles não substituem as faturas oficiais da assinatura.</Text>
        {billing === null ? <Text style={styles.warning}>Histórico anterior de faturas indisponível nesta consulta.</Text> : invoices.length ? invoices.slice(0, 24).map((invoice) => <View key={invoice.id} style={styles.invoice}>
          <View style={styles.invoiceHeader}>
            <Text style={styles.invoiceTitle}>{statusLabel(invoice.status)}</Text>
            <Text style={styles.invoiceTitle}>{money(invoice.amountDueMinor, invoice.currency)}</Text>
          </View>
          <Text style={styles.muted}>Vencimento: {readableDate(invoice.dueAt)} · Valor pago registrado: {money(invoice.amountPaidMinor, invoice.currency)}</Text>
        </View>) : <Text style={styles.muted}>Nenhuma fatura encontrada no módulo antigo. Confirme a situação atual em Minha assinatura.</Text>}
      </GlowCard> : null}
    </> : null}
  </View>;
}
const styles = StyleSheet.create({
  card: { padding: 16, marginBottom: 12, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  heading: { flexGrow: 1, flexBasis: 190, gap: 4 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  muted: { color: '#c3cfdd', fontSize: 14, lineHeight: 21 },
  warning: { color: '#f3c18b', fontSize: 12, lineHeight: 18 },
  error: { color: '#fca5a5', fontSize: 12 },
  authority: { backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8 },
  authorityTitle: { color: colors.text, fontWeight: '800', fontSize: 13 },
  button: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, justifyContent: 'center', backgroundColor: colors.accent, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9 },
  buttonText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
  disabled: { opacity: 0.45 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: 1, borderBottomColor: '#29384c', paddingVertical: 10 },
  statusLabel: { color: '#c3cfdd', fontSize: 13, flexShrink: 1 },
  statusValue: { color: '#f0f7fa', fontWeight: '800', fontSize: 12, textAlign: 'right', flexShrink: 1 },
  offerRow: { paddingVertical: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: '#29384c' },
  offerHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  offerTitle: { color: '#F0F7FF', fontSize: 14, fontWeight: '700' },
  offerPrice: { color: colors.accent, fontSize: 15, fontWeight: '800' },
  invoice: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#29384c', gap: 6 },
  invoiceHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  invoiceTitle: { color: '#eff7fa', fontWeight: '700', fontSize: 13 },
});
