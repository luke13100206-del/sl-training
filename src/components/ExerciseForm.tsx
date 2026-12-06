import { FormEvent, useState } from 'react';
import type { ExerciseData } from '../lib/types';
import { EXECUTION_TYPES, MUSCLE_GROUPS, errMsg } from '../lib/utils';
import { useToast } from '../lib/toast';
import { Field, Spinner } from './ui';
import MediaField from './MediaField';

export const emptyExercise: ExerciseData = {
  name: '', muscle_group: 'Peito', photo_url: null, video_url: null, sets: 3, reps: '12',
  suggested_load: '', rest_seconds: 60, technical_notes: '', execution_type: 'normal',
};

interface Props {
  initial?: Partial<ExerciseData>;
  submitLabel?: string;
  showLibraryOption?: boolean;
  onSubmit: (v: ExerciseData, saveToLibrary: boolean) => Promise<void>;
  onCancel: () => void;
}

export default function ExerciseForm({ initial, submitLabel = 'Salvar', showLibraryOption, onSubmit, onCancel }: Props) {
  const toast = useToast();
  const [v, setV] = useState<ExerciseData>(() => {
    const out = { ...emptyExercise } as Record<string, unknown>;
    for (const k of Object.keys(emptyExercise)) if (initial && (initial as Record<string, unknown>)[k] !== undefined) out[k] = (initial as Record<string, unknown>)[k];
    return out as unknown as ExerciseData;
  });
  const [saveLib, setSaveLib] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const set = <K extends keyof ExerciseData>(k: K, val: ExerciseData[K]) => setV((p) => ({ ...p, [k]: val }));
  const groups = MUSCLE_GROUPS.includes(v.muscle_group) || !v.muscle_group ? MUSCLE_GROUPS : [...MUSCLE_GROUPS, v.muscle_group];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!v.name.trim()) er.name = 'Informe o nome do exercício.';
    if (!Number.isInteger(v.sets) || v.sets < 1 || v.sets > 20) er.sets = 'Séries entre 1 e 20.';
    if (!v.reps.trim()) er.reps = 'Informe as repetições (ex.: 12 ou 8-10).';
    if (!Number.isInteger(v.rest_seconds) || v.rest_seconds < 0 || v.rest_seconds > 900) er.rest = 'Descanso entre 0 e 900 s.';
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      await onSubmit(
        { ...v, name: v.name.trim(), reps: v.reps.trim(), suggested_load: v.suggested_load?.trim() || null, technical_notes: v.technical_notes?.trim() || null },
        saveLib,
      );
    } catch (x) {
      toast.error(errMsg(x));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nome do exercício *" error={err.name}>
        <input className="input" value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Supino inclinado com halteres" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Grupo muscular">
          <select className="input" value={v.muscle_group} onChange={(e) => set('muscle_group', e.target.value)}>
            {groups.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="Tipo de execução">
          <select className="input" value={v.execution_type} onChange={(e) => set('execution_type', e.target.value)}>
            {EXECUTION_TYPES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Séries *" error={err.sets}>
          <input className="input" type="number" inputMode="numeric" min={1} max={20} value={v.sets} onChange={(e) => set('sets', Number(e.target.value))} />
        </Field>
        <Field label="Repetições *" error={err.reps}>
          <input className="input" value={v.reps} onChange={(e) => set('reps', e.target.value)} placeholder="12 ou 8-10" />
        </Field>
        <Field label="Carga sugerida">
          <input className="input" value={v.suggested_load ?? ''} onChange={(e) => set('suggested_load', e.target.value)} placeholder="Ex.: 20 kg" />
        </Field>
        <Field label="Descanso (s)" error={err.rest}>
          <input className="input" type="number" inputMode="numeric" min={0} max={900} value={v.rest_seconds} onChange={(e) => set('rest_seconds', Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Observações técnicas">
        <textarea className="input min-h-[80px]" value={v.technical_notes ?? ''} onChange={(e) => set('technical_notes', e.target.value)} placeholder="Cadência, amplitude, postura..." />
      </Field>
      <MediaField label="Foto demonstrativa" kind="image" folder="exercises/photos" value={v.photo_url} onChange={(u) => set('photo_url', u)} onBusy={setBusy} />
      <MediaField label="Vídeo demonstrativo" kind="video" folder="exercises/videos" value={v.video_url} onChange={(u) => set('video_url', u)} onBusy={setBusy} />
      {showLibraryOption && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={saveLib} onChange={(e) => setSaveLib(e.target.checked)} className="h-4 w-4 accent-[#C81925]" />
          Salvar também na biblioteca de exercícios
        </label>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={saving || busy}>
          {saving && <Spinner />} {submitLabel}
        </button>
      </div>
    </form>
  );
}
