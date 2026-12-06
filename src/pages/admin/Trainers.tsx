import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BadgeDollarSign, KeyRound, Pencil, Plus, Power, Trash2, UserCheck, UserX, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { adminApi } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { addDays, brl, daysUntil, errMsg, fmtDate, fmtDateTime, num, todayStr } from '../../lib/utils';
import type { Trainer } from '../../lib/types';
import { Empty, Field, Modal, PageLoader, Spinner, StatCard } from '../../components/ui';
import ResetPasswordModal from '../../components/ResetPasswordModal';

interface Row extends Trainer {
  full_name: string;
  active: boolean;
  students: number;
  activeStudents: number;
  daysUsed: number;
  lastPaid: string | null;
}

export default function Trainers() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [create, setCreate] = useState(false);
  const [pay, setPay] = useState<Row | null>(null);
  const [edit, setEdit] = useState<Row | null>(null);
  const [reset, setReset] = useState<Row | null>(null);

  const load = useCallback(async () => {
    const since = addDays(todayStr(), -29);
    const [t, p, s, a, pm] = await Promise.all([
      supabase.from('trainers').select('*').order('created_at'),
      supabase.from('profiles').select('id,full_name,active').eq('role', 'trainer'),
      supabase.from('students').select('id,trainer_id,active').range(0, 4999),
      supabase.from('trainer_activity').select('trainer_id,day').gte('day', since).range(0, 4999),
      supabase.from('trainer_payments').select('trainer_id,paid_on').order('paid_on', { ascending: false }).range(0, 4999),
    ]);
    const err = t.error ?? p.error ?? s.error ?? a.error ?? pm.error;
    if (err) toast.error(errMsg(err));
    const prof = new Map<string, any>((p.data ?? []).map((x: any) => [x.id, x]));
    setRows(
      ((t.data ?? []) as Trainer[]).map((x) => {
        const mine = (s.data ?? []).filter((st: any) => st.trainer_id === x.user_id);
        return {
          ...x,
          full_name: prof.get(x.user_id)?.full_name ?? '(sem nome)',
          active: prof.get(x.user_id)?.active ?? true,
          students: mine.length,
          activeStudents: mine.filter((st: any) => st.active).length,
          daysUsed: (a.data ?? []).filter((d: any) => d.trainer_id === x.user_id).length,
          lastPaid: (pm.data ?? []).find((d: any) => d.trainer_id === x.user_id)?.paid_on ?? null,
        };
      }),
    );
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggle(r: Row) {
    const msg = r.active ? `Bloquear o acesso de ${r.full_name}? Ele não conseguirá mais entrar.` : `Liberar o acesso de ${r.full_name}?`;
    if (!window.confirm(msg)) return;
    try {
      await adminApi('set_active', { user_id: r.user_id, active: !r.active });
      toast.success(r.active ? 'Acesso bloqueado.' : 'Acesso liberado.');
      load();
    } catch (x) { toast.error(errMsg(x)); }
  }
  async function remove(r: Row) {
    if (!window.confirm(`Excluir ${r.full_name} de vez? Só é possível se ele não tiver alunos.`)) return;
    try {
      await adminApi('delete_trainer', { user_id: r.user_id });
      toast.success('Treinador excluído.');
      load();
    } catch (x) { toast.error(errMsg(x)); }
  }

  if (!rows) return <PageLoader />;
  const state = (r: Row) => {
    if (!r.active) return { label: 'Bloqueado', cls: 'badge-gray' };
    const d = daysUntil(r.due_date);
    if (d + r.grace_days < 0) return { label: 'Vencido (bloqueado)', cls: 'badge-red' };
    if (d < 0) return { label: `Vencido há ${-d} dia(s)`, cls: 'badge-red' };
    if (d <= 5) return { label: d === 0 ? 'Vence hoje' : `Vence em ${d} dia(s)`, cls: 'badge-amber' };
    return { label: `Em dia · ${d} dias`, cls: 'badge-green' };
  };
  const ok = rows.filter((r) => r.active && daysUntil(r.due_date) >= 0).length;
  const late = rows.filter((r) => r.active && daysUntil(r.due_date) < 0).length;
  const revenue = rows.filter((r) => r.active).reduce((a, r) => a + Number(r.monthly_price), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Treinadores</h1>
        <button className="btn btn-primary" onClick={() => setCreate(true)}><Plus size={18} /> Novo treinador</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Treinadores" value={rows.length} icon={<Users size={22} />} />
        <StatCard label="Em dia" value={ok} icon={<UserCheck size={22} />} />
        <StatCard label="Vencidos" value={late} icon={<UserX size={22} />} />
        <StatCard label="Receita mensal" value={brl(revenue)} icon={<BadgeDollarSign size={22} />} />
      </div>

      {rows.length === 0 ? (
        <Empty text="Nenhum treinador cadastrado. Clique em “Novo treinador”." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((r) => {
            const st = state(r);
            return (
              <div key={r.user_id} className="card space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-extrabold">{r.full_name}</p>
                    <p className="truncate text-xs text-muted">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
                  </div>
                  <span className={`badge ${st.cls} shrink-0`}>{st.label}</span>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="text-xs text-muted">Vencimento</dt><dd className="font-semibold">{fmtDate(r.due_date)}</dd></div>
                  <div><dt className="text-xs text-muted">Mensalidade</dt><dd className="font-semibold">{brl(Number(r.monthly_price))}</dd></div>
                  <div><dt className="text-xs text-muted">Alunos</dt><dd className="font-semibold">{r.activeStudents} ativos / {r.students}{r.max_students ? ` (limite ${r.max_students})` : ''}</dd></div>
                  <div><dt className="text-xs text-muted">Dias de uso (30 dias)</dt><dd className="font-semibold">{r.daysUsed}</dd></div>
                  <div><dt className="text-xs text-muted">Último acesso</dt><dd className="font-semibold">{fmtDateTime(r.last_seen_at)}</dd></div>
                  <div><dt className="text-xs text-muted">Último pagamento</dt><dd className="font-semibold">{fmtDate(r.lastPaid)}</dd></div>
                </dl>

                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-primary btn-sm" onClick={() => setPay(r)}><BadgeDollarSign size={14} /> Registrei pagamento</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEdit(r)}><Pencil size={14} /> Editar</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setReset(r)}><KeyRound size={14} /> Senha</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => toggle(r)}><Power size={14} /> {r.active ? 'Bloquear' : 'Liberar'}</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(r)} aria-label="Excluir"><Trash2 size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Novo treinador">
        <NewTrainerForm onCancel={() => setCreate(false)} onDone={() => { setCreate(false); load(); }} />
      </Modal>
      <Modal open={Boolean(pay)} onClose={() => setPay(null)} title={`Pagamento — ${pay?.full_name ?? ''}`}>
        {pay && <PayForm r={pay} onCancel={() => setPay(null)} onDone={() => { setPay(null); load(); }} />}
      </Modal>
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Editar — ${edit?.full_name ?? ''}`}>
        {edit && <EditForm r={edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />}
      </Modal>
      <ResetPasswordModal userId={reset?.user_id ?? null} name={reset?.full_name ?? ''} onClose={() => setReset(null)} />
    </div>
  );
}

function NewTrainerForm({ onCancel, onDone }: { onCancel: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ full_name: '', email: '', password: '', phone: '', monthly_price: '34,90', max_students: '', due_date: addDays(todayStr(), 30) });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const price = num(f.monthly_price), max = num(f.max_students);
    if (f.full_name.trim().length < 3) return toast.error('Informe o nome do treinador.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return toast.error('E-mail inválido.');
    if (f.password.length < 8) return toast.error('A senha deve ter ao menos 8 caracteres.');
    if (price === null || Number.isNaN(price) || price < 0) return toast.error('Valor da mensalidade inválido.');
    if (max !== null && (Number.isNaN(max) || max < 1)) return toast.error('Limite de alunos inválido.');
    setBusy(true);
    try {
      await adminApi('create_trainer', {
        full_name: f.full_name.trim(), email: f.email.trim(), password: f.password, phone: f.phone.trim() || null,
        monthly_price: price, max_students: max, due_date: f.due_date,
      });
      toast.success('Treinador cadastrado.');
      onDone();
    } catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Nome completo"><input className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
      <Field label="E-mail (será o login dele)"><input className="input" type="email" autoComplete="off" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
      <Field label="Senha inicial (mín. 8 caracteres)"><input className="input" type="text" autoComplete="off" value={f.password} onChange={(e) => set('password', e.target.value)} /></Field>
      <Field label="Telefone / WhatsApp (opcional)"><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mensalidade (R$)"><input className="input" inputMode="decimal" value={f.monthly_price} onChange={(e) => set('monthly_price', e.target.value)} /></Field>
        <Field label="Limite de alunos (vazio = sem limite)"><input className="input" inputMode="numeric" value={f.max_students} onChange={(e) => set('max_students', e.target.value)} /></Field>
      </div>
      <Field label="Primeiro vencimento"><input className="input" type="date" value={f.due_date} onChange={(e) => set('due_date', e.target.value)} /></Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} Cadastrar</button>
      </div>
    </form>
  );
}

function PayForm({ r, onCancel, onDone }: { r: Row; onCancel: () => void; onDone: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(r.monthly_price).replace('.', ','));
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  // se pagou adiantado, soma ao vencimento atual; se estava vencido, conta a partir de hoje
  const base = daysUntil(r.due_date) >= 0 ? r.due_date : todayStr();
  const n = Number(days) || 0;
  const next = addDays(base, n);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = num(amount);
    if (v === null || Number.isNaN(v) || v < 0) return toast.error('Valor inválido.');
    if (n < 1 || n > 400) return toast.error('Informe quantos dias o pagamento cobre (ex.: 30).');
    setBusy(true);
    try {
      const { error: e1 } = await supabase.from('trainer_payments').insert({ trainer_id: r.user_id, amount: v, covers_until: next });
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('trainers').update({ due_date: next }).eq('user_id', r.user_id);
      if (e2) throw e2;
      toast.success(`Pagamento registrado. Novo vencimento: ${fmtDate(next)}.`);
      onDone();
    } catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-muted">Vencimento atual: <b className="text-white">{fmtDate(r.due_date)}</b></p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor recebido (R$)"><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Dias cobertos"><input className="input" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
      </div>
      <p className="rounded-xl bg-bg p-3 text-sm">Novo vencimento: <b className="text-brand">{fmtDate(next)}</b></p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} Confirmar pagamento</button>
      </div>
    </form>
  );
}

function EditForm({ r, onCancel, onDone }: { r: Row; onCancel: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    full_name: r.full_name, phone: r.phone ?? '', notes: r.notes ?? '', monthly_price: String(r.monthly_price).replace('.', ','),
    max_students: r.max_students ? String(r.max_students) : '', grace_days: String(r.grace_days), due_date: r.due_date,
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const price = num(f.monthly_price), max = num(f.max_students), grace = num(f.grace_days);
    if (f.full_name.trim().length < 3) return toast.error('Informe o nome.');
    if (price === null || Number.isNaN(price) || price < 0) return toast.error('Valor inválido.');
    if (max !== null && (Number.isNaN(max) || max < 1)) return toast.error('Limite de alunos inválido.');
    if (grace === null || Number.isNaN(grace) || grace < 0 || grace > 60) return toast.error('Tolerância deve ser entre 0 e 60 dias.');
    setBusy(true);
    try {
      const { error: e1 } = await supabase.from('trainers').update({
        phone: f.phone.trim() || null, notes: f.notes.trim() || null, monthly_price: price,
        max_students: max, grace_days: grace, due_date: f.due_date,
      }).eq('user_id', r.user_id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('profiles').update({ full_name: f.full_name.trim() }).eq('id', r.user_id);
      if (e2) throw e2;
      toast.success('Treinador atualizado.');
      onDone();
    } catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Nome"><input className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
      <Field label="Telefone / WhatsApp"><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mensalidade (R$)"><input className="input" inputMode="decimal" value={f.monthly_price} onChange={(e) => set('monthly_price', e.target.value)} /></Field>
        <Field label="Limite de alunos"><input className="input" inputMode="numeric" value={f.max_students} onChange={(e) => set('max_students', e.target.value)} placeholder="sem limite" /></Field>
        <Field label="Vencimento"><input className="input" type="date" value={f.due_date} onChange={(e) => set('due_date', e.target.value)} /></Field>
        <Field label="Tolerância após vencer (dias)"><input className="input" inputMode="numeric" value={f.grace_days} onChange={(e) => set('grace_days', e.target.value)} /></Field>
      </div>
      <Field label="Anotações (só você vê)"><textarea className="input min-h-[80px]" value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} Salvar</button>
      </div>
    </form>
  );
}
