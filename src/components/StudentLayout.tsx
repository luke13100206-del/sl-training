import { NavLink, Outlet } from 'react-router-dom';
import { ClipboardList, History, Home, User, Utensils } from 'lucide-react';
import { StudentProvider } from '../lib/student';
import { RestTimerProvider } from './RestTimer';
import { Brand } from './ui';

const tabs = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/ficha', label: 'Treino', icon: ClipboardList },
  { to: '/dieta', label: 'Dieta', icon: Utensils },
  { to: '/historico', label: 'Histórico', icon: History },
  { to: '/perfil', label: 'Perfil', icon: User },
];

export default function StudentLayout() {
  return (
    <StudentProvider>
      <RestTimerProvider>
        <div className="mx-auto min-h-screen max-w-2xl pb-40">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-center border-b border-line bg-bg/95 backdrop-blur">
            <Brand />
          </header>
          <main className="animate-fadeUp p-4"><Outlet /></main>
        </div>
        <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-[#161616]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto grid max-w-2xl grid-cols-5">
            {tabs.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `flex min-h-[64px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}
              >
                <Icon size={22} /> {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </RestTimerProvider>
    </StudentProvider>
  );
}
