import { Play } from 'lucide-react';
import { videoStill } from '@/src/lib/gallery-media';

/** Still picture with a play sign. The video itself (often 10 MB+) loads only after a click opens it. */
export default function VideoStill({ src, title, className }: { src: string; title: string; className: string }) {
  const still = videoStill(src, 'c_limit,w_480');
  return (
    <>
      {still ? (
        <img src={still} alt={`${title} (video)`} loading="lazy" referrerPolicy="no-referrer" className={className} />
      ) : (
        <video src={`${src}#t=1`} title={title} muted playsInline preload="metadata" className={className} />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-machine-orange shadow-lg"
      >
        <Play className="ml-0.5 h-6 w-6 fill-current" />
      </span>
    </>
  );
}
