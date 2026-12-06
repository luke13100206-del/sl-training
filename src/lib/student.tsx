import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import type { Plan, PlanDay, Student } from './types';

export type FullPlan = Plan & { plan_days: PlanDay[] };
interface Ctx {
  student: Student | null;
  plan: FullPlan | null;
  loading: boolean;
  reload: () => Promise<void>;
}
const StudentCtx = createContext<Ctx>({ student: null, plan: null, loading: true, reload: async () => {} });

export function StudentProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [plan, setPlan] = useState<FullPlan | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!session) return;
    const { data: st } = await supabase.from('students').select('*').eq('user_id', session.user.id).maybeSingle();
    setStudent((st as Student | null) ?? null);
    if (st) {
      const { data: p } = await supabase
        .from('plans')
        .select('*, plan_days(*, plan_exercises(*))')
        .eq('student_id', st.id)
        .eq('active', true)
        .order('created_at', { ascending: false })
        .limit(1);
      const row = (p?.[0] ?? null) as FullPlan | null;
      if (row) {
        row.plan_days = [...(row.plan_days ?? [])]
          .sort((a, b) => a.weekday - b.weekday)
          .map((d) => ({ ...d, plan_exercises: [...(d.plan_exercises ?? [])].sort((a, b) => a.position - b.position) }));
      }
      setPlan(row);
    }
    setLoading(false);
  }, [session?.user.id]);

  useEffect(() => { reload(); }, [reload]);

  return <StudentCtx.Provider value={{ student, plan, loading, reload }}>{children}</StudentCtx.Provider>;
}
export const useStudent = () => useContext(StudentCtx);
