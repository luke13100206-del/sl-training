import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { daysUntil } from './utils';
import type { Trainer } from './types';

export interface TrainerStatus {
  loading: boolean;
  trainer: Trainer | null;
  /** dias até o vencimento (negativo = vencida) */
  daysLeft: number;
  /** passou do vencimento + tolerância */
  blocked: boolean;
  overdue: boolean;
  reload: () => void;
}

/** Situação da mensalidade do treinador logado (para o dono retorna "em dia"). */
export function useTrainerStatus(): TrainerStatus {
  const { profile } = useAuth();
  const isTrainer = profile?.role === 'trainer';
  const [trainer, setTrainer] = useState<Trainer | null>(null);
  const [loading, setLoading] = useState(isTrainer);

  const load = useCallback(async () => {
    if (!profile || profile.role !== 'trainer') return setLoading(false);
    const { data } = await supabase.from('trainers').select('*').eq('user_id', profile.id).maybeSingle();
    setTrainer((data as Trainer | null) ?? null);
    setLoading(false);
    supabase.rpc('touch_activity').then(() => {});
  }, [profile?.id, profile?.role]);
  useEffect(() => { load(); }, [load]);

  if (!isTrainer) return { loading: false, trainer: null, daysLeft: 999, blocked: false, overdue: false, reload: load };
  const daysLeft = trainer ? daysUntil(trainer.due_date) : -999;
  const blocked = !trainer || daysLeft + trainer.grace_days < 0;
  return { loading, trainer, daysLeft, blocked, overdue: daysLeft < 0, reload: load };
}
