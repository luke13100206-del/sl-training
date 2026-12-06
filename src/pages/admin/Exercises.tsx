import { useCallback, useEffect, useState } from 'react';
import { Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../lib/toast';
import { useAuth } from '../../lib/auth';
import { MUSCLE_GROUPS, errMsg, thumbFor } from '../../lib/utils';
import type { ExerciseData, LibraryExercise } from '../../lib/types';
import { Empty, Modal, PageLoader } from '../../components/ui';
import ExerciseForm from '../../components/ExerciseForm';
import { VideoModal } from '../../components/VideoPlayer';

export default function Exercises() {
  const toast = useToast();
  const { profile } = useAuth();
  const isTrainer = profile?.role === 'trainer';
  const [rows, setRows] = useState<LibraryExercise[] | null>(null);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [modal, setModal] = useState<null | { ex?: LibraryExercise }>(null);
  const [video, setVideo] = useState<LibraryExercise | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('exercise_library').select('*').order('name');
    if (error) toast.error(errMsg(error));
    setRows((data ?? []) as LibraryExercise[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(v: ExerciseData) {
    const ex = modal?.ex;
    const { error } = ex ? await supabase.from('exercise_library').update(v).eq('id', ex.id) : await supabase.from('exercise_library').insert(v);
    if (error) throw error;
    toast.success(ex ? 'Exercício atualizado.' : 'Exercício adicionado à biblioteca.');
    setModal(null);
    load();
  }
  async function remove(ex: LibraryExercise) {
    if (!window.confirm(`Excluir "${ex.name}" da biblioteca? As fichas que já usam este exercício não são afetadas.`)) return;
    const { error } = await supabase.from('exercise_library').delete().eq('id', ex.id);
    if (error) return toast.error(errMsg(error));
    toast.success('Exercício excluído.');
    load();
  }

  if (!rows) return <PageLoader />;
  const list = rows.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()) && (!group || e.muscle_group === group));
  const groups = [...new Set([...MUSCLE_GROUPS, ...rows.map((r) => r.muscle_group).filter(Boolean)])];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Biblioteca de exercícios</h1>
        <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={18} /> Novo exercício</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input className="input !w-auto min-w-[200px] flex-1" placeholder="Buscar exercício..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">Todos os grupos</option>
          {groups.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <Empty text={rows.length ? 'Nenhum exercício encontrado.' : 'A biblioteca está vazia. Cadastre seus exercícios para reutilizá-los nas fichas.'} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => {
            const t = thumbFor(e.photo_url, e.video_url);
            return (
              <div key={e.id} className="card space-y-3">
                <div className="flex gap-3">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-bg text-muted">
                    {t ? <img src={t} alt="" className="h-full w-full object-cover" /> : <Dumbbell />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold leading-tight">{e.name}</p>
                    <p className="text-xs text-muted">{e.muscle_group} · {e.sets}×{e.reps} · {e.rest_seconds}s</p>
                    {e.execution_type !== 'normal' && <span className="badge badge-red mt-1">{e.execution_type}</span>}
                    {!e.trainer_id && isTrainer && <span className="badge badge-gray mt-1 ml-1">Biblioteca padrão</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {e.video_url && <button className="btn btn-ghost btn-sm" onClick={() => setVideo(e)}><Play size={14} /> Vídeo</button>}
                  {(!isTrainer || e.trainer_id) && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setModal({ ex: e })}><Pencil size={14} /> Editar</button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(e)}><Trash2 size={14} /></button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.ex ? 'Editar exercício' : 'Novo exercício'} wide>
        {modal && <ExerciseForm initial={modal.ex} onSubmit={save} onCancel={() => setModal(null)} />}
      </Modal>
      <VideoModal url={video?.video_url ?? null} title={video?.name ?? ''} onClose={() => setVideo(null)} />
    </div>
  );
}
