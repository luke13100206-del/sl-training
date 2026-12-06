import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useStudent } from '../../lib/student';
import { fmtDate } from '../../lib/utils';
import { Empty, PageLoader } from '../../components/ui';
import EvolutionPanel from '../../components/EvolutionPanel';

interface Ses { id: string; performed_on: string; day_label: string | null; finished_at: string | null; set_logs: { id: string; exercise_name: string; set_number: number; load_kg: number; reps: number; edit_count: number }[] }

export default function HistoryPage() {
  const { student, loading } = useStudent();
  const [tab, setTab] = useState<'treinos' | 'evolucao'>('treinos');
  const [rows, setRows] = useState<Ses[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    supabase
      .from('workout_sessions')
      .select('id,performed_on,day_label,finished_at,set_logs(id,exercise_name,set_number,load_kg,reps,edit_count)')
      .eq('student_id', student.id)
      .order('performed_on', { ascending: false })
      .limit(60)
      .then(({ data }) => setRows((data ?? []) as unknown as Ses[]));
  }, [student?.id]);

  if (loading) return <PageLoader />;
  if (!student) return <Empty text="Cadastro não encontrado." />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Histórico</h1>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-card p-1">
        {(['treinos', 'evolucao'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg py-3 text-sm font-semibold ${tab === k ? 'bg-brand text-white' : 'text-muted'}`}>{k === 'treinos' ? 'Treinos' : 'Evolução'}</button>
        ))}
      </div>

      {tab === 'evolucao' ? <EvolutionPanel studentId={student.id} /> : !rows ? <PageLoader /> : rows.length === 0 ? (
        <Empty text="Você ainda não registrou nenhum treino." />
      ) : (
        <ul className="space-y-2">
          {rows.map((s) => {
            const byEx = new Map<string, Ses['set_logs']>();
            [...s.set_logs].sort((a, b) => a.set_number - b.set_number).forEach((l) => byEx.set(l.exercise_name, [...(byEx.get(l.exercise_name) ?? []), l]));
            return (
              <li key={s.id} className="card !p-0">
                <button className="flex w-full items-center justify-between p-4 text-left" onClick={() => setOpen(open === s.id ? null : s.id)}>
                  <span>
                    <span className="block font-bold">{s.day_label || 'Treino'}</span>
                    <span className="text-xs text-muted">{fmtDate(s.performed_on)} · {byEx.size} exercícios · {s.set_logs.length} séries</span>
                  </span>
                  {s.finished_at && <span className="badge badge-green">finalizado</span>}
                </button>
                {open === s.id && (
                  <div className="space-y-3 border-t border-line p-4">
                    {[...byEx.entries()].map(([name, ls]) => (
                      <div key={name}>
                        <p className="text-sm font-semibold">{name}</p>
                        <p className="text-sm text-muted">
                          {ls.map((l) => `${l.load_kg}kg×${l.reps}`).join(' · ')}
                          {ls.some((l) => l.edit_count > 0) && <span className="badge badge-amber ml-2">editado</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
