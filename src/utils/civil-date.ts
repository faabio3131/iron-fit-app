/**
 * Datas civis (nascimento, vencimento, dia de agendamento) chegam do backend
 * como "AAAA-MM-DD" ou meia-noite UTC. Formatá-las no fuso do navegador
 * (UTC−3) recuava um dia (12/04 aparecia 11/04). Nesses casos o dia é lido
 * em UTC; demais instantes seguem o fuso local.
 */
const CIVIL = /^\d{4}-\d{2}-\d{2}(T00:00:00(\.0+)?Z)?$/;

export function formatCivilDate(value: string | null | undefined, fallback = 'Não informado'): string {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString('pt-BR', CIVIL.test(value) ? { timeZone: 'UTC' } : undefined);
}
