import { supabase } from './supabase';

export const WEEKDAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const WEEKDAYS_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
export const DAY_LABELS = ['Treino A', 'Treino B', 'Treino C', 'Treino D', 'Treino E'];

/** 0 = segunda ... 6 = domingo */
export const todayIndex = () => (new Date().getDay() + 6) % 7;
/** YYYY-MM-DD no fuso local */
export const todayStr = () => new Date().toLocaleDateString('sv-SE');

export const GOALS: Record<string, string> = {
  hipertrofia: 'Hipertrofia',
  emagrecimento: 'Emagrecimento',
  recomposicao: 'Recomposição corporal',
  condicionamento: 'Condicionamento físico',
};
export const SEXES: Record<string, string> = { masculino: 'Masculino', feminino: 'Feminino', outro: 'Outro' };

export const EXECUTION_TYPES = ['normal', 'drop-set', 'bi-set', 'tri-set', 'rest-pause', 'cluster', 'pirâmide', 'isometria', 'outro'];
export const MUSCLE_GROUPS = [
  'Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Quadríceps', 'Posterior de coxa',
  'Glúteos', 'Panturrilha', 'Abdômen', 'Trapézio', 'Cardio', 'Corpo inteiro',
];

export function fmtDate(d?: string | null) {
  if (!d) return '—';
  const [y, m, day] = d.slice(0, 10).split('-');
  return `${day}/${m}/${y}`;
}
export function fmtShort(d: string) {
  const [, m, day] = d.slice(0, 10).split('-');
  return `${day}/${m}`;
}
export function fmtDateTime(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export const DOMAIN = 'alunos.sltraining.app';
/** Aluno entra com "usuário"; admin pode entrar com e-mail. */
export const usernameToEmail = (v: string) => (v.includes('@') ? v.trim() : `${v.trim().toLowerCase()}@${DOMAIN}`);

export function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Erro inesperado.';
}

export async function uploadMedia(file: File, folder: string): Promise<string> {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('media').upload(path, file, { cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

export type ParsedVideo = { type: 'youtube' | 'vimeo' | 'file'; src: string; id?: string };
export function parseVideo(url: string): ParsedVideo {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return { type: 'youtube', id: yt[1], src: `https://www.youtube.com/embed/${yt[1]}?rel=0&playsinline=1` };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { type: 'vimeo', id: vm[1], src: `https://player.vimeo.com/video/${vm[1]}` };
  return { type: 'file', src: url };
}

/** Foto, ou miniatura do YouTube quando houver. */
export function thumbFor(photo?: string | null, video?: string | null): string | null {
  if (photo) return photo;
  if (video) {
    const p = parseVideo(video);
    if (p.type === 'youtube') return `https://img.youtube.com/vi/${p.id}/hqdefault.jpg`;
  }
  return null;
}

export const num = (v: string): number | null => {
  const t = v.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};
