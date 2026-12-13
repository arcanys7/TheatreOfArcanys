import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Auditorium from './scenes/Auditorium';
import Screen from './components/cinema/Screen';
import ControlBar from './components/ui/ControlBar';
import PartyPanel from './components/ui/PartyPanel';
import { SECTIONS } from './components/seating/seats';
import CharacterPicker from './components/ui/CharacterPicker';
import YouTubePanel from './components/ui/YouTubePanel';
import { useShortcuts } from './hooks/useShortcuts';
import { shakeLevel } from './lib/audio';
import { useParty } from './hooks/useParty';
import type { Command, PartyState, Source, View } from './types';

export default function App() {
  const [view, setView] = useState<View>('over'), [section, setSection] = useState(0), [seat, setSeat] = useState<number | null>(null);
  const [screen, setScreen] = useState<HTMLDivElement | null>(null), [src, setSrcState] = useState<Source>(null), [tube, setTube] = useState(false);
  const [char, setChar] = useState<string | null>(null), [picking, setPicking] = useState(true), [snack, setSnack] = useState<{ snack: string | null; bites: number; wave: number }>({ snack: null, bites: 0, wave: 0 });
  const [eye, setEye] = useState(true), [idle, setIdle] = useState(false), [hide, setHide] = useState(false), since = useRef(0);
  const [name, setName] = useState(() => { try { return localStorage.getItem('arcanys-name') ?? ''; } catch { return ''; } });
  const [muted, setMuted] = useState(false), [shaking, setShaking] = useState(true), volume = useRef(100);
  useEffect(() => { try { localStorage.setItem('arcanys-name', name); } catch { /* private mode */ } }, [name]);
  const [hover, setHover] = useState(''), [now, setNow] = useState({ time: 0, dur: 0, playing: false });
  const video = useRef<HTMLVideoElement>(null), yt = useRef<YT.Player | null>(null), source = useRef<Source>(null), remote = useRef<PartyState | null>(null);

  const setSrc = (s: Source) => {
    source.current = s; setSrcState(s);
    if (s?.kind === 'yt') { video.current?.pause(); yt.current?.loadVideoById(s.id); } else yt.current?.stopVideo();
  };
  const snapshot = (): PartyState => {
    const s = source.current, p = yt.current, v = video.current;
    if (s?.kind === 'yt' && p) return { src: s, time: p.getCurrentTime() || 0, dur: p.getDuration() || 0, playing: p.getPlayerState() === 1 };
    if (s?.kind === 'file' && remote.current) return remote.current;
    return { src: s, time: v?.currentTime || 0, dur: v?.duration || 0, playing: !!s && !!v && !v.paused };
  };
  const apply = (c: Command) => {
    const s = snapshot();
    if (c.a === 'yt') return setSrc({ kind: 'yt', id: c.v });
    if (source.current?.kind === 'yt') { if (c.a === 'seek') yt.current?.seekTo(c.v, true); else s.playing ? yt.current?.pauseVideo() : yt.current?.playVideo(); }
    else if (video.current && source.current) { if (c.a === 'seek') video.current.currentTime = c.v; else s.playing ? video.current.pause() : void video.current.play(); }
  };
  const follow = (m: PartyState, lag: number) => {
    remote.current = m;
    const cur = source.current;
    if (m.src?.kind !== cur?.kind || (m.src?.kind === 'yt' && cur?.kind === 'yt' && m.src.id !== cur.id)) setSrc(m.src);
    const p = yt.current;
    if (m.src?.kind !== 'yt' || !p) return;
    const t = m.time + (m.playing ? lag : 0), state = p.getPlayerState();
    if (Math.abs(p.getCurrentTime() - t) > .4) p.seekTo(t, true);
    if (m.playing && state !== 1 && state !== 3) { p.mute(); p.playVideo(); }
    if (!m.playing && state === 1) p.pauseVideo();
  };
  const party = useParty({ video: () => video.current, snapshot, command: apply, follow }, char ? { id: 'me', name, char, seat, since: since.current, ...snack } : null);
  const me = char ? { id: 'me', name, char, seat, since: since.current, ...snack } : null;
  // two people picked the same chair: whoever was first keeps it
  useEffect(() => { if (seat !== null && party.friends.some(f => f.seat === seat && f.since < since.current)) { setSeat(null); setView('sec'); setHover('A friend got that chair first.'); } }, [party.friends, seat]);
  useEffect(() => {
    let t = 0; const wake = () => { setIdle(false); clearTimeout(t); t = window.setTimeout(() => setIdle(true), 10000); };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel']; events.forEach(e => addEventListener(e, wake)); wake();
    return () => { clearTimeout(t); events.forEach(e => removeEventListener(e, wake)); };
  }, []);
  const command = (c: Command) => (party.guest() ? party.send('cmd', c) : apply(c));

  useEffect(() => { const id = setInterval(() => setNow(snapshot()), 300); return () => clearInterval(id); }, []);
  const back = useCallback(() => setView(v => (v === 'big' && seat !== null ? 'seat' : v === 'seat' ? 'sec' : 'over')), [seat]);
  const mute = (m: boolean) => { setMuted(m); m ? yt.current?.mute() : yt.current?.unMute(); if (video.current) video.current.muted = m; };
  useShortcuts({
    toggle: () => command({ a: 'toggle' }),
    seek: by => { const s = snapshot(); if (s.src) command({ a: 'seek', v: Math.min(s.dur || 0, Math.max(0, s.time + by)) }); },
    volume: by => {
      const v = (volume.current = Math.min(100, Math.max(0, volume.current + by)));
      yt.current?.setVolume(v); if (video.current) video.current.volume = v / 100;
      mute(v === 0); setHover(`Volume ${v}%`);
    },
    mute: () => mute(!muted), big: () => (view === 'big' ? back() : setView('big')), ui: () => setHide(h => !h),
    back: () => (tube ? setTube(false) : picking ? setPicking(false) : back()),
  });

  const sec = SECTIONS[section];
  return (<>
    <Auditorium state={{ view, section, seat, me, friends: party.friends, playing: now.playing, eye }} shake={() => (shaking && now.playing ? shakeLevel(video.current, source.current?.kind === 'file') : 0)} onArrive={() => { setHover(''); setEye(true); setView('seat'); }} onScreen={setScreen} onHover={setHover}
      onSection={i => { setSection(i); setView('sec'); }}
      onSeat={i => { if (party.friends.some(f => f.seat === i)) return setHover('A friend is in that chair.'); if (!char) return setPicking(true); if (i === seat) return setView('seat'); since.current = Date.now(); setSeat(i); setHover('Walking to your chair…'); }} />
    {screen && createPortal(<Screen src={src} video={video} onPlayer={p => { yt.current = p; if (source.current?.kind === 'yt') p.loadVideoById(source.current.id); }}
      onFileStart={() => { if (!party.guest()) party.share(video.current!); }} />, screen)}
    {view === 'big' && <style>{'.stage canvas{pointer-events:none}'}</style>}
    {picking && <CharacterPicker current={char} name={name} onName={setName} onClose={() => setPicking(false)} onPick={n => { setChar(n); setPicking(false); }} />}
    {tube && <YouTubePanel onName={n => setName(old => old || n)} onClose={() => setTube(false)} onPick={v => { setTube(false); command({ a: 'yt', v }); }} />}
    <PartyPanel code={party.code} status={party.status} onJoin={party.join} />
    <div className={`hud ${hide || (idle && !picking && !tube) ? 'off' : ''}`}>
    <h1>ARCANYS Theatre</h1>
    <div className="info">
      <b>{view === 'over' ? 'Choose a section' : view === 'sec' ? `${sec.id} ${sec.name}` : view === 'big' ? 'Big screen' : `Seat ${seat !== null ? `${'ABCDEFGHIJKL'[Math.floor(seat / 28)]}${(seat % 28) + 1}` : ''}`}</b>
      <span>{hover || (view === 'sec' ? 'Choose your chair. The curtain opens once you sit.' : view === 'seat' ? (src ? 'Drag to look around.' : 'Paste a link or open YouTube to start.') : '')}</span>
      {view !== 'over' && <button onClick={back}>←</button>}
    </div>
    <ControlBar time={now.time} dur={now.dur} playing={now.playing} seated={view === 'seat'} big={view === 'big'} eye={eye}
      onSeek={f => command({ a: 'seek', v: f * now.dur })} onToggle={() => command({ a: 'toggle' })} onLink={v => command({ a: 'yt', v })} onYouTube={() => setTube(true)}
      onFile={f => { if (party.guest()) return setHover('Only the host can play a movie file.'); remote.current = null; setSrc({ kind: 'file' }); const v = video.current!; v.srcObject = null; v.src = URL.createObjectURL(f); void v.play(); }}
      muted={muted} onSound={mute} shaking={shaking} onShake={() => setShaking(!shaking)} name={name} onName={setName}
      onBig={() => (view === 'big' ? back() : setView('big'))} onEye={setEye} onHide={() => setHide(true)} onCharacter={() => setPicking(true)}
      onSnack={name => setSnack(s => ({ ...s, snack: name, bites: s.bites + 1 }))} onWave={() => setSnack(s => ({ ...s, wave: s.wave + 1 }))} />
    </div>
    {hide && <button className="ib show" title="Show controls" aria-label="Show controls" onClick={() => setHide(false)}>👁</button>}
    <small className="credit">“Theater Auditorium” by vinish.dev, CC BY 4.0 · Characters and snacks: vinish.dev</small>
  </>);
}
