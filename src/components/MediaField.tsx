import { useRef, useState } from 'react';
import { ImagePlus, Video, Trash2 } from 'lucide-react';
import { uploadMedia, errMsg, parseVideo, thumbFor } from '../lib/utils';
import { useToast } from '../lib/toast';
import { Spinner } from './ui';

interface Props {
  label: string;
  kind: 'image' | 'video';
  folder: string;
  value: string | null;
  onChange: (url: string | null) => void;
  onBusy?: (busy: boolean) => void;
}

const MAX = { image: 8 * 1024 * 1024, video: 50 * 1024 * 1024 };

export default function MediaField({ label, kind, folder, value, onChange, onBusy }: Props) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith(kind + '/')) return toast.error(kind === 'image' ? 'Selecione uma imagem.' : 'Selecione um arquivo de vídeo.');
    if (file.size > MAX[kind]) return toast.error(`Arquivo muito grande (máx. ${MAX[kind] / 1024 / 1024} MB).`);
    setBusy(true);
    onBusy?.(true);
    try {
      onChange(await uploadMedia(file, folder));
      toast.success('Upload concluído.');
    } catch (e) {
      toast.error('Falha no upload: ' + errMsg(e));
    } finally {
      setBusy(false);
      onBusy?.(false);
      if (ref.current) ref.current.value = '';
    }
  }

  const preview = kind === 'image' ? value : thumbFor(null, value);
  const isVideoFile = kind === 'video' && value && parseVideo(value).type === 'file';

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-start gap-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-bg text-muted">
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : isVideoFile ? <Video size={26} /> : kind === 'image' ? <ImagePlus size={26} /> : <Video size={26} />}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => ref.current?.click()}>
              {busy ? <Spinner /> : kind === 'image' ? <ImagePlus size={15} /> : <Video size={15} />}
              {busy ? 'Enviando...' : 'Enviar arquivo'}
            </button>
            {value && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => onChange(null)}>
                <Trash2 size={15} /> Remover
              </button>
            )}
          </div>
          <input
            className="input !py-2 text-xs"
            placeholder={kind === 'video' ? 'ou cole um link (YouTube, Vimeo ou arquivo .mp4)' : 'ou cole o link da imagem'}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value.trim() || null)}
          />
        </div>
      </div>
      <input ref={ref} type="file" accept={kind === 'image' ? 'image/*' : 'video/*'} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
