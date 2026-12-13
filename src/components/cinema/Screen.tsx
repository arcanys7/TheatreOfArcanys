import { useEffect, useRef } from 'react';
import type { Source } from '../../types';
interface Props { src: Source; video: React.RefObject<HTMLVideoElement>; onPlayer(p: YT.Player): void; onFileStart(): void }
declare global { interface Window { onYouTubeIframeAPIReady?: () => void } }

export default function Screen({ src, video, onPlayer, onFileStart }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const make = () => {
      const node = document.createElement('div'); box.current!.append(node);
      const p: YT.Player = new YT.Player(node, { width: 1280, height: 720, playerVars: { playsinline: 1, rel: 0 }, events: { onReady: () => onPlayer(p) } });
    };
    window.onYouTubeIframeAPIReady = make;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  }, []);
  return (<>
    <div ref={box} hidden={src?.kind !== 'yt'} />
    <video ref={video} playsInline hidden={src?.kind !== 'file'} onPlaying={onFileStart} />
    {!src && <div className="poster">ARCANYS<small>Paste a link or choose a movie to begin</small></div>}
  </>);
}
