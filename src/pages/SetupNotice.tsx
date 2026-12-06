export default function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-lg space-y-3">
        <h1 className="text-xl font-extrabold">Configuração pendente</h1>
        <p className="text-sm text-muted">
          Defina <code className="text-white">VITE_SUPABASE_URL</code> e <code className="text-white">VITE_SUPABASE_ANON_KEY</code> no arquivo{' '}
          <code className="text-white">.env</code> (veja <code className="text-white">.env.example</code>) e reinicie o servidor. O passo a passo completo está no README.
        </p>
      </div>
    </div>
  );
}
