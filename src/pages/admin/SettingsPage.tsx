import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, KeyRound, Power } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { adminApi } from '../../lib/api';
import { useSettings } from '../../lib/settings';
import { useToast } from '../../lib/toast';
import { errMsg } from '../../lib/utils';
import { Avatar, Field, Spinner } from '../../components/ui';
import MediaField from '../../components/MediaField';
import ResetPasswordModal from '../../components/ResetPasswordModal';

const TABLES = ['app_settings', 'profiles', 'students', 'exercise_library', 'plans', 'plan_days', 'plan_exercises', 'workout_sessions', 'set_logs', 'set_log_audit', 'diet_plans', 'diet_meals', 'measurements', 'trainers', 'trainer_payments', 'trainer_activity'];

export default function SettingsPage() {
  const toast = useToast();
  const { settings, reload } = useSettings();
  const [f, setF] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [busyUpload, setBusyUpload] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [reset, setReset] = useState<{ id: string; name: string } | null>(null);
  const [backing, setBacking] = useState(false);
  const [newPw, setNewPw] = useState('');

  useEffect(() => setF(settings), [settings]);

  const loadUsers = async () => {
    const [s, p] = await Promise.all([
      supabase.from('students').select('id,user_id,full_name,photo_url,active').order('full_name'),
      supabase.from('profiles').select('id,username'),
    ]);
    const un = new Map((p.data ?? []).map((x: any) => [x.id, x.username]));
    setUsers((s.data ?? []).map((x: any) => ({ ...x, username: un.get(x.user_id) })));
  };
  useEffect(() => { loadUsers(); }, []);

  const set = (k: keyof typeof f, v: string | null) => setF((p) => ({ ...p, [k]: v }));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f.app_name.trim()) return toast.error('Informe o nome do aplicativo.');
    if (f.contact_email && !/^\S+@\S+\.\S+$/.test(f.contact_email)) return toast.error('E-mail de contato inválido.');
    setSaving(true);
    const { id: _id, ...rest } = f;
    const { error } = await supabase.from('app_settings').update({ ...rest, app_name: f.app_name.trim() }).eq('id', 1);
    setSaving(false);
    if (error) return toast.error(errMsg(error));
    await reload();
    toast.success('Configurações salvas.');
  }

  async function toggle(u: any) {
    try {
      await adminApi('set_active', { user_id: u.user_id, active: !u.active });
      toast.success(u.active ? 'Acesso desativado.' : 'Acesso reativado.');
      loadUsers();
    } catch (x) { toast.error(errMsg(x)); }
  }

  async function backup() {
    setBacking(true);
    try {
      const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
      for (const t of TABLES) {
        const rows: unknown[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from(t).select('*').range(from, from + 999);
          if (error) throw error;
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        out[t] = rows;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `sl-training-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup gerado.');
    } catch (x) { toast.error(errMsg(x)); } finally { setBacking(false); }
  }

  async function changeMyPassword(e: FormEvent) {
    e.preventDefault();
    if (newPw.length < 8) return toast.error('A senha deve ter ao menos 8 caracteres.');
    const { error } = await supabase.auth.updateUser({ password: newPw });
    if (error) return toast.error(errMsg(error));
    setNewPw('');
    toast.success('Sua senha foi alterada.');
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Configurações</h1>

      <form onSubmit={save} className="card space-y-4">
        <h2 className="font-bold">Aplicativo e contato</h2>
        <Field label="Nome do aplicativo">
          <input className="input" value={f.app_name} onChange={(e) => set('app_name', e.target.value)} />
        </Field>
        <MediaField label="Logo (envie a logo original da SL Suplementos)" kind="image" folder="logo" value={f.logo_url} onChange={(u) => set('logo_url', u)} onBusy={setBusyUpload} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Telefone"><input className="input" value={f.contact_phone ?? ''} onChange={(e) => set('contact_phone', e.target.value)} /></Field>
          <Field label="WhatsApp"><input className="input" value={f.contact_whatsapp ?? ''} onChange={(e) => set('contact_whatsapp', e.target.value)} placeholder="DDD + número" /></Field>
          <Field label="E-mail"><input className="input" type="email" value={f.contact_email ?? ''} onChange={(e) => set('contact_email', e.target.value)} /></Field>
          <Field label="Instagram"><input className="input" value={f.contact_instagram ?? ''} onChange={(e) => set('contact_instagram', e.target.value)} placeholder="@perfil" /></Field>
          <Field label="Endereço" className="sm:col-span-2"><input className="input" value={f.contact_address ?? ''} onChange={(e) => set('contact_address', e.target.value)} /></Field>
        </div>
        <div className="flex justify-end"><button className="btn btn-primary" disabled={saving || busyUpload}>{saving && <Spinner />} Salvar configurações</button></div>
      </form>

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Usuários (alunos)</h2>
          <Link to="/admin/alunos" className="text-sm text-brand">Editar dados dos alunos →</Link>
        </div>
        {users.length === 0 ? <p className="text-sm text-muted">Nenhum aluno cadastrado.</p> : (
          <ul className="divide-y divide-line">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar url={u.photo_url} name={u.full_name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{u.full_name}</p>
                  <p className="text-xs text-muted">{u.username ?? '—'}</p>
                </div>
                <span className={`badge ${u.active ? 'badge-green' : 'badge-gray'}`}>{u.active ? 'Ativo' : 'Inativo'}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => setReset({ id: u.user_id, name: u.full_name })}><KeyRound size={14} /> Senha</button>
                <button className="btn btn-ghost btn-sm" onClick={() => toggle(u)}><Power size={14} /> {u.active ? 'Desativar' : 'Ativar'}</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-bold">Backup dos dados</h2>
          <p className="text-sm text-muted">Baixa um arquivo JSON com alunos, fichas, exercícios e todo o histórico de cargas. Imagens e vídeos ficam no Supabase Storage.</p>
          <button className="btn btn-ghost" onClick={backup} disabled={backing}>{backing ? <Spinner /> : <Download size={16} />} Baixar backup</button>
        </section>
        <form onSubmit={changeMyPassword} className="card space-y-3">
          <h2 className="font-bold">Minha senha (administrador)</h2>
          <input className="input" type="password" autoComplete="new-password" placeholder="Nova senha (mín. 8 caracteres)" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          <button className="btn btn-ghost">Alterar senha</button>
        </form>
      </div>

      <ResetPasswordModal userId={reset?.id ?? null} name={reset?.name ?? ''} onClose={() => setReset(null)} />
    </div>
  );
}
