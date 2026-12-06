import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Plus, Trash2, Pencil, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { createPlan, duplicatePlan, setActivePlan } from '../lib/plans';
import { useToast } from '../lib/toast';
import { errMsg, fmtDateTime } from '../lib/utils';
import { Empty, Field, Modal, PageLoader, Spinner } from './ui';

interface Row { id: string; name: string; active: boolean; updated_at: string; student_id: string; students: { full_name: string } | null }

/** Lista de fichas. Com `studentId`, mostra só as do aluno. */
export default function PlanList({ studentId }: { studentId?: string }) {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [students, setStudents] = useState<{ id: string; full_name: string }[]>([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<null | { mode: 'new' } | { mode: 'dup'; plan: Row }>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    let q = supabase.from('plans').select('id,name,active,updated_at,student_id,students(full_name)').order('updated_at', { ascending: false });
    if (studentId) q = q.eq('student_id', studentId);
    const [p, s] = await Promise.all([q, supabase.from('students').select('id,full_name').order('full_name')]);
    if (p.error) toast.error(errMsg(p.error));
    setRows((p.data ?? []) as unknown as Row[]);
    setStudents((s.data ?? []) as { id: string; full_name: string }[]);
  }, [studentId]);
  useEffect(() => { load(); }, [load]);

  function openNew() { setName(''); setTarget(studentId ?? ''); setModal({ mode: 'new' }); }
  function openDup(plan: Row) { setName(plan.name + ' (cópia)'); setTarget(plan.student_id); setModal({ mode: 'dup', plan }); }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Informe o nome da ficha.');
    if (!target) return toast.error('Selecione o aluno.');
    setBusy(true);
    try {
      if (modal?.mode === 'dup') await duplicatePlan(modal.plan.id, target, name.trim());
      else await createPlan(target, name.trim());
      toast.success(modal?.mode === 'dup' ? 'Ficha duplicada.' : 'Ficha criada.');
      setModal(null);
      await load();
    } catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
  }

  async function activate(p: Row) {
    try { await setActivePlan(p.id, p.student_id); toast.success('Ficha ativada para o aluno.'); await load(); } catch (x) { toast.error(errMsg(x)); }
  }
  async function remove(p: Row) {
    if (!window.confirm(`Excluir a ficha "${p.name}"? O histórico de cargas do aluno é mantido.`)) return;
    const { error } = await supabase.from('plans').delete().eq('id', p.id);
    if (error) return toast.error(errMsg(error));
    toast.success('Ficha excluída.');
    load();
  }

  if (!rows) return <PageLoader />;
  const list = rows.filter((r) => (r.name + (r.students?.full_name ?? '')).toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input className="input !w-auto min-w-[200px] flex-1" placeholder="Buscar ficha ou aluno..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn btn-primary" onClick={openNew}><Plus size={18} /> Nova ficha</button>
      </div>

      {list.length === 0 ? (
        <Empty text={rows.length ? 'Nenhuma ficha encontrada.' : 'Nenhuma ficha criada ainda.'} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((p) => (
            <div key={p.id} className="card space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold">{p.name}</p>
                  {!studentId && <p className="truncate text-sm text-muted">{p.students?.full_name ?? '—'}</p>}
                  <p className="text-xs text-muted">Atualizada em {fmtDateTime(p.updated_at)}</p>
                </div>
                {p.active ? <span className="badge badge-green">Ativa</span> : <span className="badge badge-gray">Inativa</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/admin/fichas/${p.id}`} className="btn btn-primary btn-sm"><Pencil size={14} /> Editar</Link>
                <button className="btn btn-ghost btn-sm" onClick={() => openDup(p)}><Copy size={14} /> Duplicar</button>
                {!p.active && <button className="btn btn-ghost btn-sm" onClick={() => activate(p)}><CheckCircle2 size={14} /> Ativar</button>}
                <button className="btn btn-danger btn-sm" onClick={() => remove(p)}><Trash2 size={14} /> Excluir</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.mode === 'dup' ? 'Duplicar ficha' : 'Nova ficha de treino'}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nome da ficha *">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Hipertrofia — ABCD" />
          </Field>
          {(!studentId || modal?.mode === 'dup') && (
            <Field label="Aluno *">
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Selecione...</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} {modal?.mode === 'dup' ? 'Duplicar' : 'Criar ficha'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
