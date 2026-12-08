import React, { useMemo, useState } from 'react';
import { dedupeExercises, levelLabel } from '../utils/labels';
import { Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../services/api';
import { GlowCard } from './GlowCard';
import { IronBarChart } from './charts';

type Exercise = {
  id: string; name: string; muscleGroup?: string | null; movement?: string | null; level?: string | null;
  videoUrl?: string | null; contraindications?: unknown;
  _count?: { workoutExercises?: number };
};
type Equipment = { id: string; name?: string; catalogItem?: { name?: string }; exerciseMapping?: unknown };
function Action({ label, testID, disabled, onPress }: {
  label: string; testID?: string; disabled?: boolean; onPress: () => void;
}) {
  return <TouchableOpacity testID={testID} accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
}
function fold(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim(); }
function sameKey(a: string, b: string) { return fold(a) === fold(b); }
function uniqueByKey(values: string[]) {
  const map = new Map<string, string>();
  for (const v of values) { const k = fold(v); const cur = map.get(k); if (!cur || /[^\x00-\x7f]/.test(v)) map.set(k, cur && /[^\x00-\x7f]/.test(cur) ? cur : v); }
  return [...map.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
const GROUP_FIX: Record<string, string> = { biceps: 'Bíceps', triceps: 'Tríceps', gluteos: 'Glúteos', quadriceps: 'Quadríceps', abdomen: 'Abdômen' };
function groupLabel(value: string) { return GROUP_FIX[fold(value)] ?? value; }
function warning(value: unknown): string[] {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.filter((x): x is string => typeof x === 'string').slice(0, 12);
  const item = value as Record<string, unknown>;
  const lines: string[] = [];
  for (const key of ['notes', 'description', 'warning', 'restrictions']) {
    if (typeof item[key] === 'string') lines.push(item[key] as string);
  }
  if (Array.isArray(item.conditions)) {
    lines.push(...item.conditions.filter((x): x is string => typeof x === 'string').slice(0, 12));
  }
  return lines;
}
export function ExercisesLibraryPanel({ exercises, canCreate, onUpdated, platformCatalog = false, beforeCreate }: {
  exercises: Exercise[]; canCreate: boolean; onUpdated: () => Promise<void>;
  platformCatalog?: boolean; beforeCreate?: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [level, setLevel] = useState('');
  const [serverRows, setServerRows] = useState<Exercise[] | null>(null);
  const [compatible, setCompatible] = useState<Record<string, Equipment[]>>({});
  const [selectedExerciseId, setSelectedExerciseId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [movement, setMovement] = useState('');
  const [newLevel, setNewLevel] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [caution, setCaution] = useState('');

  // Grupos/níveis iguais com grafia diferente ("Biceps"/"Bíceps", "Intermediario") viram uma opção só.
  const groups = useMemo(() => uniqueByKey(exercises.map((x) => x.muscleGroup).filter((x): x is string => !!x).map(groupLabel)), [exercises]);
  const levels = useMemo(() => uniqueByKey(exercises.map((x) => x.level).filter((x): x is string => !!x).map((l) => levelLabel(l))), [exercises]);
  const [pageSize, setPageSize] = useState(60);
  const filtered = dedupeExercises(serverRows ?? exercises).filter((x) =>
    (!group || (x.muscleGroup && sameKey(groupLabel(x.muscleGroup), group))) && (!level || (x.level && sameKey(levelLabel(x.level), level))) &&
    [x.name, x.muscleGroup, x.movement].some((v) => (v ?? '').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))),
  );
  const visible = filtered.slice(0, pageSize);
  const validVideo = !videoUrl.trim() || /^https:\/\//i.test(videoUrl.trim());

  async function searchLibrary() {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api(`/exercises${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
      setServerRows(Array.isArray(result) ? result : []);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível pesquisar exercícios.');
    } finally { setBusy(false); }
  }
  async function loadCompatible(id: string) {
    setSelectedExerciseId(id);
    setBusy(true); setError('');
    try {
      const result = await api(`/equipments/exercises/${id}/compatible`);
      setCompatible((current) => ({ ...current, [id]: Array.isArray(result) ? result : [] }));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Compatibilidade indisponível.');
    } finally { setBusy(false); }
  }
  async function createExercise() {
    if (!canCreate || !name.trim() || !validVideo || busy) return;
    if (platformCatalog && !beforeCreate) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (beforeCreate) await beforeCreate();
      await api('/exercises', undefined, { method: 'POST', body: JSON.stringify({
        name: name.trim(),
        ...(newGroup.trim() ? { muscleGroup: newGroup.trim() } : {}),
        ...(movement.trim() ? { movement: movement.trim() } : {}),
        ...(newLevel.trim() ? { level: newLevel.trim() } : {}),
        ...(videoUrl.trim() ? { videoUrl: videoUrl.trim() } : {}),
        ...(caution.trim() ? { contraindications: { notes: caution.trim() } } : {}),
      }) });
      setName(''); setNewGroup(''); setMovement(''); setNewLevel(''); setVideoUrl(''); setCaution('');
      setServerRows(null);
      setNotice('Exercício registrado na biblioteca canônica.');
      await onUpdated();
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Falha ao criar exercício.');
    } finally { setBusy(false); }
  }

  return <View>
    <GlowCard style={styles.card}>
      <Text style={styles.heading}>Biblioteca de exercícios</Text>
      <Text style={styles.muted}>{platformCatalog ? 'Curadoria global da FM Tecnologia. A publicação afeta todas as academias e exige confirmação administrativa.' : 'Pesquise exercícios globais e identifique equipamentos compatíveis do inventário da academia. O cadastro global é governado pela FM Tecnologia. Onde não houver vídeo associado, a busca no YouTube ajuda na curadoria; resultados de busca não são demonstrações validadas.'}</Text>
      {exercises.length ? <IronBarChart orientation="horizontal" showAverage={false} testID="exercise-group-chart"
        accessibilityLabel="Exercícios da biblioteca por grupo muscular"
        bars={(() => {
          const counts = new Map<string, number>();
          for (const x of exercises) { const key = x.muscleGroup ? groupLabel(x.muscleGroup) : 'Sem grupo definido'; counts.set(key, (counts.get(key) ?? 0) + 1); }
          return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
        })()} /> : null}
      <TextInput testID="exercise-search" value={search} onChangeText={setSearch} style={styles.input}
        placeholder="Buscar pelo exercício ou movimento" placeholderTextColor="#64748b" />
      <View style={styles.actions}>
        <Action label="Pesquisar na biblioteca" testID="exercise-search-server" disabled={busy}
          onPress={() => { void searchLibrary(); }} />
        <Action label="Limpar" onPress={() => { setSearch(''); setGroup(''); setLevel(''); setServerRows(null); }} />
      </View>
      <Text style={styles.muted}>Grupo muscular</Text>
      <ScrollView horizontal contentContainerStyle={styles.actions}>
        <Action label="Todos" onPress={() => setGroup('')} />
        {groups.map((g) => <Action key={g} label={g} onPress={() => setGroup(g)} />)}
      </ScrollView>
      <Text style={styles.muted}>Nível</Text>
      <ScrollView horizontal contentContainerStyle={styles.actions}>
        <Action label="Todos" onPress={() => setLevel('')} />
        {levels.map((l) => <Action key={l} label={l} onPress={() => setLevel(l)} />)}
      </ScrollView>
      <Text style={styles.muted}>Exibindo {visible.length} de {filtered.length} exercício(s)</Text>
      <View style={styles.grid}>{visible.map((x) => {
        const notes = warning(x.contraindications);
        const hasVideo = typeof x.videoUrl === 'string' && /^https:\/\//i.test(x.videoUrl);
        return <View key={x.id} style={styles.card2}>
          <Text style={styles.exerciseName}>{x.name}</Text>
          <Text style={styles.muted}>
            {[x.muscleGroup ? groupLabel(x.muscleGroup) : null, x.movement, x.level ? levelLabel(x.level) : null].filter(Boolean).join(' · ') || 'Grupo, movimento e nível a definir na curadoria'}
          </Text>
          {!platformCatalog && typeof x._count?.workoutExercises === 'number' ? <Text style={styles.muted}>Utilizado em {x._count.workoutExercises} prescrição(ões) de treino nesta academia.</Text> : null}
          {notes.length ? <View style={styles.caution}>
            <Text style={styles.cautionTitle}>Contraindicações e cuidados</Text>
            {notes.map((n, i) => <Text key={i} style={styles.muted}>{n}</Text>)}
          </View> : null}
          <View style={styles.actions}>
            {hasVideo ? <Action testID={`exercise-video-${x.id}`} label="Abrir vídeo" onPress={() => { void Linking.openURL(x.videoUrl as string).catch(() => setError('Não foi possível abrir o vídeo.')); }} /> : null}
            {!hasVideo ? <Action testID={`exercise-video-discover-${x.id}`} label="Pesquisar demonstração no YouTube"
              onPress={() => { void Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(x.name + ' execução correta exercício')}`).catch(() => setError('Não foi possível abrir a pesquisa de vídeos.')); }} /> : null}
            {!platformCatalog ? <Action testID={`exercise-compatibility-${x.id}`} label="Ver equipamentos compatíveis"
              disabled={busy} onPress={() => { void loadCompatible(x.id); }} /> : null}
          </View>
          {selectedExerciseId === x.id && compatible[x.id] ? <View style={styles.compat}>
            <Text style={styles.white}>Compatibilidade com o inventário</Text>
            {compatible[x.id].length ? compatible[x.id].map((e) => <Text key={e.id} style={styles.muted}>
              {e.catalogItem?.name ?? e.name ?? 'Equipamento'}
            </Text>) : <Text style={styles.muted}>Nenhum equipamento compatível no inventário atual.</Text>}
          </View> : null}
        </View>;
      })}</View>
      {visible.length === 0 ? <Text style={styles.muted}>Nenhum exercício corresponde aos filtros.</Text> : null}
      {filtered.length > visible.length ? <Action testID="exercise-show-more" label={`Mostrar mais ${Math.min(60, filtered.length - visible.length)} exercício(s)`}
        onPress={() => setPageSize((current) => current + 60)} /> : null}
    </GlowCard>
    {canCreate ? <GlowCard style={styles.card}>
      <Text style={styles.heading}>Cadastrar exercício</Text>
      <Text style={styles.muted}>Publicação no catálogo global. Confirme a técnica, contraindicações e direitos de uso de qualquer vídeo antes de cadastrar.</Text>
      <TextInput testID="exercise-name" placeholder="Nome do exercício" value={name} onChangeText={setName}
        placeholderTextColor="#64748b" style={styles.input} />
      <TextInput placeholder="Grupo muscular" value={newGroup} onChangeText={setNewGroup}
        placeholderTextColor="#64748b" style={styles.input} />
      <TextInput placeholder="Movimento" value={movement} onChangeText={setMovement}
        placeholderTextColor="#64748b" style={styles.input} />
      <TextInput placeholder="Nível" value={newLevel} onChangeText={setNewLevel}
        placeholderTextColor="#64748b" style={styles.input} />
      <TextInput placeholder="URL HTTPS do vídeo (opcional)" value={videoUrl} onChangeText={setVideoUrl}
        placeholderTextColor="#64748b" style={styles.input} />
      <TextInput placeholder="Contraindicações e observações de segurança" value={caution} onChangeText={setCaution}
        placeholderTextColor="#64748b" style={styles.input} />
      {!validVideo ? <Text testID="exercise-video-error" style={styles.error}>Informe endereço de vídeo HTTPS válido.</Text> : null}
      <Action label={busy ? 'Salvando…' : 'Criar exercício'} testID="exercise-create" disabled={busy || !name.trim() || !validVideo}
        onPress={() => { void createExercise(); }} />
    </GlowCard> : null}
    {notice ? <Text testID="exercise-success" style={styles.accent}>{notice}</Text> : null}
    {error ? <Text testID="exercise-error" style={styles.error}>{error}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, marginBottom: 12, gap: 10 }, heading: { color: '#F1F5F9', fontSize: 17, fontWeight: '800' },
  white: { color: '#f8fafc', fontSize: 13, fontWeight: '700' }, exerciseName: { color: '#f8fafc', fontSize: 15, fontWeight: '800' },
  muted: { color: '#94a3b8', fontSize: 12, lineHeight: 18 }, accent: { color: '#2BF47A', fontSize: 12 },
  input: { color: '#f8fafc', backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 9, padding: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  card2: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.14)', borderRadius: 12, padding: 14, gap: 6 },
  entry: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: 'rgba(148, 163, 184, 0.14)', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { alignSelf: 'flex-start', padding: 10, borderRadius: 9, backgroundColor: '#121826', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)' },
  buttonText: { color: '#2BF47A', fontSize: 12, fontWeight: '700' }, disabled: { opacity: 0.45 },
  compat: { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 10, padding: 10, gap: 5 },
  caution: { borderLeftWidth: 2, borderLeftColor: '#eab308', paddingLeft: 10, gap: 4 },
  cautionTitle: { color: '#fde68a', fontSize: 12, fontWeight: '700' },
  error: { color: '#fca5a5', fontSize: 12, padding: 8 },
});
