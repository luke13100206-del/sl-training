import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { usernameToEmail } from './utils';
import type { Profile } from './types';

interface AuthCtx {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);

async function fetchProfile(uid: string): Promise<Profile | null> {
  const { data } = await supabase.from('profiles').select('id,role,full_name,username,active').eq('id', uid).maybeSingle();
  return (data as Profile | null) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    if (!sessionReady) return;
    if (!uid) {
      setProfile(null);
      setProfileReady(true);
      return;
    }
    let cancelled = false;
    setProfileReady(false);
    fetchProfile(uid).then((p) => {
      if (cancelled) return;
      setProfile(p && p.active ? p : null);
      setProfileReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, sessionReady]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(identifier), password });
    if (error) return 'Usuário ou senha incorretos.';
    const p = await fetchProfile(data.user.id);
    if (!p || !p.active) {
      await supabase.auth.signOut();
      return 'Acesso desativado. Fale com o seu treinador.';
    }
    setProfile(p);
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const loading = !sessionReady || (Boolean(session) && !profileReady);
  return <Ctx.Provider value={{ session, profile, loading, signIn, signOut }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
