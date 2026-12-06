import { useEffect, useState } from 'react';
import { Clock, Info, Repeat } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStudent } from '../../lib/student';
import { Empty, PageLoader } from '../../components/ui';
import type { Meal } from '../../components/DietEditor';

export default function DietPage() {
  const { student, loading } = useStudent();
  const [data, setData] = useState<null | { title: string | null; extra: string | null; meals: Meal[] }>(null);

  useEffect(() => {
    if (!student) return;
    (async () => {
      const { data: p } = await supabase.from('diet_plans').select('id,title,extra_info').eq('student_id', student.id).maybeSingle();
      if (!p) return setData({ title: null, extra: null, meals: [] });
      const { data: m } = await supabase.from('diet_meals').select('*').eq('diet_plan_id', p.id).order('position');
      setData({ title: p.title, extra: p.extra_info, meals: (m ?? []) as Meal[] });
    })();
  }, [student?.id]);

  if (loading || (student && !data)) return <PageLoader />;
  if (!student) return <Empty text="Cadastro não encontrado." />;
  if (!data || (data.meals.length === 0 && !data.extra)) return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Minha dieta</h1>
      <Empty text="Seu treinador ainda não montou sua dieta." />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">Minha dieta</h1>
      </div>

      {data.meals.map((m) => (
        <div key={m.id} className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">{m.name}</h2>
            {m.meal_time && <span className="badge badge-gray inline-flex items-center gap-1 !text-xs"><Clock size={12} /> {m.meal_time}</span>}
          </div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.main_meal}</p>
          {m.substitutions && (
            <div className="rounded-xl border border-line bg-bg p-3">
              <p className="mb-1 flex items-center gap-1 text-xs font-bold text-brand"><Repeat size={13} /> SUBSTITUIÇÕES</p>
              <p className="whitespace-pre-wrap text-sm text-muted">{m.substitutions}</p>
            </div>
          )}
        </div>
      ))}

      {(data.extra || data.title) && (
        <div className="card space-y-2 border-brand/40">
          {data.title && <p className="font-extrabold">{data.title}</p>}
          <p className="flex items-center gap-2 font-bold"><Info size={18} className="text-brand" /> Informações adicionais</p>
          {data.extra && <p className="whitespace-pre-wrap text-sm text-muted">{data.extra}</p>}
        </div>
      )}
    </div>
  );
}
