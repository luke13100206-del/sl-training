import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

type Toast = { id: number; type: 'success' | 'error'; msg: string };
interface Api {
  success: (m: string) => void;
  error: (m: string) => void;
}
const Ctx = createContext<Api>({ success: () => {}, error: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((type: Toast['type'], msg: string) => {
    const id = Date.now() + Math.random();
    setItems((p) => [...p, { id, type, msg }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), type === 'error' ? 5000 : 2800);
  }, []);
  const api = useMemo<Api>(() => ({ success: (m) => push('success', m), error: (m) => push('error', m) }), [push]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex max-w-md animate-fadeUp items-center gap-2 rounded-xl border px-4 py-3 text-sm shadow-xl ${
              t.type === 'success' ? 'border-emerald-700 bg-emerald-950 text-emerald-100' : 'border-red-800 bg-red-950 text-red-100'
            }`}
          >
            {t.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
