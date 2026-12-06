import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Pencil, Power, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { adminApi } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { GOALS, SEXES, errMsg, fmtDate } from '../../lib/utils';
import type { Student } from '../../lib/types';
import { Avatar, Modal, PageLoader } from '../../components/ui';
import StudentForm from '../../components/StudentForm';
import PlanList from '../../components/PlanList';
import EvolutionPanel from '../../components/EvolutionPanel';
import ResetPasswordModal from '../../components/ResetPasswordModal';
import DietEditor from '../../components/DietEditor';
import MeasurementsPanel from '../../components/MeasurementsPanel';

type Tab = 'dados' | 'medidas' | 'fichas' | 'dieta' | 'evolucao';

export default function StudentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [s, setS] = useState<Student | null | undefined>(undefined);
  const [username, setUsername] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('dados');
  const [edit, setEdit] = useState(false);
  const [reset, setReset] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('students').select('*').eq('id', id).maybeSingle();
    setS((data as Student | null) ?? null);
    if (data?.user_id) {
      const { data: p } = await supabase.from('profiles').select('username').eq('id', data.user_id).maybeSingle();
      setUsername(p?.username ?? null);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (s === undefined) return <PageLoader />;
  if (s === null) return <p className="text-muted">Aluno não encontrado.</p>;

  async function toggleActive() {
    if (!s?.user_id) return;
    try {
      await adminApi('set_active', { user_id: s.user_id, active: !s.active });
      toast.success(s.active ? 'Acesso desativado.' : 'Acesso reativado.');
      load();
    } catch (x) { toast.error(errMsg(x)); }
  }
  async function remove() {
    if (!s?.user_id) return;
    if (!window.confirm(`Excluir ${s.full_name} definitivamente? Fichas e todo o histórico de cargas serão apagados. Esta ação não pode ser desfeita.`)) return;
    try {
      await adminApi('delete_student', { user_id: s.user_id });
      toast.success('Aluno excluído.');
      nav('/admin/alunos');
    } catch (x) { toast.error(errMsg(x)); }
  }

  const tabs: [Tab, string][] = [['dados', 'Dados'], ['medidas', 'Medidas'], ['fichas', 'Fichas de treino'], ['dieta', 'Dieta'], ['evolucao', 'Evolução']];

  return (
    <div className="space-y-5">
      <Link to="/admin/alunos" className="inline-flex items-center gap-1 text-sm text-muted hover:text-white"><ArrowLeft size={16} /> Alunos</Link>

      <div className="card flex flex-wrap items-center gap-4">
        <Avatar url={s.photo_url} name={s.full_name} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold">{s.full_name}</h1>
          <p className="text-sm text-muted">Usuário: {username ?? '—'}</p>
          <span className={`badge mt-1 ${s.active ? 'badge-green' : 'badge-gray'}`}>{s.active ? 'Ativo' : 'Inativo'}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}><Pencil size={14} /> Editar</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setReset(true)}><KeyRound size={14} /> Senha</button>
          <button className="btn btn-ghost btn-sm" onClick={toggleActive}><Power size={14} /> {s.active ? 'Desativar' : 'Ativar'}</button>
          <button className="btn btn-danger btn-sm" onClick={remove}><Trash2 size={14} /> Excluir</button>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-card p-1">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold ${tab === k ? 'bg-brand text-white' : 'text-muted'}`}>{l}</button>
        ))}
      </div>

      {tab === 'dados' && (
        <div className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ['Idade', s.age ? `${s.age} anos` : '—'],
            ['Sexo', s.sex ? SEXES[s.sex] : '—'],
            ['Peso atual', s.weight_kg ? `${s.weight_kg} kg` : '—'],
            ['Altura', s.height_cm ? `${s.height_cm} cm` : '—'],
            ['Objetivo', s.goal ? GOALS[s.goal] : '—'],
            ['Início', fmtDate(s.start_date)],
          ] as [string, string][]).map(([k, v]) => (
            <div key={k}><p className="text-xs text-muted">{k}</p><p className="font-semibold">{v}</p></div>
          ))}
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="text-xs text-muted">Observações</p>
            <p className="whitespace-pre-wrap text-sm">{s.notes || '—'}</p>
          </div>
        </div>
      )}
      {tab === 'medidas' && <MeasurementsPanel studentId={s.id} />}
      {tab === 'fichas' && <PlanList studentId={s.id} />}
      {tab === 'dieta' && <DietEditor studentId={s.id} />}
      {tab === 'evolucao' && <EvolutionPanel studentId={s.id} />}

      <Modal open={edit} onClose={() => setEdit(false)} title="Editar aluno" wide>
        <StudentForm student={s} onCancel={() => setEdit(false)} onDone={() => { setEdit(false); load(); }} />
      </Modal>
      <ResetPasswordModal userId={reset ? s.user_id : null} name={s.full_name} onClose={() => setReset(false)} />
    </div>
  );
}
