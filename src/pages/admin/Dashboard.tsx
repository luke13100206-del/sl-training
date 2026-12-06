import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, UserCheck, UserX, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fmtDateTime } from '../../lib/utils';
import { Empty, PageLoader, StatCard } from '../../components/ui';

export default function Dashboard() {
  const [d, setD] = useState<null | { total: number; active: number; inactive: number; plans: number; recentPlans: any[]; logs: any[] }>(null);

  useEffect(() => {
    (async () => {
      const head = { count: 'exact' as const, head: true };
      const [t, a, i, p, rp, lg] = await Promise.all([
        supabase.from('students').select('id', head),
        supabase.from('students').select('id', head).eq('active', true),
        supabase.from('students').select('id', head).eq('active', false),
        supabase.from('plans').select('id', head),
        supabase.from('plans').select('id,name,updated_at,student_id,students(full_name)').order('updated_at', { ascending: false }).limit(5),
        supabase
          .from('set_logs')
          .select('id,exercise_name,set_number,load_kg,reps,created_at,student_id,students(full_name)')
          .order('created_at', { ascending: false })
          .limit(10),
      ]);
      setD({ total: t.count ?? 0, active: a.count ?? 0, inactive: i.count ?? 0, plans: p.count ?? 0, recentPlans: rp.data ?? [], logs: lg.data ?? [] });
    })();
  }, []);

  if (!d) return <PageLoader />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Alunos cadastrados" value={d.total} icon={<Users size={22} />} />
        <StatCard label="Alunos ativos" value={d.active} icon={<UserCheck size={22} />} />
        <StatCard label="Alunos inativos" value={d.inactive} icon={<UserX size={22} />} />
        <StatCard label="Fichas criadas" value={d.plans} icon={<ClipboardList size={22} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">Treinos atualizados recentemente</h2>
          {d.recentPlans.length === 0 ? (
            <Empty text="Nenhuma ficha criada." />
          ) : (
            <ul className="divide-y divide-line">
              {d.recentPlans.map((p) => (
                <li key={p.id}>
                  <Link to={`/admin/fichas/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{p.name}</span>
                      <span className="block truncate text-xs text-muted">{p.students?.full_name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{fmtDateTime(p.updated_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Últimos registros de cargas</h2>
          {d.logs.length === 0 ? (
            <Empty text="Nenhum aluno registrou cargas ainda." />
          ) : (
            <ul className="divide-y divide-line">
              {d.logs.map((l) => (
                <li key={l.id}>
                  <Link to={`/admin/alunos/${l.student_id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{l.students?.full_name}</span>
                      <span className="block truncate text-xs text-muted">{l.exercise_name} · série {l.set_number}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-bold">
                      {l.load_kg} kg × {l.reps}
                      <span className="block text-[11px] font-normal text-muted">{fmtDateTime(l.created_at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
