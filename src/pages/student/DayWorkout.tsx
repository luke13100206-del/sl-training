import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Dumbbell, Flag, Play, Save, Timer } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStudent } from '../../lib/student';
import { useToast } from '../../lib/toast';
import { WEEKDAYS, errMsg, num, thumbFor, todayStr } from '../../lib/utils';
import type { PlanExercise } from '../../lib/types';
import { Empty, Modal, PageLoader, Spinner } from '../../components/ui';
import { VideoModal } from '../../components/VideoPlayer';
import { useRestTimer } from '../../components/RestTimer';

interface LogRow { id: string; plan_exercise_id: string; set_number: number; load_kg: number; reps: number; edit_count: number }
interface Prev { load_kg: number; reps: number; set_number: number }

export default function DayWorkout() {
  const { dayId } = useParams();
  const nav = useNavigate();
  const { student, plan, loading } = useStudent();
  const toast = useToast();
  const rest = useRestTimer();
  const day = plan?.plan_days.find((d) => d.id === dayId);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [finishedAt, setFinishedAt] = useState<string | null>(null);
  const [logs, setLogs] = useState<Record<string, LogRow[]>>({});
  const [prev, setPrev] = useState<Record<string, Prev[]>>({});
  const [ready, setReady] = useState(false);
  const [video, setVideo] = useState<PlanExercise | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    if (!student || !day) return;
    const today = todayStr();
    const { data: ses } = await supabase
      .from('workout_sessions')
      .select('id,finished_at,started_at')
      .eq('student_id', student.id)
      .eq('plan_day_id', day.id)
      .eq('performed_on', today)
      .maybeSingle();
    setSessionId(ses?.id ?? null);
    setStartedAt(ses?.started_at ?? null);
    setFinishedAt(ses?.finished_at ?? null);

    const ids = (day.plan_exercises ?? []).map((e) => e.id);
    const todays: Record<string, LogRow[]> = {};
    if (ses) {
      const { data } = await supabase.from('set_logs').select('id,plan_exercise_id,set_number,load_kg,reps,edit_count').eq('session_id', ses.id);
      (data ?? []).forEach((l: any) => (todays[l.plan_exercise_id] ??= []).push(l));
    }
    setLogs(todays);

    if (ids.length) {
      const { data } = await supabase
        .from('set_logs')
        .select('plan_exercise_id,session_id,set_number,load_kg,reps,created_at')
        .in('plan_exercise_id', ids)
        .order('created_at', { ascending: false })
        .limit(400);
      const first: Record<string, string> = {};
      const out: Record<string, Prev[]> = {};
      (data ?? []).forEach((l: any) => {
        if (l.session_id === ses?.id) return;
        first[l.plan_exercise_id] ??= l.session_id;
        if (first[l.plan_exercise_id] === l.session_id) (out[l.plan_exercise_id] ??= []).push(l);
      });
      Object.values(out).forEach((a) => a.sort((x, y) => x.set_number - y.set_number));
      setPrev(out);
    }
    setReady(true);
  }, [student?.id, day?.id]);
  useEffect(() => { load(); }, [load]);

  async function ensureSession(): Promise<string> {
    if (sessionId) return sessionId;
    const { data, error } = await supabase
      .from('workout_sessions')
      .upsert({ student_id: student!.id, plan_day_id: day!.id, day_label: day!.label || day!.title || 'Treino', performed_on: todayStr() }, { onConflict: 'student_id,plan_day_id,performed_on' })
      .select('id,started_at')
      .single();
    if (error) throw error;
    setSessionId(data.id);
    setStartedAt(data.started_at);
    return data.id;
  }

  async function saveExercise(ex: PlanExercise, rows: { load: string; reps: string }[]) {
    const valid: { set_number: number; load_kg: number; reps: number }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const { load, reps } = rows[i];
      if (!load.trim() && !reps.trim()) continue;
      const l = num(load), r = num(reps);
      if (l === null || r === null || Number.isNaN(l) || Number.isNaN(r)) throw new Error(`Série ${i + 1}: preencha carga e repetições.`);
      if (l < 0 || l > 1000) throw new Error(`Série ${i + 1}: carga inválida.`);
      if (!Number.isInteger(r) || r < 0 || r > 1000) throw new Error(`Série ${i + 1}: repetições inválidas.`);
      valid.push({ set_number: i + 1, load_kg: l, reps: r });
    }
    if (!valid.length) throw new Error('Preencha ao menos uma série.');
    const sid = await ensureSession();
    const { error } = await supabase.from('set_logs').upsert(
      valid.map((v) => ({ ...v, session_id: sid, student_id: student!.id, plan_exercise_id: ex.id, exercise_name: ex.name })),
      { onConflict: 'session_id,plan_exercise_id,set_number' },
    );
    if (error) throw error;
    toast.success(`${ex.name}: cargas salvas.`);
    await load();
  }

  async function finish() {
    setFinishing(true);
    try {
      const sid = await ensureSession();
      const now = new Date().toISOString();
      const { error } = await supabase.from('workout_sessions').update({ finished_at: now }).eq('id', sid);
      if (error) throw error;
      setFinishedAt(now);
      setConfirmOpen(false);
      rest.stop();
      toast.success('Treino finalizado. Bom trabalho! 💪');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) { toast.error(errMsg(x)); } finally { setFinishing(false); }
  }

  if (loading || (day && !ready)) return <PageLoader />;
  if (!day) return <Empty text="Treino não encontrado.">{<Link to="/ficha" className="text-brand">Voltar</Link>}</Empty>;

  const exs = day.plan_exercises ?? [];
  const done = exs.filter((e) => (logs[e.id]?.length ?? 0) > 0).length;
  const finished = Boolean(finishedAt);
  const minutes = finishedAt && startedAt ? Math.max(1, Math.round((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 60000)) : null;

  return (
    <div className="space-y-4">
      <Link to="/ficha" className="inline-flex items-center gap-1 text-sm text-muted"><ArrowLeft size={16} /> Minha ficha</Link>
      <div>
        <p className="text-xs font-bold uppercase text-brand">{WEEKDAYS[day.weekday]}</p>
        <h1 className="text-2xl font-extrabold">{day.label || 'Treino'}</h1>
        <p className="text-sm text-muted">{day.title}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-card2"><div className="h-full bg-brand transition-all" style={{ width: `${exs.length ? (done / exs.length) * 100 : 0}%` }} /></div>
        <p className="mt-1 text-xs text-muted">{done}/{exs.length} exercícios registrados hoje</p>
      </div>

      {finished && (
        <div className="card flex items-center gap-3 border-emerald-700 bg-emerald-950/40">
          <CheckCircle2 className="shrink-0 text-emerald-400" size={32} />
          <div>
            <p className="font-extrabold">Treino finalizado!</p>
            <p className="text-sm text-emerald-200/80">{done}/{exs.length} exercícios registrados{minutes ? ` · ${minutes} min` : ''}</p>
          </div>
        </div>
      )}

      {exs.length === 0 ? <Empty text="Este treino ainda não tem exercícios." /> : exs.map((ex, i) => (
        <ExerciseCard key={ex.id + (logs[ex.id]?.length ?? 0)} index={i + 1} ex={ex} saved={logs[ex.id] ?? []} prev={prev[ex.id] ?? []} onVideo={() => setVideo(ex)} onSave={(rows) => saveExercise(ex, rows)} />
      ))}

      {exs.length > 0 && (
        finished ? (
          <button className="btn btn-ghost w-full !min-h-[52px] text-base" onClick={() => nav('/')}>Voltar ao início</button>
        ) : (
          <button className="btn btn-primary w-full !min-h-[56px] text-base" onClick={() => setConfirmOpen(true)}>
            <Flag size={18} /> Finalizar treino
          </button>
        )
      )}

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Finalizar o treino de hoje?">
        <p className="text-sm text-muted">Você registrou <b className="text-white">{done} de {exs.length}</b> exercícios.{done < exs.length ? ' Os que faltam ficarão sem registro.' : ' Mandou bem!'}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setConfirmOpen(false)}>Voltar ao treino</button>
          <button className="btn btn-primary" onClick={finish} disabled={finishing}>{finishing ? <Spinner /> : <CheckCircle2 size={16} />} Finalizar</button>
        </div>
      </Modal>

      <VideoModal url={video?.video_url ?? null} title={video?.name ?? ''} onClose={() => setVideo(null)} />
    </div>
  );
}

function ExerciseCard({ index, ex, saved, prev, onVideo, onSave }: {
  index: number; ex: PlanExercise; saved: LogRow[]; prev: Prev[]; onVideo: () => void; onSave: (rows: { load: string; reps: string }[]) => Promise<void>;
}) {
  const toast = useToast();
  const rest = useRestTimer();
  const [rows, setRows] = useState(() =>
    Array.from({ length: Math.max(ex.sets, ...saved.map((s) => s.set_number)) }, (_, i) => {
      const s = saved.find((x) => x.set_number === i + 1);
      return { load: s ? String(s.load_kg) : '', reps: s ? String(s.reps) : '' };
    }),
  );
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(saved.length === 0);
  const t = thumbFor(ex.photo_url, ex.video_url);
  const edited = saved.some((s) => s.edit_count > 0);
  const restSeconds = ex.rest_seconds > 0 ? ex.rest_seconds : 60;

  const upd = (i: number, k: 'load' | 'reps', v: string) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  return (
    <div className="card space-y-3">
      <div className="flex gap-3">
        <button type="button" onClick={ex.video_url ? onVideo : undefined} className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-bg text-muted">
          {t ? <img src={t} alt="" className="h-full w-full object-cover" /> : <Dumbbell size={28} />}
          {ex.video_url && <span className="absolute inset-0 flex items-center justify-center bg-black/40"><Play className="fill-white text-white" size={26} /></span>}
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-tight">{index}. {ex.name}</p>
          <p className="mt-1 text-sm"><b>{ex.sets}</b> séries × <b>{ex.reps}</b> reps</p>
          <p className="flex items-center gap-1 text-xs text-muted"><Clock size={12} /> descanso {ex.rest_seconds}s{ex.suggested_load ? ` · sugerido ${ex.suggested_load}` : ''}</p>
          {ex.execution_type !== 'normal' && <span className="badge badge-red mt-1">{ex.execution_type}</span>}
        </div>
        {saved.length > 0 && <CheckCircle2 className="shrink-0 text-emerald-400" size={22} />}
      </div>
      {ex.technical_notes && <p className="rounded-lg bg-bg p-2 text-xs text-muted">{ex.technical_notes}</p>}
      {ex.video_url && <button className="btn btn-ghost w-full" onClick={onVideo}><Play size={16} /> Assistir demonstração</button>}

      <button className="w-full text-left text-sm font-semibold text-brand" onClick={() => setOpen((o) => !o)}>{open ? 'Ocultar registro de cargas' : 'Registrar cargas'}</button>

      {open && (
        <div className="space-y-2">
          {prev.length > 0 && <p className="text-xs text-muted">Última vez: {prev.map((p) => `${p.load_kg}kg×${p.reps}`).join(' · ')}</p>}
          <div className="grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2 text-center text-[11px] font-semibold text-muted"><span>Série</span><span>Carga (kg)</span><span>Reps</span><span>Descanso</span></div>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2">
              <span className="text-center text-sm font-bold text-muted">{i + 1}</span>
              <input className="input !py-3.5 text-center text-lg font-bold" inputMode="decimal" placeholder={prev[i] ? String(prev[i].load_kg) : '0'} value={r.load} onChange={(e) => upd(i, 'load', e.target.value)} />
              <input className="input !py-3.5 text-center text-lg font-bold" inputMode="numeric" placeholder={prev[i] ? String(prev[i].reps) : '0'} value={r.reps} onChange={(e) => upd(i, 'reps', e.target.value)} />
              <button
                type="button"
                className="flex h-12 items-center justify-center rounded-xl border border-line bg-card2 text-brand active:scale-95"
                onClick={() => rest.start(restSeconds, `${ex.name} · série ${i + 1}`)}
                aria-label={`Iniciar descanso de ${restSeconds} segundos`}
              >
                <Timer size={20} />
              </button>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <button type="button" className="text-xs text-muted underline" onClick={() => setRows((p) => [...p, { load: '', reps: '' }])}>+ adicionar série extra</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => rest.start(restSeconds, ex.name)}><Timer size={14} /> Descanso {restSeconds}s</button>
          </div>
          {saved.length > 0 && <p className="text-[11px] text-amber-300/80">Alterar valores já salvos fica registrado no seu histórico e é visível ao treinador.</p>}
          {edited && <p className="text-[11px] text-amber-300">Este exercício já foi editado hoje.</p>}
          <button
            className="btn btn-primary w-full !min-h-[50px]"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try { await onSave(rows); } catch (x) { toast.error(errMsg(x)); } finally { setBusy(false); }
            }}
          >
            {busy ? <Spinner /> : <Save size={16} />} Salvar cargas
          </button>
        </div>
      )}
    </div>
  );
}
