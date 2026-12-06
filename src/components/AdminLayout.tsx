import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AlertTriangle, ClipboardList, Dumbbell, LayoutDashboard, LogOut, Menu, Settings, TrendingUp, UserCog, Users, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useSettings } from '../lib/settings';
import { useTrainerStatus } from '../lib/trainer';
import { Brand, PageLoader } from './ui';

const items = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/alunos', label: 'Alunos', icon: Users },
  { to: '/admin/fichas', label: 'Fichas de treino', icon: ClipboardList },
  { to: '/admin/exercicios', label: 'Exercícios', icon: Dumbbell },
  { to: '/admin/evolucao', label: 'Evolução dos alunos', icon: TrendingUp },
  { to: '/admin/treinadores', label: 'Treinadores', icon: UserCog, owner: true },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings, owner: true },
];

function Blocked() {
  const { signOut } = useAuth();
  const { settings } = useSettings();
  const wa = settings.contact_whatsapp?.replace(/\D/g, '');
  return (
    <div className="mx-auto mt-16 max-w-md space-y-4 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand/20 text-brand"><AlertTriangle size={30} /></div>
      <h1 className="text-2xl font-extrabold">Mensalidade vencida</h1>
      <p className="text-muted">O seu acesso está bloqueado até a renovação. Seus alunos e fichas continuam salvos e voltam a aparecer assim que o pagamento for confirmado.</p>
      {wa && <a className="btn btn-primary" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">Falar com o suporte</a>}
      {!wa && settings.contact_email && <p className="text-sm">Contato: {settings.contact_email}</p>}
      <div><button className="btn btn-ghost" onClick={signOut}>Sair</button></div>
    </div>
  );
}

export default function AdminLayout() {
  const { signOut, profile } = useAuth();
  const isOwner = profile?.role === 'admin';
  const ts = useTrainerStatus();
  const [open, setOpen] = useState(false);
  useLocation();

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.filter((i) => isOwner || !i.owner).map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${isActive ? 'bg-brand text-white' : 'text-muted hover:bg-card2 hover:text-white'}`
          }
        >
          <Icon size={19} /> {label}
        </NavLink>
      ))}
      <div className="mt-auto border-t border-line pt-3">
        <p className="truncate px-3 pb-2 text-xs text-muted">{profile?.full_name || (isOwner ? 'Administrador' : 'Treinador')}</p>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted hover:bg-card2 hover:text-white">
          <LogOut size={19} /> Sair
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-[#161616] lg:flex">
        <div className="flex items-center justify-center border-b border-line px-4 py-5"><Brand variant="full" /></div>
        {nav}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/95 px-4 backdrop-blur lg:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-white" aria-label="Menu"><Menu /></button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/70" />
          <aside className="absolute inset-y-0 left-0 flex w-72 animate-fadeUp flex-col bg-[#161616]" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <Brand />
              <button onClick={() => setOpen(false)} className="p-2" aria-label="Fechar"><X /></button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:ml-64 lg:p-8">
        <div className="mx-auto max-w-6xl animate-fadeUp">
          {ts.loading ? <PageLoader /> : ts.blocked ? <Blocked /> : (
            <>
              {profile?.role === 'trainer' && ts.trainer && ts.daysLeft <= 5 && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-900/20 p-3 text-sm text-amber-200">
                  <AlertTriangle size={18} className="shrink-0" />
                  {ts.daysLeft > 0 ? `Sua mensalidade vence em ${ts.daysLeft} dia${ts.daysLeft > 1 ? 's' : ''}.`
                    : ts.daysLeft === 0 ? 'Sua mensalidade vence hoje.'
                    : `Mensalidade vencida. O acesso será bloqueado em ${ts.trainer.grace_days + ts.daysLeft + 1} dia(s) se não for renovada.`}
                </div>
              )}
              <Outlet />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
