import { FormEvent, useState } from 'react';
import { supabase } from '../lib/supabase';
import { adminApi } from '../lib/api';
import { useToast } from '../lib/toast';
import { GOALS, SEXES, errMsg, num } from '../lib/utils';
import type { Student } from '../lib/types';
import { Field, Spinner } from './ui';
import MediaField from './MediaField';

interface Props {
  student?: Student;
  onDone: () => void;
  onCancel: () => void;
}

export default function StudentForm({ student, onDone, onCancel }: Props) {
  const toast = useToast();
  const editing = Boolean(student);
  const [f, setF] = useState({
    full_name: student?.full_name ?? '',
    photo_url: student?.photo_url ?? (null as string | null),
    age: student?.age?.toString() ?? '',
    sex: student?.sex ?? '',
    weight_kg: student?.weight_kg?.toString() ?? '',
    height_cm: student?.height_cm?.toString() ?? '',
    goal: student?.goal ?? '',
    start_date: student?.start_date ?? new Date().toLocaleDateString('sv-SE'),
    notes: student?.notes ?? '',
    active: student?.active ?? true,
    username: '',
    password: '',
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean | null) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    const age = num(f.age), weight = num(f.weight_kg), height = num(f.height_cm);
    if (f.full_name.trim().length < 3) er.full_name = 'Informe o nome completo.';
    if (age !== null && (Number.isNaN(age) || age < 5 || age > 120)) er.age = 'Idade inválida.';
    if (weight !== null && (Number.isNaN(weight) || weight <= 0 || weight > 500)) er.weight = 'Peso inválido.';
    if (height !== null && (Number.isNaN(height) || height < 50 || height > 260)) er.height = 'Altura em cm (ex.: 175).';
    if (!editing) {
      if (!/^[a-z0-9._-]{3,30}$/.test(f.username.trim().toLowerCase())) er.username = '3–30 caracteres: letras, números, ponto, hífen ou _.';
      if (f.password.length < 8) er.password = 'Mínimo de 8 caracteres.';
    }
    setErr(er);
    if (Object.keys(er).length) return;

    const payload = {
      full_name: f.full_name.trim(),
      photo_url: f.photo_url,
      age, sex: f.sex || null, weight_kg: weight, height_cm: height,
      goal: f.goal || null, start_date: f.start_date || null, notes: f.notes.trim() || null, active: f.active,
    };
    setSaving(true);
    try {
      if (editing && student) {
        const { error } = await supabase.from('students').update(payload).eq('id', student.id);
        if (error) throw error;
        if (student.active !== f.active && student.user_id) await adminApi('set_active', { user_id: student.user_id, active: f.active });
        if (student.user_id) await supabase.from('profiles').update({ full_name: payload.full_name }).eq('id', student.user_id);
        toast.success('Aluno atualizado.');
      } else {
        await adminApi('create_student', { username: f.username.trim().toLowerCase(), password: f.password, student: payload });
        toast.success('Aluno cadastrado.');
      }
      onDone();
    } catch (x) {
      toast.error(errMsg(x));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <MediaField label="Foto de perfil" kind="image" folder="students" value={f.photo_url} onChange={(u) => set('photo_url', u)} onBusy={setBusy} />
      <Field label="Nome completo *" error={err.full_name}>
        <input className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Idade" error={err.age}>
          <input className="input" inputMode="numeric" value={f.age} onChange={(e) => set('age', e.target.value)} />
        </Field>
        <Field label="Sexo">
          <select className="input" value={f.sex} onChange={(e) => set('sex', e.target.value)}>
            <option value="">—</option>
            {Object.entries(SEXES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Peso atual (kg)" error={err.weight}>
          <input className="input" inputMode="decimal" value={f.weight_kg} onChange={(e) => set('weight_kg', e.target.value)} />
        </Field>
        <Field label="Altura (cm)" error={err.height}>
          <input className="input" inputMode="decimal" value={f.height_cm} onChange={(e) => set('height_cm', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Objetivo">
          <select className="input" value={f.goal} onChange={(e) => set('goal', e.target.value)}>
            <option value="">—</option>
            {Object.entries(GOALS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Data de início">
          <input className="input" type="date" value={f.start_date} onChange={(e) => set('start_date', e.target.value)} />
        </Field>
      </div>
      <Field label="Observações">
        <textarea className="input min-h-[80px]" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Lesões, restrições, preferências..." />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-[#C81925]" checked={f.active} onChange={(e) => set('active', e.target.checked)} />
        Aluno ativo (pode acessar o aplicativo)
      </label>
      {!editing && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
          <Field label="Usuário de acesso *" error={err.username}>
            <input className="input" autoCapitalize="none" value={f.username} onChange={(e) => set('username', e.target.value)} placeholder="ex.: joao.silva" />
          </Field>
          <Field label="Senha inicial *" error={err.password}>
            <input className="input" type="text" autoComplete="off" value={f.password} onChange={(e) => set('password', e.target.value)} placeholder="mín. 8 caracteres" />
          </Field>
        </div>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={saving || busy}>{saving && <Spinner />} {editing ? 'Salvar alterações' : 'Cadastrar aluno'}</button>
      </div>
    </form>
  );
}
