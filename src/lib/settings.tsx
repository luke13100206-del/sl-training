import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from './supabase';
import type { AppSettings } from './types';

const fallback: AppSettings = {
  id: 1, app_name: 'SL TRAINING', logo_url: null,
  contact_phone: null, contact_email: null, contact_whatsapp: null, contact_instagram: null, contact_address: null,
};
const Ctx = createContext<{ settings: AppSettings; reload: () => Promise<void> }>({ settings: fallback, reload: async () => {} });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(fallback);
  const reload = useCallback(async () => {
    const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
    if (data) setSettings(data as AppSettings);
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { document.title = settings.app_name; }, [settings.app_name]);
  return <Ctx.Provider value={{ settings, reload }}>{children}</Ctx.Provider>;
}
export const useSettings = () => useContext(Ctx);
