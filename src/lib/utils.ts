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

/** Dias entre hoje e uma data YYYY-MM-DD (negativo = já passou). */
export function daysUntil(date: string): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  const [ty, tm, td] = todayStr().split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Reduz fotos (máx. 1000 px, JPEG) antes de enviar: economiza espaço e deixa o app mais rápido. */
export async function compressImage(file: File, maxSide = 1000, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || /gif|svg/.test(file.type)) return file;
  if (file.size < 150 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function uploadMedia(file: File, folder: string): Promise<string> {
  // logos mantêm o arquivo original (podem ter fundo transparente)
  if (!folder.startsWith('logo')) file = await compressImage(file);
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
