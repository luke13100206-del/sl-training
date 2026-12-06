import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { errMsg } from '../lib/utils';
import { Empty, Field, Modal, PageLoader, Spinner } from './ui';

export interface Meal {
  id: string;
  position: number;
  name: string;
  meal_time: string | null;
  main_meal: string;
  substitutions: string | null;
}

const MEAL_NAMES = ['Café da manhã', 'Lanche da manhã', 'Pré-treino', 'Almoço', 'Lanche da tarde', 'Pós-treino', 'Jantar', 'Ceia'];

/** Editor de dieta (administrador): refeições, substituições e informações adicionais. */
export default function DietEditor({ studentId }: { studentId: string }) {
  const toast = useToast();
  const [planId, setPlanId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [extra, setExtra] = useState('');
  const [meals, setMeals] = useState<Meal[] | null>(null);
  const [modal, setModal] = useState<null | { meal?: Meal }>(null);
  const [savingInfo, setSavingInfo] = useState(false);

  const load = useCallback(async () => {
    const { data: p, error } = await supabase.from('diet_plans').select('*').eq('student_id', studentId).maybeSingle();
    if (error) toast.error(errMsg(error));
    setPlanId(p?.id ?? null);
    setTitle(p?.title ?? '');
    setExtra(p?.extra_info ?? '');
    if (p) {
      const { data: m } = await supabase.from('diet_meals').select('*').eq('diet_plan_id', p.id).order('position');
      setMeals((m ?? []) as Meal[]);
    } else setMeals([]);
  }, [studentId]);
  useEffect(() => { load(); }, [load]);

  async function ensurePlan(): Promise<string> {
    if (planId) return planId;
    const { data, error } = await supabase.from('diet_plans').insert({ student_id: studentId }).select('id').single();
    if (error) throw error;
    setPlanId(data.id);
    return data.id as string;
  }

  async function saveInfo() {
    setSavingInfo(true);
    try {
      const id = await ensurePlan();
      const { error } = await supabase.from('diet_plans').update({ title: title.trim() || null, extra_info: extra.trim() || null, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
      toast.success('Informações da dieta salvas.');
    } catch (x) { toast.error(errMsg(x)); } finally { setSavingInfo(false); }
  }

  async function saveMeal(v: { name: string; meal_time: string; main_meal: string; substitutions: string }) {
    const id = await ensurePlan();
    const payload = { name: v.name.trim(), meal_time: v.meal_time || null, main_meal: v.main_meal.trim(), substitutions: v.substitutions.trim() || null };
    const editing = modal?.meal;
    if (editing) {
      const { error } = await supabase.from('diet_meals').update(payload).eq('id', editing.id);
      if (error) throw error;
    } else {
      const pos = meals && meals.length ? Math.max(...meals.map((m) => m.position)) + 1 : 0;
      const { error } = await supabase.from('diet_meals').insert({ ...payload, diet_plan_id: id, position: pos });
      if (error) throw error;
    }
    await supabase.from('diet_plans').update({ updated_at: new Date().toISOString() }).eq('id', id);
    toast.success(editing ? 'Refeição atualizada.' : 'Refeição adicionada.');
    setModal(null);
    await load();
  }

  async function move(i: number, dir: -1 | 1) {
    if (!meals) return;
    const a = meals[i], b = meals[i + dir];
    if (!b) return;
    const r1 = await supabase.from('diet_meals').update({ position: b.position === a.position ? i + dir : b.position }).eq('id', a.id);
    const r2 = await supabase.from('diet_meals').update({ position: b.position === a.position ? i : a.position }).eq('id', b.id);
    if (r1.error || r2.error) toast.error(errMsg(r1.error ?? r2.error));
    await load();
  }

  async function remove(m: Meal) {
    if (!window.confirm(`Excluir a refeição "${m.name}"?`)) return;
    const { error } = await supabase.from('diet_meals').delete().eq('id', m.id);
    if (error) return toast.error(errMsg(error));
    toast.success('Refeição excluída.');
    load();
  }

  if (!meals) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <Field label="Título do plano alimentar (opcional)">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Dieta de hipertrofia — 2.800 kcal" />
        </Field>
        <Field label="Informações adicionais (água, suplementos, observações...)">
          <textarea className="input min-h-[110px]" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={'Ex.: Beber 3 L de água por dia.\nWhey 30 g após o treino.\nEvitar frituras e refrigerante.'} />
        </Field>
        <div className="flex justify-end">
          <button className="btn btn-ghost" onClick={saveInfo} disabled={savingInfo}>{savingInfo ? <Spinner /> : <Save size={16} />} Salvar informações</button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-bold">Refeições</h3>
        <button className="btn btn-primary btn-sm" onClick={() => setModal({})}><Plus size={14} /> Nova refeição</button>
      </div>

      {meals.length === 0 ? (
        <Empty text="Nenhuma refeição cadastrada. Clique em “Nova refeição” para começar." />
      ) : (
        <ul className="space-y-3">
          {meals.map((m, i) => (
            <li key={m.id} className="card space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{m.name}</p>
                  {m.meal_time && <p className="text-xs text-muted">{m.meal_time}</p>}
                </div>
                <div className="flex gap-1">
                  <button className="btn btn-ghost btn-sm !px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp size={14} /></button>
                  <button className="btn btn-ghost btn-sm !px-2" disabled={i === meals.length - 1} onClick={() => move(i, 1)} aria-label="Descer"><ArrowDown size={14} /></button>
                  <button className="btn btn-ghost btn-sm !px-2" onClick={() => setModal({ meal: m })} aria-label="Editar"><Pencil size={14} /></button>
                  <button className="btn btn-danger btn-sm !px-2" onClick={() => remove(m)} aria-label="Excluir"><Trash2 size={14} /></button>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm">{m.main_meal}</p>
              {m.substitutions && (
                <div className="rounded-xl bg-bg p-3">
                  <p className="text-xs font-semibold text-brand">Substituições</p>
                  <p className="whitespace-pre-wrap text-sm text-muted">{m.substitutions}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.meal ? 'Editar refeição' : 'Nova refeição'} wide>
        {modal && <MealForm key={modal.meal?.id ?? 'new'} initial={modal.meal} onSubmit={saveMeal} onCancel={() => setModal(null)} />}
      </Modal>
    </div>
  );
}

function MealForm({ initial, onSubmit, onCancel }: {
  initial?: Meal;
  onSubmit: (v: { name: string; meal_time: string; main_meal: string; substitutions: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [v, setV] = useState({ name: initial?.name ?? '', meal_time: initial?.meal_time ?? '', main_meal: initial?.main_meal ?? '', substitutions: initial?.substitutions ?? '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!v.name.trim()) er.name = 'Informe o nome da refeição.';
    if (!v.main_meal.trim()) er.main = 'Descreva a refeição principal.';
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try { await onSubmit(v); } catch (x) { toast.error(errMsg(x)); } finally { setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Field label="Refeição *" error={err.name} className="col-span-2">
          <input className="input" list="meal-names" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ex.: Café da manhã" />
          <datalist id="meal-names">{MEAL_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        </Field>
        <Field label="Horário">
          <input className="input" type="time" value={v.meal_time} onChange={(e) => setV({ ...v, meal_time: e.target.value })} />
        </Field>
      </div>
      <Field label="Refeição principal *" error={err.main}>
        <textarea className="input min-h-[130px]" value={v.main_meal} onChange={(e) => setV({ ...v, main_meal: e.target.value })} placeholder={'Ex.:\n3 ovos mexidos\n2 fatias de pão integral\n1 banana'} />
      </Field>
      <Field label="Substituições (opcional)">
        <textarea className="input min-h-[100px]" value={v.substitutions} onChange={(e) => setV({ ...v, substitutions: e.target.value })} placeholder={'Ex.:\nPão integral → 4 colheres de aveia\nBanana → 1 maçã'} />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={saving}>{saving && <Spinner />} Salvar refeição</button>
      </div>
    </form>
  );
}
