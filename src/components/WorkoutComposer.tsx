import React, { useEffect, useMemo, useState } from 'react';
import { dedupeExercises, levelLabel } from '../utils/labels';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { api } from '../services/api';

type WorkoutTemplate = { id: string; name: string; ready: boolean; goal: string; level: string; weeklyFrequency: number; notes: string; missingExercises: string[]; missingEquipment: string[]; sessions: { name: string; exercises: { exerciseId: string; equipmentId?: string; sets: number; reps: string; restSeconds: number }[] }[] };

type Student = { id: string; name?: string };
type Exercise = { id: string; name: string; muscleGroup?: string | null };
type Assessment = { id: string; createdAt: string; weight?: number | null };
type PrescribedExercise = { exerciseId: string; equipmentId?: string; sets: string; reps: string; restSeconds: string; suggestedLoad: string };
type CompatibleEquipment = { id: string; name?: string; catalogItem?: { name?: string } };
type SessionDraft = { key: number; name: string; estimatedMinutes: string; exercises: PrescribedExercise[] };
const seed = (): SessionDraft[] => [{ key: 1, name: 'Sessão A', estimatedMinutes: '', exercises: [] }];

function Button({ label, onPress, disabled, testID }: {
  label: string; onPress: () => void; disabled?: boolean; testID?: string;
}) {
  return <TouchableOpacity accessibilityRole="button" testID={testID} disabled={disabled} onPress={onPress}
    style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
}
function Input({ label, value, onChangeText, testID }: {
  label: string; value: string; onChangeText: (v: string) => void; testID?: string;
}) {
  return <View style={styles.field}><Text style={styles.muted}>{label}</Text>
    <TextInput style={styles.input} testID={testID} value={value} onChangeText={onChangeText} placeholderTextColor="#64748b" />
  </View>;
}
function positiveInt(text: string) {
  if (!text.trim()) return undefined;
  const value = Number(text.trim());
  return Number.isInteger(value) && value > 0 ? value : null;
}
export function WorkoutComposer({ students, onUpdated }: {
  students: Student[]; onUpdated: () => Promise<void>;
}) {
  const [templates, setTemplates] = useState<WorkoutTemplate[] | null>(null);
  const [templateError, setTemplateError] = useState('');
  const [studentId, setStudentId] = useState('');
  const [assessmentId, setAssessmentId] = useState('');
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [exerciseLibrary, setExerciseLibrary] = useState<Exercise[]>([]);
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [exerciseLimit, setExerciseLimit] = useState(60);
  const [fetching, setFetching] = useState(false);
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState('');
  const [frequency, setFrequency] = useState('3');
  const [notes, setNotes] = useState('');
  const [sessions, setSessions] = useState<SessionDraft[]>(seed);
  const [selectedExerciseId, setSelectedExerciseId] = useState('');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
  const [compatibleExerciseId, setCompatibleExerciseId] = useState('');
  const [compatibleEquipment, setCompatibleEquipment] = useState<CompatibleEquipment[]>([]);
  const [loadingEquipment, setLoadingEquipment] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    api('/exercises').then((rows) => { if (mounted) setExerciseLibrary(Array.isArray(rows) ? rows : []); })
      .catch((e: unknown) => { if (mounted) setError(e instanceof Error ? e.message : 'Não foi possível carregar exercícios.'); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    let mounted = true;
    api('/workouts/templates').then(rows => { if (mounted) setTemplates(Array.isArray(rows) ? rows : []); })
      .catch(() => { if (mounted) setTemplateError('Modelos indisponíveis. Você pode montar o treino manualmente.'); });
    return () => { mounted = false; };
  }, []);
  function applyTemplate(template: WorkoutTemplate) {
    if (!template.ready || busy) return;
    setGoal(template.goal); setLevel(levelLabel(template.level, '')); setFrequency(String(template.weeklyFrequency));
    setNotes(template.notes); setError('');
    setSessions(template.sessions.map((session, index) => ({ key: index + 1, name: session.name, estimatedMinutes: '', exercises: session.exercises.map(exercise => ({ exerciseId: exercise.exerciseId, ...(exercise.equipmentId ? { equipmentId: exercise.equipmentId } : {}), sets: String(exercise.sets), reps: exercise.reps, restSeconds: String(exercise.restSeconds), suggestedLoad: '' })) })));
    setNotice('Modelo carregado para edição. Revise a avaliação, as restrições e a carga antes de salvar e aprovar.');
  }

  useEffect(() => {
    if (!studentId) return;
    let mounted = true;
    api(`/students/${studentId}/assessments`).then((rows) => {
      if (mounted) setAssessments(Array.isArray(rows) ? rows : []);
    }).catch((e: unknown) => {
      if (mounted) setError(e instanceof Error ? e.message : 'Não foi possível consultar avaliações.');
    }).finally(() => { if (mounted) setFetching(false); });
    return () => { mounted = false; };
  }, [studentId]);

  function chooseStudent(id: string) {
    setStudentId(id); setAssessmentId(''); setAssessments([]); setFetching(true); setError('');
  }
  function changeSession(key: number, update: Partial<SessionDraft>) {
    setSessions((rows) => rows.map((row) => row.key === key ? { ...row, ...update } : row));
  }
  async function loadCompatibleEquipment() {
    const exerciseId = selectedExerciseId;
    if (!exerciseId || loadingEquipment) return;
    setLoadingEquipment(true); setError(''); setSelectedEquipmentId('');
    setCompatibleExerciseId(''); setCompatibleEquipment([]);
    try {
      const rows = await api(`/equipments/exercises/${exerciseId}/compatible`);
      setCompatibleEquipment(Array.isArray(rows) ? rows.filter((item: CompatibleEquipment) => typeof item.id === 'string') : []);
      setCompatibleExerciseId(exerciseId);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Compatibilidade indisponível.');
    } finally { setLoadingEquipment(false); }
  }
  function addExercise(key: number) {
    if (!selectedExerciseId || !exerciseLibrary.some((row) => row.id === selectedExerciseId)) return;
    setSessions((rows) => rows.map((session) => session.key === key
      ? { ...session, exercises: [...session.exercises, { exerciseId: selectedExerciseId, ...(compatibleExerciseId === selectedExerciseId && selectedEquipmentId ? { equipmentId: selectedEquipmentId } : {}), sets: '3', reps: '12', restSeconds: '60', suggestedLoad: '' }] } : session));
  }
  function changeExercise(key: number, index: number, patch: Partial<PrescribedExercise>) {
    setSessions((rows) => rows.map((session) => session.key === key
      ? { ...session, exercises: session.exercises.map((entry, i) => i === index ? { ...entry, ...patch } : entry) } : session));
  }

  const invalid = useMemo(() =>
    positiveInt(frequency) === null || (positiveInt(frequency) ?? 0) > 14 ||
    sessions.some((session) => !session.name.trim() || session.exercises.length === 0 ||
      positiveInt(session.estimatedMinutes) === null ||
      session.exercises.some((exercise) =>
        positiveInt(exercise.sets) === null || exercise.reps.trim().length === 0 || exercise.reps.trim().length > 80 ||
        (exercise.restSeconds.trim() !== '' && (!Number.isInteger(Number(exercise.restSeconds)) || Number(exercise.restSeconds) < 0)),
      )), [frequency, sessions]);
  const ready = !!studentId && !invalid && sessions.length > 0 &&
    sessions.every((s) => s.exercises.length > 0) && exerciseLibrary.length > 0 && !busy && !fetching;

  async function create() {
    if (!ready) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const draft = await api('/workouts', undefined, { method: 'POST', body: JSON.stringify({
        studentId,
        ...(assessmentId ? { assessmentId } : {}),
        ...(goal.trim() ? { goal: goal.trim() } : {}),
        ...(level.trim() ? { level: level.trim() } : {}),
        ...(positiveInt(frequency) !== undefined ? { weeklyFrequency: Number(frequency) } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        sessions: sessions.map((s, i) => ({
          name: s.name.trim(), order: i + 1,
          ...(s.estimatedMinutes.trim() ? { estimatedMinutes: Number(s.estimatedMinutes) } : {}),
          exercises: s.exercises.map((entry, j) => ({
            exerciseId: entry.exerciseId, order: j + 1,
            ...(entry.equipmentId ? { equipmentId: entry.equipmentId } : {}),
            ...(entry.sets.trim() ? { sets: Number(entry.sets) } : {}),
            ...(entry.reps.trim() ? { reps: entry.reps.trim() } : {}),
            ...(entry.suggestedLoad.trim() ? { suggestedLoad: entry.suggestedLoad.trim() } : {}),
            ...(entry.restSeconds.trim() ? { restSeconds: Number(entry.restSeconds) } : {}),
          })),
        })),
      }) });
      if (draft?.status !== 'DRAFT') {
        throw new Error('O backend não confirmou a criação como rascunho; consulte os treinos antes de repetir.');
      }
      setNotice('Rascunho registrado. A aprovação humana é obrigatória antes da ativação.');
      setSessions(seed()); setGoal(''); setLevel(''); setNotes(''); setAssessmentId('');
      try {
        await onUpdated();
      } catch {
        setNotice('Rascunho registrado no backend, mas não foi possível atualizar a lista. Consulte os treinos antes de criar outro.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar o treino.');
    } finally { setBusy(false); }
  }

  return <GlowCard style={styles.card}>
    <Text style={styles.heading}>Workout Studio — criação manual</Text>
    <Text style={styles.muted}>Monte sessões e prescreva exercícios da biblioteca canônica. O treino inicia em rascunho, sem ativação automática.</Text>
    <Text style={styles.label}>Modelos de partida</Text>
    <Text style={styles.muted}>A biblioteca e os aparelhos operacionais da sua academia são conferidos pelo servidor. Revise cada ficha para o aluno antes da aprovação.</Text>
    {templateError ? <Text style={styles.muted}>{templateError}</Text> : templates === null ? <Text style={styles.muted}>Consultando modelos disponíveis…</Text> : templates.map(template => <View key={template.id}>
      <Button testID={`studio-template-${template.id}`} label={`Usar ${template.name}`} disabled={!template.ready || busy} onPress={() => applyTemplate(template)} />
      {!template.ready ? <Text style={styles.muted}>{template.missingExercises.length ? `Exercícios ausentes na biblioteca: ${template.missingExercises.join(', ')}. ` : ''}{template.missingEquipment.length ? `Selecione aparelhos compatíveis no inventário para: ${template.missingEquipment.join(', ')}.` : ''}</Text> : null}
    </View>)}
    <Text style={styles.label}>Aluno</Text>
    <View style={styles.actions}>{students.map((student) => <Button key={student.id}
      testID={`studio-student-${student.id}`} label={`${student.name ?? 'Aluno'}${student.id === studentId ? ' ✓' : ''}`}
      onPress={() => chooseStudent(student.id)} />)}</View>
    {fetching ? <ActivityIndicator color="#2BF47A" /> : null}
    {studentId && assessments.length ? <>
      <Text style={styles.label}>Avaliação de referência (opcional)</Text>
      <View style={styles.actions}>
        <Button label="Sem avaliação vinculada" onPress={() => setAssessmentId('')} />
        {assessments.slice(0, 8).map((a) => <Button key={a.id} testID={`studio-assessment-${a.id}`}
          label={`${new Date(a.createdAt).toLocaleDateString('pt-BR')}${assessmentId === a.id ? ' ✓' : ''}`}
          onPress={() => setAssessmentId(a.id)} />)}
      </View>
    </> : null}
    <View style={styles.form}>
      <Input label="Objetivo" value={goal} onChangeText={setGoal} />
      <Input label="Nível" value={level} onChangeText={setLevel} />
      <Input label="Frequência semanal (1–14)" testID="studio-frequency" value={frequency} onChangeText={setFrequency} />
      <Input label="Observações profissionais" value={notes} onChangeText={setNotes} />
    </View>
    <Text style={styles.label}>Biblioteca de exercícios</Text>
    <TextInput testID="studio-exercise-search" accessibilityLabel="Buscar exercício na biblioteca" placeholder="Buscar exercício (nome ou grupo muscular)"
      placeholderTextColor="#64748b" style={styles.input} value={exerciseQuery} onChangeText={(text) => { setExerciseQuery(text); setExerciseLimit(60); }} />
    {(() => {
      const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
      const q = fold(exerciseQuery.trim());
      const matching = dedupeExercises(exerciseLibrary as (Exercise & { id: string; name: string })[]).filter((exercise) => !q ||
        fold(exercise.name).includes(q) || fold(String((exercise as { muscleGroup?: string | null }).muscleGroup ?? '')).includes(q));
      return <>
        <Text style={styles.muted}>Exibindo {Math.min(exerciseLimit, matching.length)} de {matching.length} exercício(s).</Text>
        <View style={styles.actions}>{matching.slice(0, exerciseLimit).map((exercise) => <Button key={exercise.id}
      testID={`studio-exercise-${exercise.id}`}
      label={`${exercise.name}${selectedExerciseId === exercise.id ? ' ✓' : ''}`}
      onPress={() => { setSelectedExerciseId(exercise.id); setSelectedEquipmentId(''); setCompatibleExerciseId(''); setCompatibleEquipment([]); }} />)}</View>
        {matching.length > exerciseLimit ? <Button testID="studio-exercise-more" label={`Mostrar mais ${Math.min(60, matching.length - exerciseLimit)}`} onPress={() => setExerciseLimit((n) => n + 60)} /> : null}
      </>;
    })()}
    {selectedExerciseId ? <View style={styles.actions}>
      <Button testID="studio-compatibility-search" label="Buscar equipamentos compatíveis" disabled={loadingEquipment}
        onPress={() => { void loadCompatibleEquipment(); }} />
      {compatibleExerciseId === selectedExerciseId ? compatibleEquipment.map((equipment) => <Button key={equipment.id}
        testID={`studio-compatible-equipment-${equipment.id}`}
        label={`${equipment.catalogItem?.name ?? equipment.name ?? 'Equipamento'}${selectedEquipmentId === equipment.id ? ' ✓' : ''}`}
        onPress={() => setSelectedEquipmentId(equipment.id)} />) : null}
      {compatibleExerciseId === selectedExerciseId && !compatibleEquipment.length ? <Text style={styles.muted}>Nenhum equipamento compatível no inventário desta academia.</Text> : null}
    </View> : null}
    {!exerciseLibrary.length ? <Text style={styles.muted}>Exercícios indisponíveis. Atualize a biblioteca antes de prescrever.</Text> : null}
    {sessions.map((session, si) => <View key={session.key} style={styles.session}>
      <Input label={`Sessão ${si + 1}`} testID={`studio-session-name-${session.key}`} value={session.name}
        onChangeText={(name) => changeSession(session.key, { name })} />
      <Input label="Duração estimada (minutos)" value={session.estimatedMinutes}
        onChangeText={(estimatedMinutes) => changeSession(session.key, { estimatedMinutes })} />
      <Button testID={`studio-exercise-add-${session.key}`} label="Adicionar exercício selecionado"
        disabled={!selectedExerciseId} onPress={() => addExercise(session.key)} />
      {session.exercises.map((entry, i) => <View key={i} style={styles.exercise}>
        <Text style={styles.label}>{exerciseLibrary.find((e) => e.id === entry.exerciseId)?.name ?? 'Exercício'}</Text>
        <View style={styles.form}>
          <Input label="Séries" value={entry.sets} onChangeText={(sets) => changeExercise(session.key, i, { sets })} />
          <Input label="Repetições" value={entry.reps} onChangeText={(reps) => changeExercise(session.key, i, { reps })} />
          <Input label="Carga ou orientação" testID={`studio-exercise-load-${session.key}-${i}`} value={entry.suggestedLoad} onChangeText={(suggestedLoad) => changeExercise(session.key, i, { suggestedLoad })} />
          <Input label="Descanso (segundos)" value={entry.restSeconds} onChangeText={(restSeconds) => changeExercise(session.key, i, { restSeconds })} />
        </View>
        <Button label="Retirar exercício" testID={`studio-exercise-remove-${session.key}-${i}`}
          onPress={() => changeSession(session.key, { exercises: session.exercises.filter((_, j) => j !== i) })} />
      </View>)}
      {sessions.length > 1 ? <Button label="Remover sessão" testID={`studio-session-remove-${session.key}`}
        onPress={() => setSessions((rows) => rows.filter((x) => x.key !== session.key))} /> : null}
    </View>)}
    <Button label="Adicionar outra sessão" testID="studio-add-session" onPress={() =>
      setSessions((rows) => [...rows, { key: Math.max(...rows.map((x) => x.key)) + 1, name: `Sessão ${rows.length + 1}`, estimatedMinutes: '', exercises: [] }])} />
    {invalid ? <Text testID="studio-validation" style={styles.error}>Preencha os nomes de sessão, séries e valores numéricos válidos. Cada sessão precisa de exercícios.</Text> : null}
    <Button testID="manual-workout-create" label={busy ? 'Salvando rascunho…' : 'Criar rascunho com sessões'}
      disabled={!ready} onPress={() => { void create(); }} />
    {notice ? <Text testID="studio-notice" style={styles.success}>{notice}</Text> : null}
    {error ? <Text testID="studio-error" style={styles.error}>{error}</Text> : null}
  </GlowCard>;
}
const styles = StyleSheet.create({
  card: { padding: 16, gap: 10, marginBottom: 12 },
  heading: { color: '#F1F5F9', fontSize: 17, fontWeight: '800' },
  label: { color: '#e2e8f0', fontSize: 13, fontWeight: '700' },
  muted: { color: '#94a3b8', fontSize: 12, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  button: { paddingHorizontal: 10, paddingVertical: 8, borderColor: 'rgba(148, 163, 184, 0.24)', borderWidth: 1, borderRadius: 8, backgroundColor: '#121826', alignSelf: 'flex-start' },
  buttonText: { color: '#b5fccc', fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.45 },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  field: { flexGrow: 1, flexBasis: 160, gap: 4 },
  input: { backgroundColor: '#121826', color: '#f8fafc', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', padding: 10 },
  session: { borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.24)', borderRadius: 12, padding: 12, gap: 9 },
  exercise: { borderTopColor: 'rgba(148, 163, 184, 0.14)', borderTopWidth: 1, paddingVertical: 10, gap: 7 },
  error: { color: '#fca5a5', fontSize: 12 },
  success: { color: '#2BF47A', fontSize: 12 },
});
