import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase } from '../lib/supabase';
import { fmtDate, fmtShort, errMsg } from '../lib/utils';
import { useToast } from '../lib/toast';
import { Empty, PageLoader } from './ui';

interface LogRow {
  id: string; exercise_name: string; set_number: number; load_kg: number; reps: number; edit_count: number; edited_at: string | null;
}
interface SessionRow {
  id: string; performed_on: string; day_label: string | null; finished_at: string | null; set_logs: LogRow[];
}
interface AuditRow { set_log_id: string; old_load_kg: number; old_reps: number; new_load_kg: number; new_reps: number; changed_at: string }

const tip = { backgroundColor: '#202020', border: '1px solid #333', borderRadius: 12, color: '#fff', fontSize: 12 };

function weekStart(d: string) {
  const dt = new Date(d + 'T12:00:00');
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return dt.toLocaleDateString('sv-SE');
}

export default function EvolutionPanel({ studentId }: { studentId: string }) {
  const toast = useToast();
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [audits, setAudits] = useState<Record<string, AuditRow[]>>({});
  const [exercise, setExercise] = useState('');

  useEffect(() => {
    let off = false;
    setSessions(null);
    (async () => {
      const [s, a] = await Promise.all([
        supabase
          .from('workout_sessions')
          .select('id,performed_on,day_label,finished_at,set_logs(id,exercise_name,set_number,load_kg,reps,edit_count,edited_at)')
          .eq('student_id', studentId)
          .order('performed_on', { ascending: false })
          .limit(400),
        supabase.from('set_log_audit').select('set_log_id,old_load_kg,old_reps,new_load_kg,new_reps,changed_at').eq('student_id', studentId).order('changed_at'),
      ]);
      if (off) return;
      if (s.error) toast.error(errMsg(s.error));
      setSessions(((s.data ?? []) as unknown as SessionRow[]).map((x) => ({ ...x, set_logs: x.set_logs ?? [] })));
      const map: Record<string, AuditRow[]> = {};
      ((a.data ?? []) as AuditRow[]).forEach((r) => (map[r.set_log_id] ??= []).push(r));
      setAudits(map);
    })();
    return () => { off = true; };
  }, [studentId]);

  const exercises = useMemo(() => {
    const set = new Set<string>();
    sessions?.forEach((s) => s.set_logs.forEach((l) => set.add(l.exercise_name)));
    return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [sessions]);

  useEffect(() => {
    if (!exercise && exercises.length) setExercise(exercises[0]);
  }, [exercises, exercise]);

  const freq = useMemo(() => {
    const counts = new Map<string, number>();
    const now = new Date();
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i * 7);
      counts.set(weekStart(d.toLocaleDateString('sv-SE')), 0);
    }
    sessions?.forEach((s) => {
      const k = weekStart(s.performed_on);
      if (counts.has(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
    });
    return [...counts.entries()].map(([k, v]) => ({ semana: fmtShort(k), treinos: v }));
  }, [sessions]);

  const last30 = useMemo(() => {
    const lim = new Date();
    lim.setDate(lim.getDate() - 30);
    const limStr = lim.toLocaleDateString('sv-SE');
    return sessions?.filter((s) => s.performed_on >= limStr).length ?? 0;
  }, [sessions]);

  // Série do exercício selecionado, do mais antigo para o mais recente
  const series = useMemo(() => {
    if (!sessions || !exercise) return [];
    return sessions
      .map((s) => ({ s, logs: s.set_logs.filter((l) => l.exercise_name === exercise).sort((a, b) => a.set_number - b.set_number) }))
      .filter((x) => x.logs.length)
      .reverse()
      .map(({ s, logs }) => ({
        id: s.id,
        data: fmtShort(s.performed_on),
        date: s.performed_on,
        carga: Math.max(...logs.map((l) => Number(l.load_kg))),
        volume: logs.reduce((t, l) => t + Number(l.load_kg) * l.reps, 0),
        logs,
      }));
  }, [sessions, exercise]);

  if (!sessions) return <PageLoader />;
  if (!sessions.length) return <Empty text="Ainda não há treinos registrados." />;

  const lastTwo = series.slice(-2);
  const delta = lastTwo.length === 2 ? lastTwo[1].carga - lastTwo[0].carga : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <div className="mb-3 flex items-end justify-between">
            <h4 className="font-bold">Frequência semanal</h4>
            <span className="text-xs text-muted">{last30} treinos nos últimos 30 dias</span>
          </div>
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={freq}>
                <CartesianGrid stroke="#2a2a2a" vertical={false} />
                <XAxis dataKey="semana" stroke="#A0A0A0" fontSize={11} />
                <YAxis stroke="#A0A0A0" fontSize={11} allowDecimals={false} width={28} />
                <Tooltip contentStyle={tip} cursor={{ fill: '#2a2a2a' }} />
                <Bar dataKey="treinos" fill="#C81925" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h4 className="mb-3 font-bold">Últimos treinos</h4>
          <ul className="divide-y divide-line text-sm">
            {sessions.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>{fmtDate(s.performed_on)} · {s.day_label || 'Treino'}</span>
                <span className="text-xs text-muted">{s.set_logs.length} séries{s.finished_at ? ' · finalizado' : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-bold">Evolução por exercício</h4>
          <select className="input !w-auto max-w-full" value={exercise} onChange={(e) => setExercise(e.target.value)}>
            {exercises.map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>

        {series.length === 0 ? (
          <Empty text="Sem registros para este exercício." />
        ) : (
          <>
            <div className="h-60">
              <ResponsiveContainer>
                <LineChart data={series}>
                  <CartesianGrid stroke="#2a2a2a" />
                  <XAxis dataKey="data" stroke="#A0A0A0" fontSize={11} />
                  <YAxis stroke="#A0A0A0" fontSize={11} width={36} unit=" kg" domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip contentStyle={tip} formatter={(v: any, n: any) => (n === 'carga' ? [`${v} kg`, 'Maior carga'] : [v, n])} />
                  <Line type="monotone" dataKey="carga" stroke="#C81925" strokeWidth={3} dot={{ r: 4, fill: '#C81925' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {lastTwo.length === 2 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {lastTwo.map((x, i) => (
                  <div key={x.id} className="rounded-xl bg-bg p-3 text-sm">
                    <p className="text-xs text-muted">{i === 0 ? 'Treino anterior' : 'Último treino'} · {fmtDate(x.date)}</p>
                    <p className="mt-1 font-semibold">{x.logs.map((l) => `${l.load_kg}kg×${l.reps}`).join(' · ')}</p>
                  </div>
                ))}
                <div className="rounded-xl bg-bg p-3 text-sm">
                  <p className="text-xs text-muted">Comparativo (maior carga)</p>
                  <p className={`mt-1 text-xl font-extrabold ${delta! > 0 ? 'text-emerald-400' : delta! < 0 ? 'text-red-400' : ''}`}>
                    {delta! > 0 ? '+' : ''}{delta} kg
                  </p>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr><th className="py-2 pr-3">Data</th><th className="pr-3">Série</th><th className="pr-3">Carga</th><th className="pr-3">Reps</th><th>Obs.</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...series].reverse().flatMap((x) =>
                    x.logs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-3">{fmtDate(x.date)}</td>
                        <td className="pr-3">{l.set_number}</td>
                        <td className="pr-3">{l.load_kg} kg</td>
                        <td className="pr-3">{l.reps}</td>
                        <td>
                          {l.edit_count > 0 && (
                            <span
                              className="badge badge-amber"
                              title={(audits[l.id] ?? []).map((a) => `${fmtDate(a.changed_at)}: ${a.old_load_kg}kg×${a.old_reps} → ${a.new_load_kg}kg×${a.new_reps}`).join('\n')}
                            >
                              editado ×{l.edit_count}
                            </span>
                          )}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
