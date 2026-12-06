import { parseVideo } from '../lib/utils';
import { Modal } from './ui';

export function VideoPlayer({ url }: { url: string }) {
  const v = parseVideo(url);
  if (v.type === 'file')
    return <video src={v.src} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black" />;
  return (
    <iframe
      src={v.src}
      title="Demonstração"
      className="aspect-video w-full rounded-xl bg-black"
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowFullScreen
    />
  );
}

export function VideoModal({ url, title, onClose }: { url: string | null; title: string; onClose: () => void }) {
  return (
    <Modal open={Boolean(url)} onClose={onClose} title={title} wide>
      {url && <VideoPlayer url={url} />}
    </Modal>
  );
}
