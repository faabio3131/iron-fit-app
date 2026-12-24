/**
 * Política comercial pública do teste grátis do Iron Fit Core.
 *
 * Fonte: Termos de Uso versão 2026-11-28 (seção 2, "Teste grátis e contratação")
 * e Go-Live Bloco 1 do iron-fit-backend. Estes valores são apenas texto de
 * apresentação do cadastro. Os limites efetivos de uma academia já cadastrada
 * vêm sempre do backend (`/product-entitlements/tenant/current`).
 */
export const TRIAL_DAYS = 30;
export const TRIAL_ACTIVE_STUDENTS = 15;
export const TRIAL_AI_WORKOUTS = 10;
export const TRIAL_AI_ASSISTS = 20;

export const TERMS_URL = 'https://ironfitcore.com.br/termos/';
export const PRIVACY_URL = 'https://ironfitcore.com.br/privacidade/';

export const TRIAL_OFFER_TEXT =
  `${TRIAL_DAYS} dias grátis, sem cartão de crédito, com até ${TRIAL_ACTIVE_STUDENTS} alunos ativos.`;

/** Rótulos dos limites efetivos devolvidos pelo backend. */
export const TRIAL_LIMIT_LABELS: readonly (readonly [featureKey: string, label: string])[] = [
  ['commercial.trial_students_max', 'Alunos ativos'],
  ['ai.workout_monthly_max', 'Treinos gerados por IA no mês'],
  ['ai.advisory_monthly_max', 'Assistências de IA no mês'],
];

/** Ordem oficial dos planos: Start → Growth → Scale → Enterprise. */
export const PLAN_ORDER = ['start', 'growth', 'scale', 'enterprise'] as const;

export function planRank(name: string, planCode = ''): number {
  const haystack = (name + ' ' + planCode).toLowerCase().replace(/[_-]+/g, ' ');
  const index = PLAN_ORDER.findIndex((tier) => new RegExp('\\b' + tier + '\\b').test(haystack));
  return index < 0 ? PLAN_ORDER.length : index;
}
