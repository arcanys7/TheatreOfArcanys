import { useEffect, useState } from 'react';
import { SNACKS } from '../seating/people';

interface Props { time: number; dur: number; playing: boolean; seated: boolean; big: boolean; eye: boolean; onSeek(f: number): void; onToggle(): void; onLink(id: string): void; onYouTube(): void; onFile(f: File): void; onSound(muted: boolean): void; onBig(): void; onEye(v: boolean): void; onHide(): void; onCharacter(): void; onSnack(name: string): void; onWave(): void; muted: boolean; shaking: boolean; onShake(): void; name: string; onName(n: string): void }
const Icon = ({ n }: { n: string }) => <img src={`/assets/icons/${n}.png`} alt="" />;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const B = ({ title, on, cls = '', onClick, children }: { title: string; on?: boolean; cls?: string; onClick(): void; children: React.ReactNode }) =>
  <button className={`ib ${cls} ${on ? 'on' : ''}`} title={title} aria-label={title} onClick={onClick}>{children}</button>;

export default function ControlBar(p: Props) {
  const [pop, setPop] = useState<'link' | 'snack' | 'settings' | null>(null), [url, setUrl] = useState('');
  const load = () => { const id = url.match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/)?.[1]; if (id) { p.onLink(id); setPop(null); setUrl(''); } };
  // Esc closes an open menu before it does anything else
  useEffect(() => {
    if (!pop) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setPop(null); } };
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true);
  }, [pop]);
  return (<div className="bar">
    {pop === 'settings' && <div className="pop menu" role="dialog" aria-label="Settings">
      <label>Username<input value={p.name} maxLength={18} placeholder="Your name" onChange={e => p.onName(e.target.value)} /></label>
      <div>View<button onClick={() => p.onEye(!p.eye)}>{p.eye ? 'FPP' : 'TPP'}</button></div>
      <div><span>Seat shake<small>Movie files only</small></span><button aria-pressed={p.shaking} onClick={p.onShake}>{p.shaking ? 'On' : 'Off'}</button></div>
      <div>Character<button onClick={() => { setPop(null); p.onCharacter(); }}>Change</button></div>
    </div>}
    {pop === 'link' && <div className="pop"><input autoFocus value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Paste a YouTube link, press Enter" aria-label="YouTube link" /></div>}
    {pop === 'snack' && <div className="pop">{Object.entries(SNACKS).map(([name, [emoji]]) => <B key={name} title={name} onClick={() => { p.onSnack(name); setPop(null); }}>{emoji}</B>)}</div>}
    <B title={p.playing ? 'Pause' : 'Play'} onClick={p.onToggle}><Icon n={p.playing ? 'pause' : 'play'} /></B>
    <input type="range" min={0} max={1000} value={p.dur ? (p.time / p.dur) * 1000 : 0} onChange={e => p.onSeek(+e.target.value / 1000)} aria-label="Seek" />
    <span className="time">{clock(p.time)} / {clock(p.dur)}</span>
    <B title={p.muted ? 'Unmute (M)' : 'Mute (M)'} onClick={() => p.onSound(!p.muted)}><Icon n={p.muted ? 'mute' : 'sound'} /></B>
    <i className="sep" />
    <B title="YouTube" cls="yt" onClick={p.onYouTube}><img src="/assets/youtube.png" alt="" /></B>
    <B title="Paste a link" on={pop === 'link'} onClick={() => setPop(pop === 'link' ? null : 'link')}><Icon n="link" /></B>
    <label className="ib" title="Play a movie file"><Icon n="folder" /><input type="file" accept="video/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) p.onFile(f); }} /></label>
    <i className="sep" />
    {p.seated && <><B title="Snacks" on={pop === 'snack'} onClick={() => setPop(pop === 'snack' ? null : 'snack')}>🍿</B>
      <B title="Wave" onClick={p.onWave}>👋</B>
    </>}
    <B title="Settings" on={pop === 'settings'} onClick={() => setPop(pop === 'settings' ? null : 'settings')}>⚙️</B>
    <B title={p.big ? 'Back to the room' : 'Big screen'} onClick={p.onBig}><Icon n={p.big ? 'exit' : 'full'} /></B>
    <B title="Hide controls (U)" onClick={p.onHide}>✕</B>
  </div>);
}
