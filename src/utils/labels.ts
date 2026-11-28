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

function foldName(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim();
}

/**
 * A biblioteca global tem alguns nomes repetidos com outra grafia
 * ("Supino Reto com Barra" e "Supino reto com barra"). Mostra um só:
 * o que já é usado em treinos, depois o que tem vídeo, depois o de grafia normal.
 */
export function dedupeExercises<T extends { id: string; name: string; videoUrl?: string | null; _count?: { workoutExercises?: number } }>(rows: T[]): T[] {
  const best = new Map<string, T>();
  const score = (x: T) => (x._count?.workoutExercises ?? 0) * 100 + (x.videoUrl ? 10 : 0) + (/^[A-ZÀ-Ú][^A-ZÀ-Ú]*$/.test(x.name.replace(/\s[A-Z]{2,}\b/g, '')) ? 1 : 0);
  for (const row of rows) {
    const key = foldName(row.name);
    const current = best.get(key);
    if (!current || score(row) > score(current)) best.set(key, row);
  }
  const keep = new Set([...best.values()].map((x) => x.id));
  return rows.filter((x) => keep.has(x.id));
}
