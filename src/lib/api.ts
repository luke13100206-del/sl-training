import { supabase } from './supabase';

/** Chama a Edge Function "admin-users" (operações que exigem service_role). */
export async function adminApi<T = unknown>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  // garante um login válido (renova a sessão se estiver perto de expirar)
  let { data: { session } } = await supabase.auth.getSession();
  if (!session || (session.expires_at ?? 0) * 1000 < Date.now() + 60_000) {
    const r = await supabase.auth.refreshSession();
    session = r.data.session;
  }
  if (!session) throw new Error('Sua sessão expirou. Saia e entre novamente.');
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action, ...payload },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) {
    let msg = error.message;
    try {
      const j = await (error as unknown as { context: Response }).context.json();
      if (j?.error) msg = j.error;
    } catch { /* mantém a mensagem padrão */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}
