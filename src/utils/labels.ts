const LEVELS: Record<string, string> = {
  INICIANTE: 'Iniciante', BEGINNER: 'Iniciante',
  INTERMEDIARIO: 'Intermediário', INTERMEDIATE: 'Intermediário', Intermediario: 'Intermediário',
  AVANCADO: 'Avançado', ADVANCED: 'Avançado', Avancado: 'Avançado',
};

/** Nível de treino legível (os códigos internos não aparecem para o usuário). */
export function levelLabel(value: string | null | undefined, fallback = 'Não informado'): string {
  if (!value) return fallback;
  return LEVELS[value] ?? LEVELS[value.toUpperCase()] ?? value;
}

/** "10–12 repetições"; quando a prescrição já traz a unidade ("15–20 s", "8 por lado"), não repete a palavra. */
export function repsLabel(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '— repetições';
  const text = String(value).trim();
  return /^[\d\s–\-xX]+$/.test(text) ? `${text} repetições` : text;
}
