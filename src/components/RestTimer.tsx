import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { Minus, Plus, Timer, X } from 'lucide-react';

interface Ctx {
  start: (seconds: number, label?: string) => void;
  stop: () => void;
}
const RestCtx = createContext<Ctx>({ start: () => {}, stop: () => {} });
export const useRestTimer = () => useContext(RestCtx);

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [left, setLeft] = useState(0);
  const [label, setLabel] = useState('');
  const [done, setDone] = useState(false);
  const fired = useRef(false);
  const audio = useRef<AudioContext | null>(null);

  const beep = useCallback(() => {
    try {
      const ctx = audio.current;
      if (ctx) {
        [0, 0.25, 0.5].forEach((t) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = 880;
          g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
          o.connect(g).connect(ctx.destination);
          o.start(ctx.currentTime + t);
          o.stop(ctx.currentTime + t + 0.2);
        });
      }
    } catch { /* sem áudio */ }
    try { navigator.vibrate?.([300, 120, 300, 120, 300]); } catch { /* sem vibração */ }
  }, []);

  const start = useCallback((seconds: number, l = '') => {
    try {
      if (!audio.current) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audio.current = new AC();
      }
      audio.current.resume();
    } catch { /* sem áudio */ }
    fired.current = false;
    setDone(false);
    setTotal(seconds);
    setLeft(seconds);
    setLabel(l);
    setEndAt(Date.now() + seconds * 1000);
  }, []);

  const stop = useCallback(() => {
    setEndAt(null);
    setDone(false);
  }, []);

  const adjust = (delta: number) => {
    setEndAt((e) => (e === null ? e : e + delta * 1000));
    setTotal((t) => Math.max(5, t + delta));
    fired.current = false;
    setDone(false);
  };

  useEffect(() => {
    if (endAt === null) return;
    const id = setInterval(() => {
      const r = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setLeft(r);
      if (r === 0 && !fired.current) {
        fired.current = true;
        setDone(true);
        beep();
      }
    }, 250);
    return () => clearInterval(id);
  }, [endAt, beep]);

  const pct = total > 0 ? Math.min(100, ((total - left) / total) * 100) : 100;

  return (
    <RestCtx.Provider value={{ start, stop }}>
      {children}
      {endAt !== null && (
        <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 px-3">
          <div className={`mx-auto max-w-2xl animate-fadeUp overflow-hidden rounded-2xl border shadow-2xl ${done ? 'border-brand bg-brand' : 'border-line bg-[#1a1a1a]'}`}>
            <div className="flex items-center gap-3 p-3">
              <Timer className={done ? 'text-white' : 'text-brand'} size={26} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-white/70">{done ? 'Descanso concluído!' : 'Descanso'}{label ? ` · ${label}` : ''}</p>
                <p className="text-3xl font-black tabular-nums leading-none">{done ? 'Bora! 💪' : fmt(left)}</p>
              </div>
              {!done && (
                <>
                  <button onClick={() => adjust(-15)} className="btn btn-ghost !min-h-[44px] !px-3" aria-label="Menos 15 segundos"><Minus size={16} />15</button>
                  <button onClick={() => adjust(15)} className="btn btn-ghost !min-h-[44px] !px-3" aria-label="Mais 15 segundos"><Plus size={16} />15</button>
                </>
              )}
              <button onClick={stop} className={`rounded-lg p-2 ${done ? 'bg-white/20' : 'text-muted'}`} aria-label="Fechar"><X size={22} /></button>
            </div>
            {!done && <div className="h-1.5 bg-card2"><div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>}
          </div>
        </div>
      )}
    </RestCtx.Provider>
  );
}
