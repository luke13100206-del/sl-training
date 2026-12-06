import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { fmtDateTime } from '../../lib/utils';
import { Empty, PageLoader } from '../../components/ui';
import EvolutionPanel from '../../components/EvolutionPanel';

export default function Evolution() {
  const [students, setStudents] = useState<{ id: string; full_name: string }[] | null>(null);
  const [sel, setSel] = useState('');
  const [logs, setLogs] = useState<any[] | null>(null);

  useEffect(() => {
    supabase.from('students').select('id,full_name').order('full_name').then(({ data }) => setStudents(data ?? []));
  }, []);

  useEffect(() => {
    if (sel) return;
    setLogs(null);
    supabase
      .from('set_logs')
      .select('id,exercise_name,set_number,load_kg,reps,created_at,edit_count,student_id,students(full_name)')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => setLogs(data ?? []));
  }, [sel]);

  if (!students) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Evolução dos alunos</h1>
        <select className="input !w-auto max-w-full" value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="">Todos os alunos (últimos registros)</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
      </div>

      {sel ? (
        <EvolutionPanel studentId={sel} />
      ) : !logs ? (
        <PageLoader />
      ) : logs.length === 0 ? (
        <Empty text="Nenhum registro de carga ainda." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr><th className="py-2 pr-3">Aluno</th><th className="pr-3">Exercício</th><th className="pr-3">Série</th><th className="pr-3">Carga</th><th className="pr-3">Reps</th><th>Data</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3"><Link className="hover:text-brand" to={`/admin/alunos/${l.student_id}`}>{l.students?.full_name}</Link></td>
                  <td className="pr-3">{l.exercise_name}</td>
                  <td className="pr-3">{l.set_number}</td>
                  <td className="pr-3">{l.load_kg} kg</td>
                  <td className="pr-3">{l.reps}</td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {fmtDateTime(l.created_at)} {l.edit_count > 0 && <span className="badge badge-amber ml-1">editado</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
