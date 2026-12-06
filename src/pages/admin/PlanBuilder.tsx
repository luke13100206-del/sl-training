import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, CopyPlus, Dumbbell, Library, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { copyDay } from '../../lib/plans';
import { useToast } from '../../lib/toast';
import { DAY_LABELS, MUSCLE_GROUPS, WEEKDAYS, errMsg, thumbFor } from '../../lib/utils';
import type { ExerciseData, LibraryExercise, PlanDay, PlanExercise } from '../../lib/types';
import { Empty, Field, Modal, PageLoader, Spinner } from '../../components/ui';
import ExerciseForm from '../../components/ExerciseForm';

const pick = (e: ExerciseData): ExerciseData => ({
  name: e.name, muscle_group: e.muscle_group, photo_url: e.photo_url, video_url: e.video_url, sets: e.sets, reps: e.reps,
  suggested_load: e.suggested_load, rest_seconds: e.rest_seconds, technical_notes: e.technical_notes, execution_type: e.execution_type,
});

export default function PlanBuilder() {
  const { planId } = useParams();
  const toast = useToast();
  const [plan, setPlan] = useState<any>(null);
  const [days, setDays] = useState<PlanDay[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [p, d] = await Promise.all([
      supabase.from('plans').select('*, students(id,full_name)').eq('id', planId).maybeSingle(),
      supabase.from('plan_days').select('*, plan_exercises(*)').eq('plan_id', planId).order('weekday'),
    ]);
    if (p.error || d.error) toast.error(errMsg(p.error ?? d.error));
    setPlan(p.data);
    setName(p.data?.name ?? '');
    setDays(
      ((d.data ?? []) as PlanDay[]).map((x) => ({ ...x, plan_exercises: [...(x.plan_exercises ?? [])].sort((a, b) => a.position - b.position) })),
    );
    setLoading(false);
  }, [planId]);
  useEffect(() => { load(); }, [load]);

  async function saveName() {
    if (!name.trim() || name === plan?.name) return setName(plan?.name ?? '');
    const { error } = await supabase.from('plans').update({ name: name.trim() }).eq('id', planId);
    if (error) return toast.error(errMsg(error));
    toast.success('Nome da ficha atualizado.');
    load();
  }

  if (loading) return <PageLoader />;
  if (!plan) return <p className="text-muted">Ficha não encontrada.</p>;

  const trainingDays = days.filter((d) => !d.is_rest).length;

  return (
    <div className="space-y-5">
      <Link to={`/admin/alunos/${plan.students?.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-white">
        <ArrowLeft size={16} /> {plan.students?.full_name}
      </Link>
      <div className="card flex flex-wrap items-end gap-3">
        <Field label="Nome da ficha" className="min-w-[220px] flex-1">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        </Field>
        <p className="pb-3 text-sm text-muted">{trainingDays} dia(s) de treino · alterações são salvas automaticamente</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {days.map((d) => <DayCard key={d.id} day={d} allDays={days} onChange={load} />)}
      </div>
    </div>
  );
}

function DayCard({ day, allDays, onChange }: { day: PlanDay; allDays: PlanDay[]; onChange: () => Promise<void> }) {
  const toast = useToast();
  const [label, setLabel] = useState(day.label ?? '');
  const [title, setTitle] = useState(day.title ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [editing, setEditing] = useState<PlanExercise | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const exs = day.plan_exercises ?? [];

  useEffect(() => { setLabel(day.label ?? ''); setTitle(day.title ?? ''); }, [day.label, day.title]);

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>, ok?: string) => {
    const { error } = await fn();
    if (error) return toast.error(errMsg(error));
    if (ok) toast.success(ok);
    await onChange();
  };

  const saveMeta = () => {
    if (label === (day.label ?? '') && title === (day.title ?? '')) return;
    run(() => supabase.from('plan_days').update({ label: label.trim() || null, title: title.trim() || null }).eq('id', day.id));
  };
  const nextPos = () => (exs.length ? Math.max(...exs.map((e) => e.position)) + 1 : 0);

  async function addFromLibrary(items: LibraryExercise[]) {
    const base = nextPos();
    await run(
      () => supabase.from('plan_exercises').insert(items.map((it, i) => ({ ...pick(it), plan_day_id: day.id, library_id: it.id, position: base + i }))),
      `${items.length} exercício(s) adicionado(s).`,
    );
    setPickerOpen(false);
  }

  async function addNew(v: ExerciseData, saveLib: boolean) {
    let libId: string | null = null;
    if (saveLib) {
      const { data, error } = await supabase.from('exercise_library').insert(v).select('id').single();
      if (error) throw error;
      libId = data.id;
    }
    const { error } = await supabase.from('plan_exercises').insert({ ...v, plan_day_id: day.id, library_id: libId, position: nextPos() });
    if (error) throw error;
    toast.success('Exercício adicionado.');
    setNewOpen(false);
    await onChange();
  }

  async function saveEdit(v: ExerciseData) {
    const { error } = await supabase.from('plan_exercises').update(v).eq('id', editing!.id);
    if (error) throw error;
    toast.success('Exercício atualizado.');
    setEditing(null);
    await onChange();
  }

  async function move(i: number, dir: -1 | 1) {
    const a = exs[i], b = exs[i + dir];
    if (!b) return;
    let pa = b.position, pb = a.position;
    if (pa === pb) { pa = i + dir; pb = i; }
    const r1 = await supabase.from('plan_exercises').update({ position: pa }).eq('id', a.id);
    const r2 = await supabase.from('plan_exercises').update({ position: pb }).eq('id', b.id);
    if (r1.error || r2.error) toast.error(errMsg(r1.error ?? r2.error));
    await onChange();
  }

  async function duplicate(e: PlanExercise) {
    const later = exs.filter((x) => x.position > e.position);
    await Promise.all(later.map((x) => supabase.from('plan_exercises').update({ position: x.position + 1 }).eq('id', x.id)));
    await run(() => supabase.from('plan_exercises').insert({ ...pick(e), plan_day_id: day.id, library_id: e.library_id, position: e.position + 1 }), 'Exercício duplicado.');
  }

  function remove(e: PlanExercise) {
    if (!window.confirm(`Remover "${e.name}" deste treino? Os registros de carga já feitos pelo aluno continuam no histórico.`)) return;
    run(() => supabase.from('plan_exercises').delete().eq('id', e.id), 'Exercício removido.');
  }

  async function doCopy(targetId: string) {
    if (!window.confirm('Isso substitui todo o conteúdo do dia de destino. Continuar?')) return;
    try { await copyDay(day.id, targetId); toast.success('Dia copiado.'); setCopyOpen(false); await onChange(); } catch (x) { toast.error(errMsg(x)); }
  }

  return (
    <div className={`card space-y-3 ${day.is_rest ? 'opacity-80' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold uppercase tracking-wide text-brand">{WEEKDAYS[day.weekday]}</h3>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
          Descanso
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#C81925]"
            checked={day.is_rest}
            onChange={(e) => run(() => supabase.from('plan_days').update({ is_rest: e.target.checked }).eq('id', day.id))}
          />
        </label>
      </div>

      {day.is_rest ? (
        <p className="py-4 text-center text-sm text-muted">Dia de descanso</p>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-2">
              <input className="input" list={`labels-${day.id}`} placeholder="Treino A" value={label} onChange={(e) => setLabel(e.target.value)} onBlur={saveMeta} />
              <datalist id={`labels-${day.id}`}>{DAY_LABELS.map((l) => <option key={l} value={l} />)}</datalist>
            </div>
            <input className="input col-span-3" placeholder="Ex.: Peito e tríceps" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveMeta} />
          </div>

          {exs.length === 0 ? (
            <Empty text="Nenhum exercício neste treino." />
          ) : (
            <ul className="space-y-2">
              {exs.map((e, i) => {
                const t = thumbFor(e.photo_url, e.video_url);
                return (
                  <li key={e.id} className="rounded-xl bg-bg p-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card2 text-muted">
                        {t ? <img src={t} alt="" className="h-full w-full object-cover" /> : <Dumbbell size={20} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{i + 1}. {e.name}</p>
                        <p className="text-xs text-muted">{e.sets}×{e.reps} · {e.rest_seconds}s{e.execution_type !== 'normal' ? ` · ${e.execution_type}` : ''}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <button className="btn btn-ghost btn-sm !px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp size={14} /></button>
                      <button className="btn btn-ghost btn-sm !px-2" disabled={i === exs.length - 1} onClick={() => move(i, 1)} aria-label="Descer"><ArrowDown size={14} /></button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(e)}><Pencil size={13} /> Editar</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => duplicate(e)}><Copy size={13} /> Duplicar</button>
                      <button className="btn btn-danger btn-sm !px-2" onClick={() => remove(e)} aria-label="Remover"><Trash2 size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => setPickerOpen(true)}><Library size={14} /> Da biblioteca</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setNewOpen(true)}><Plus size={14} /> Novo exercício</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setCopyOpen(true)}><CopyPlus size={14} /> Copiar dia</button>
          </div>
        </>
      )}

      <LibraryPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onAdd={addFromLibrary} />
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Novo exercício" wide>
        {newOpen && <ExerciseForm showLibraryOption submitLabel="Adicionar ao treino" onSubmit={addNew} onCancel={() => setNewOpen(false)} />}
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Editar exercício" wide>
        {editing && <ExerciseForm initial={editing} onSubmit={saveEdit} onCancel={() => setEditing(null)} />}
      </Modal>
      <Modal open={copyOpen} onClose={() => setCopyOpen(false)} title={`Copiar ${WEEKDAYS[day.weekday]} para...`}>
        <div className="grid gap-2">
          {allDays.filter((x) => x.id !== day.id).map((x) => (
            <button key={x.id} className="btn btn-ghost justify-between" onClick={() => doCopy(x.id)}>
              {WEEKDAYS[x.weekday]} <span className="text-xs text-muted">{x.is_rest ? 'descanso' : x.label || 'treino'}</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function LibraryPicker({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (items: LibraryExercise[]) => Promise<void> }) {
  const toast = useToast();
  const [rows, setRows] = useState<LibraryExercise[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSel(new Set()); setQ(''); setGroup('');
    supabase.from('exercise_library').select('*').order('name').then(({ data, error }) => {
      if (error) toast.error(errMsg(error));
      setRows((data ?? []) as LibraryExercise[]);
    });
  }, [open]);

  const list = (rows ?? []).filter((e) => e.name.toLowerCase().includes(q.toLowerCase()) && (!group || e.muscle_group === group));

  return (
    <Modal open={open} onClose={onClose} title="Biblioteca de exercícios" wide>
      <div className="mb-3 flex gap-2">
        <input className="input" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">Todos</option>
          {MUSCLE_GROUPS.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>
      {!rows ? <PageLoader /> : list.length === 0 ? (
        <Empty text={rows.length ? 'Nada encontrado.' : 'A biblioteca está vazia. Cadastre exercícios em "Exercícios" ou use "Novo exercício".'} />
      ) : (
        <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
          {list.map((e) => {
            const on = sel.has(e.id);
            const t = thumbFor(e.photo_url, e.video_url);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setSel((p) => { const n = new Set(p); on ? n.delete(e.id) : n.add(e.id); return n; })}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left ${on ? 'border-brand bg-brand/10' : 'border-line bg-bg'}`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card2 text-muted">
                    {t ? <img src={t} alt="" className="h-full w-full object-cover" /> : <Dumbbell size={18} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{e.name}</p>
                    <p className="text-xs text-muted">{e.muscle_group} · {e.sets}×{e.reps}</p>
                  </div>
                  <input type="checkbox" readOnly checked={on} className="h-5 w-5 accent-[#C81925]" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button
          className="btn btn-primary"
          disabled={sel.size === 0 || busy}
          onClick={async () => { setBusy(true); await onAdd(rows!.filter((r) => sel.has(r.id))); setBusy(false); }}
        >
          {busy && <Spinner />} Adicionar {sel.size > 0 ? `(${sel.size})` : ''}
        </button>
      </div>
    </Modal>
  );
}
