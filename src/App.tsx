import { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { configured } from './lib/supabase';
import type { Role } from './lib/types';
import { PageLoader } from './components/ui';
import AdminLayout from './components/AdminLayout';
import StudentLayout from './components/StudentLayout';
import Login from './pages/Login';
import SetupNotice from './pages/SetupNotice';
import Dashboard from './pages/admin/Dashboard';
import Students from './pages/admin/Students';
import StudentDetail from './pages/admin/StudentDetail';
import Plans from './pages/admin/Plans';
import PlanBuilder from './pages/admin/PlanBuilder';
import Exercises from './pages/admin/Exercises';
import Evolution from './pages/admin/Evolution';
import SettingsPage from './pages/admin/SettingsPage';
import Trainers from './pages/admin/Trainers';
import Home from './pages/student/Home';
import MyPlan from './pages/student/MyPlan';
import DayWorkout from './pages/student/DayWorkout';
import HistoryPage from './pages/student/HistoryPage';
import DietPage from './pages/student/DietPage';
import ProfilePage from './pages/student/ProfilePage';

const homeFor = (role: Role) => (role === 'student' ? '/' : '/admin');

function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!profile) return <Navigate to="/login" replace />;
  if (!roles.includes(profile.role)) return <Navigate to={homeFor(profile.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  const { profile, loading } = useAuth();
  if (!configured) return <SetupNotice />;
  if (loading) return <PageLoader />;

  return (
    <Routes>
      <Route path="/login" element={profile ? <Navigate to={homeFor(profile.role)} replace /> : <Login />} />

      <Route path="/admin" element={<Guard roles={['admin', 'trainer']}><AdminLayout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="alunos" element={<Students />} />
        <Route path="alunos/:id" element={<StudentDetail />} />
        <Route path="fichas" element={<Plans />} />
        <Route path="fichas/:planId" element={<PlanBuilder />} />
        <Route path="exercicios" element={<Exercises />} />
        <Route path="evolucao" element={<Evolution />} />
        <Route path="treinadores" element={<Guard roles={['admin']}><Trainers /></Guard>} />
        <Route path="configuracoes" element={<Guard roles={['admin']}><SettingsPage /></Guard>} />
      </Route>

      <Route path="/" element={<Guard roles={['student']}><StudentLayout /></Guard>}>
        <Route index element={<Home />} />
        <Route path="ficha" element={<MyPlan />} />
        <Route path="ficha/:dayId" element={<DayWorkout />} />
        <Route path="dieta" element={<DietPage />} />
        <Route path="historico" element={<HistoryPage />} />
        <Route path="perfil" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
