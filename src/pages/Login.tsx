import { FormEvent, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Brand, Spinner } from '../components/ui';

export default function Login() {
  const { signIn } = useAuth();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!id.trim() || !pw) return setError('Informe usuário e senha.');
    setBusy(true);
    setError('');
    const err = await signIn(id, pw);
    if (err) setError(err);
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] bg-[url('/bg-login.jpg')] bg-cover bg-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm animate-fadeUp space-y-5">
        <div className="flex justify-center py-2"><Brand variant="hero" /></div>
        <div className="card space-y-4 !p-5 bg-card/90 backdrop-blur">
          <div>
            <label className="label">Usuário</label>
            <input className="input" autoCapitalize="none" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} placeholder="seu usuário (ou e-mail do administrador)" />
          </div>
          <div>
            <label className="label">Senha</label>
            <div className="relative">
              <input className="input pr-12" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Mostrar senha">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {error && <p className="rounded-lg bg-red-950/60 px-3 py-2 text-sm text-red-300">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy && <Spinner />} Entrar</button>
        </div>
        <p className="text-center text-xs text-muted">Alunos: use o usuário e a senha fornecidos pelo seu treinador.</p>
      </form>
    </div>
  );
}
