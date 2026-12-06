import { supabase } from './supabase';

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

export async function setActivePlan(planId: string, studentId: string) {
  await must(supabase.from('plans').update({ active: false }).eq('student_id', studentId).neq('id', planId));
  await must(supabase.from('plans').update({ active: true }).eq('id', planId));
}

/** Cria ficha nova com os 7 dias da semana (todos em descanso até o admin configurar). */
export async function createPlan(studentId: string, name: string): Promise<string> {
  const plan = await must(supabase.from('plans').insert({ student_id: studentId, name, active: false }).select().single());
  await must(
    supabase.from('plan_days').insert(Array.from({ length: 7 }, (_, i) => ({ plan_id: plan.id, weekday: i, is_rest: true }))),
  );
  await setActivePlan(plan.id, studentId);
  return plan.id as string;
}

/** Duplica uma ficha (pode ser para outro aluno). */
export async function duplicatePlan(sourceId: string, studentId: string, name: string): Promise<string> {
  const days = await must(supabase.from('plan_days').select('*, plan_exercises(*)').eq('plan_id', sourceId));
  const plan = await must(supabase.from('plans').insert({ student_id: studentId, name, active: false }).select().single());
  const newDays = await must(
    supabase
      .from('plan_days')
      .insert((days as any[]).map((d) => ({ plan_id: plan.id, weekday: d.weekday, is_rest: d.is_rest, label: d.label, title: d.title })))
      .select(),
  );
  const idByWeekday = new Map<number, string>((newDays as any[]).map((d) => [d.weekday, d.id]));
  const rows: any[] = [];
  for (const d of days as any[]) {
    for (const e of d.plan_exercises ?? []) {
      const { id: _id, plan_day_id: _p, ...rest } = e;
      rows.push({ ...rest, plan_day_id: idByWeekday.get(d.weekday) });
    }
  }
  if (rows.length) await must(supabase.from('plan_exercises').insert(rows));
  await setActivePlan(plan.id, studentId);
  return plan.id as string;
}

/** Copia o conteúdo de um dia para outro dia da mesma ficha (substitui o destino). */
export async function copyDay(fromDayId: string, toDayId: string) {
  const src = await must(supabase.from('plan_days').select('*, plan_exercises(*)').eq('id', fromDayId).single());
  await must(supabase.from('plan_exercises').delete().eq('plan_day_id', toDayId));
  await must(supabase.from('plan_days').update({ is_rest: src.is_rest, label: src.label, title: src.title }).eq('id', toDayId));
  const rows = (src.plan_exercises ?? []).map((e: any) => {
    const { id: _id, plan_day_id: _p, ...rest } = e;
    return { ...rest, plan_day_id: toDayId };
  });
  if (rows.length) await must(supabase.from('plan_exercises').insert(rows));
}
