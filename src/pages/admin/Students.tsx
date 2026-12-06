import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../lib/toast';
import { useAuth } from '../../lib/auth';
import { GOALS, errMsg } from '../../lib/utils';
import type { Student } from '../../lib/types';
import { Avatar, Empty, Modal, PageLoader } from '../../components/ui';
import StudentForm from '../../components/StudentForm';

export default function Students() {
  const toast = useToast();
  const { profile } = useAuth();
  const isOwner = profile?.role === 'admin';
  const [trainers, setTrainers] = useState<{ id: string; full_name: string }[]>([]);
  const [trainer, setTrainer] = useState('');
  const [rows, setRows] = useState<(Student & { trainer_id?: string | null })[] | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('students').select('*').order('full_name');
    if (error) toast.error(errMsg(error));
    setRows((data ?? []) as any[]);
    if (isOwner) {
      const { data: t } = await supabase.from('profiles').select('id,full_name').eq('role', 'trainer').order('full_name');
      setTrainers((t ?? []) as any[]);
    }
  }, [isOwner]);
  useEffect(() => { load(); }, [load]);

  if (!rows) return <PageLoader />;
  const list = rows.filter(
    (s) => s.full_name.toLowerCase().includes(q.toLowerCase()) && (status === 'all' || (status === 'active') === s.active) && (!trainer || s.trainer_id === trainer),
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Alunos</h1>
        <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={18} /> Novo aluno</button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Buscar aluno..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">Todos</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
        {isOwner && trainers.length > 0 && (
          <select className="input !w-auto" value={trainer} onChange={(e) => setTrainer(e.target.value)}>
            <option value="">Todos os treinadores</option>
            {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
          </select>
        )}
      </div>

      {list.length === 0 ? (
        <Empty text={rows.length ? 'Nenhum aluno encontrado.' : 'Você ainda não cadastrou nenhum aluno.'} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <Link key={s.id} to={`/admin/alunos/${s.id}`} className="card flex items-center gap-3 transition hover:border-brand">
              <Avatar url={s.photo_url} name={s.full_name} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{s.full_name}</p>
                <p className="truncate text-xs text-muted">{s.goal ? GOALS[s.goal] : 'Sem objetivo definido'}{s.weight_kg ? ` · ${s.weight_kg} kg` : ''}</p>
                {isOwner && trainers.length > 0 && <p className="truncate text-[11px] text-brand">{trainers.find((t) => t.id === s.trainer_id)?.full_name ?? 'Meu aluno'}</p>}
              </div>
              <span className={`badge ${s.active ? 'badge-green' : 'badge-gray'}`}>{s.active ? 'Ativo' : 'Inativo'}</span>
            </Link>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Novo aluno" wide>
        <StudentForm onCancel={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />
      </Modal>
    </div>
  );
}
