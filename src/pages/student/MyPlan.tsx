import { Link } from 'react-router-dom';
import { BedDouble, ChevronRight } from 'lucide-react';
import { useStudent } from '../../lib/student';
import { WEEKDAYS, todayIndex } from '../../lib/utils';
import { Empty, PageLoader } from '../../components/ui';

export default function MyPlan() {
  const { plan, loading } = useStudent();
  if (loading) return <PageLoader />;
  if (!plan) return <Empty text="Seu treinador ainda não montou sua ficha de treino." />;
  const today = todayIndex();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">Minha ficha</h1>
        <p className="text-sm text-muted">{plan.name}</p>
      </div>
      <ul className="space-y-2">
        {plan.plan_days.map((d) => {
          const rest = d.is_rest;
          const inner = (
            <>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                  {WEEKDAYS[d.weekday]} {d.weekday === today && <span className="badge badge-red">hoje</span>}
                </p>
                {rest ? (
                  <p className="mt-0.5 flex items-center gap-2 font-semibold text-muted"><BedDouble size={16} /> Descanso</p>
                ) : (
                  <>
                    <p className="mt-0.5 font-bold">{d.label || 'Treino'}{d.title ? ` — ${d.title}` : ''}</p>
                    <p className="text-xs text-muted">{d.plan_exercises?.length ?? 0} exercícios</p>
                  </>
                )}
              </div>
              {!rest && <ChevronRight className="text-muted" />}
            </>
          );
          return (
            <li key={d.id}>
              {rest ? (
                <div className="card flex items-center opacity-70">{inner}</div>
              ) : (
                <Link to={`/ficha/${d.id}`} className={`card flex min-h-[72px] items-center transition active:scale-[.99] ${d.weekday === today ? 'border-brand' : ''}`}>{inner}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
