import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardList, Dumbbell, LayoutDashboard, LogOut, Menu, Settings, TrendingUp, Users, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Brand } from './ui';

const items = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/alunos', label: 'Alunos', icon: Users },
  { to: '/admin/fichas', label: 'Fichas de treino', icon: ClipboardList },
  { to: '/admin/exercicios', label: 'Exercícios', icon: Dumbbell },
  { to: '/admin/evolucao', label: 'Evolução dos alunos', icon: TrendingUp },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
];

export default function AdminLayout() {
  const { signOut, profile } = useAuth();
  const [open, setOpen] = useState(false);
  useLocation();

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.map(({ to, label, icon: Icon, end }) => (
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
        <p className="truncate px-3 pb-2 text-xs text-muted">{profile?.full_name || 'Administrador'}</p>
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
        <div className="mx-auto max-w-6xl animate-fadeUp"><Outlet /></div>
      </main>
    </div>
  );
}
