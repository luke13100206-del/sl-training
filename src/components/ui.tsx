import { ReactNode, useEffect } from 'react';
import { Loader2, X, User } from 'lucide-react';
import { useSettings } from '../lib/settings';

export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} size={18} />;
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-muted">
      <Spinner className="mr-2" /> Carregando...
    </div>
  );
}

export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
      <p>{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', h);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        className={`max-h-[92vh] w-full animate-fadeUp overflow-y-auto rounded-t-3xl border border-line bg-card p-5 sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-card2 hover:text-white" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, error, children, className = '' }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}

export function Avatar({ url, name, size = 48 }: { url?: string | null; name?: string; size?: number }) {
  const style = { width: size, height: size };
  if (url) return <img src={url} alt={name ?? ''} style={style} className="shrink-0 rounded-full border border-line object-cover" />;
  return (
    <div style={style} className="flex shrink-0 items-center justify-center rounded-full border border-line bg-card2 text-muted">
      {name ? <span className="font-bold" style={{ fontSize: size * 0.4 }}>{name.trim().charAt(0).toUpperCase()}</span> : <User size={size * 0.5} />}
    </div>
  );
}

export function StatCard({ label, value, icon }: { label: string; value: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex items-center gap-3">
      {icon && <div className="rounded-xl bg-brand/15 p-3 text-brand">{icon}</div>}
      <div>
        <p className="text-2xl font-extrabold leading-none">{value}</p>
        <p className="mt-1 text-xs text-muted">{label}</p>
      </div>
    </div>
  );
}

/** Logo do app. "header" = versão horizontal compacta (celular e topo); "full" = logo completa (menu lateral);
 *  "hero" = logo grande para a tela de login. Se o administrador enviar outra logo em Configurações, ela substitui a padrão.
 *  `size` ("lg" = completa) é mantido só por compatibilidade com telas antigas. */
export function Brand({ variant, size }: { variant?: 'header' | 'full' | 'hero'; size?: 'md' | 'lg' }) {
  const { settings } = useSettings();
  const v = variant ?? (size === 'lg' ? 'full' : 'header');
  const src = settings.logo_url || (v === 'header' ? '/logo-header.png' : '/logo-full.png');
  const cls =
    v === 'hero' ? 'w-full max-w-[380px] object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)]'
    : v === 'full' ? 'max-h-28 w-auto max-w-[280px] object-contain'
    : 'h-8 w-auto max-w-[220px] object-contain';
  return <img src={src} alt={settings.app_name} className={cls} />;
}
