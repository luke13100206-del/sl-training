import { FormEvent, useState } from 'react';
import { LogOut, Mail, MessageCircle, Phone, Instagram } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useSettings } from '../../lib/settings';
import { useStudent } from '../../lib/student';
import { useToast } from '../../lib/toast';
import { GOALS, SEXES, errMsg, fmtDate } from '../../lib/utils';
import { Avatar, PageLoader, Spinner } from '../../components/ui';
import MeasurementsPanel from '../../components/MeasurementsPanel';

export default function ProfilePage() {
  const { student, loading } = useStudent();
  const { profile, signOut } = useAuth();
  const { settings } = useSettings();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <PageLoader />;

  async function change(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast.error('A senha deve ter ao menos 8 caracteres.');
    if (pw !== pw2) return toast.error('As senhas não conferem.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error(errMsg(error));
    setPw(''); setPw2('');
    toast.success('Senha alterada.');
  }

  const rows: [string, string][] = student ? [
    ['Usuário', profile?.username ?? '—'],
    ['Idade', student.age ? `${student.age} anos` : '—'],
    ['Sexo', student.sex ? SEXES[student.sex] : '—'],
    ['Peso atual', student.weight_kg ? `${student.weight_kg} kg` : '—'],
    ['Altura', student.height_cm ? `${student.height_cm} cm` : '—'],
    ['Objetivo', student.goal ? GOALS[student.goal] : '—'],
    ['Início', fmtDate(student.start_date)],
  ] : [];
  const wa = settings.contact_whatsapp?.replace(/\D/g, '');

  return (
    <div className="space-y-4">
      <div className="card flex items-center gap-4">
        <Avatar url={student?.photo_url} name={student?.full_name ?? profile?.full_name} size={64} />
        <div><h1 className="text-lg font-extrabold">{student?.full_name ?? profile?.full_name}</h1><p className="text-xs text-muted">Aluno</p></div>
      </div>

      {student && (
        <div className="card grid grid-cols-2 gap-3">
          {rows.map(([k, v]) => <div key={k}><p className="text-xs text-muted">{k}</p><p className="text-sm font-semibold">{v}</p></div>)}
        </div>
      )}

      {student && (
        <section className="space-y-2">
          <h2 className="font-bold">Minhas medidas</h2>
          <MeasurementsPanel studentId={student.id} readOnly />
        </section>
      )}

      <form onSubmit={change} className="card space-y-3">
        <h2 className="font-bold">Alterar senha</h2>
        <input className="input" type="password" autoComplete="new-password" placeholder="Nova senha (mín. 8 caracteres)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <input className="input" type="password" autoComplete="new-password" placeholder="Confirmar nova senha" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <button className="btn btn-ghost w-full" disabled={busy}>{busy && <Spinner />} Salvar nova senha</button>
      </form>

      {(settings.contact_phone || wa || settings.contact_email || settings.contact_instagram) && (
        <div className="card space-y-2 text-sm">
          <h2 className="font-bold">Fale com seu treinador</h2>
          {settings.contact_phone && <a className="flex items-center gap-2" href={`tel:${settings.contact_phone}`}><Phone size={16} className="text-brand" /> {settings.contact_phone}</a>}
          {wa && <a className="flex items-center gap-2" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle size={16} className="text-brand" /> WhatsApp</a>}
          {settings.contact_email && <a className="flex items-center gap-2" href={`mailto:${settings.contact_email}`}><Mail size={16} className="text-brand" /> {settings.contact_email}</a>}
          {settings.contact_instagram && <p className="flex items-center gap-2"><Instagram size={16} className="text-brand" /> {settings.contact_instagram}</p>}
        </div>
      )}

      <button className="btn btn-danger w-full" onClick={signOut}><LogOut size={16} /> Sair da conta</button>
    </div>
  );
}
