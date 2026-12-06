import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Target, Scale, BedDouble } from 'lucide-react';
import { useStudent } from '../../lib/student';
import { supabase } from '../../lib/supabase';
import { GOALS, WEEKDAYS_SHORT, fmtDate, todayIndex } from '../../lib/utils';
import { Avatar, Empty, PageLoader } from '../../components/ui';

export default function Home() {
  const { student, plan, loading } = useStudent();
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    if (!student) return;
    supabase
      .from('workout_sessions')
      .select('id,performed_on,day_label,set_logs(id)')
      .eq('student_id', student.id)
      .order('performed_on', { ascending: false })
      .limit(3)
      .then(({ data }) => setRecent(data ?? []));
  }, [student?.id]);

  if (loading) return <PageLoader />;
  if (!student) return <Empty text="Seu cadastro de aluno não foi encontrado. Fale com seu treinador." />;

  const days = plan?.plan_days ?? [];
  const today = todayIndex();
  const todayDay = days.find((d) => d.weekday === today);

  return (
    <div className="space-y-5">
      <div className="card flex items-center gap-4">
        <Avatar url={student.photo_url} name={student.full_name} size={64} />
        <div className="min-w-0">
          <p className="text-xs text-muted">Bem-vindo(a)</p>
          <h1 className="truncate text-xl font-extrabold">{student.full_name}</h1>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {student.weight_kg && <span className="inline-flex items-center gap-1"><Scale size={13} /> {student.weight_kg} kg</span>}
            {student.goal && <span className="inline-flex items-center gap-1"><Target size={13} /> {GOALS[student.goal]}</span>}
          </div>
        </div>
      </div>

      {!plan ? (
        <Empty text="Seu treinador ainda não montou sua ficha de treino." />
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-sm font-bold text-muted">DIAS DE TREINO</h2>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS_SHORT.map((w, i) => {
                const d = days.find((x) => x.weekday === i);
                const on = d && !d.is_rest;
                return (
                  <div
                    key={w}
                    className={`rounded-xl border py-2.5 text-center text-[11px] font-bold ${on ? 'border-brand bg-brand/15 text-white' : 'border-line text-muted'} ${i === today ? 'ring-2 ring-white/70' : ''}`}
                  >
                    {w}
                    <div className="mt-0.5 text-[10px] font-semibold">{on ? d!.label?.replace('Treino ', '') || '•' : '—'}</div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card space-y-3 border-brand/40">
            <h2 className="text-sm font-bold text-muted">TREINO DE HOJE</h2>
            {!todayDay || todayDay.is_rest ? (
              <div className="flex items-center gap-3 py-2"><BedDouble className="text-muted" /><p className="font-semibold">Hoje é dia de descanso. Recupere-se bem!</p></div>
            ) : (
              <>
                <div>
                  <p className="text-2xl font-extrabold">{todayDay.label || 'Treino'}</p>
                  <p className="text-sm text-muted">{todayDay.title} · {todayDay.plan_exercises?.length ?? 0} exercícios</p>
                </div>
                <Link to={`/ficha/${todayDay.id}`} className="btn btn-primary w-full !min-h-[52px] text-base"><Play size={18} /> Iniciar treino</Link>
              </>
            )}
          </section>
        </>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-muted">HISTÓRICO RECENTE</h2>
          <Link to="/historico" className="text-xs text-brand">Ver tudo</Link>
        </div>
        {recent.length === 0 ? <Empty text="Você ainda não registrou nenhum treino." /> : (
          <ul className="space-y-2">
            {recent.map((r) => (
              <li key={r.id} className="card flex items-center justify-between !py-3">
                <span className="text-sm font-semibold">{r.day_label || 'Treino'}</span>
                <span className="text-xs text-muted">{fmtDate(r.performed_on)} · {r.set_logs?.length ?? 0} séries</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
