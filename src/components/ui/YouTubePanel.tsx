import { useEffect, useState } from 'react';
import * as yt from '../../lib/youtube';

export default function YouTubePanel({ onPick, onClose, onName }: { onPick(id: string): void; onClose(): void; onName(n: string): void }) {
  const [signed, setSigned] = useState(false), [list, setList] = useState<yt.Video[]>([]), [note, setNote] = useState(''), [q, setQ] = useState('');
  useEffect(() => { if (yt.CLIENT_ID) yt.preloadSignIn(); }, []);
  const load = async (job: () => Promise<yt.Video[]>) => {
    setNote('Loading…'); setList([]);
    try { const l = await job(); setList(l); setNote(l.length ? '' : 'Nothing here yet.'); } catch (e) { setNote((e as Error).message); }
  };
  const login = async () => { try { await yt.signIn(); setSigned(true); void yt.myName().then(onName).catch(() => {}); await load(yt.subscriptions); } catch (e) { setNote((e as Error).message); } };
  return (<div className="sheet" role="dialog" aria-label="YouTube">
    <div className="row"><h2>YouTube</h2>
      {signed && <><button onClick={() => load(yt.subscriptions)}>Subscriptions</button><button onClick={() => load(yt.liked)}>Liked</button>
        <input value={q} placeholder="Search" aria-label="Search YouTube" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && q && load(() => yt.search(q))} /></>}
      <button onClick={onClose}>Close</button></div>
    {!signed && (yt.CLIENT_ID ? <button onClick={login}>Sign in with Google</button> : <p>Add VITE_GOOGLE_CLIENT_ID to your .env file, then restart. The steps are in README.md.</p>)}
    <p aria-live="polite">{note}</p>
    <div className="cards wide">{list.map(v => <button key={v.id} onClick={() => onPick(v.id)}><img src={v.thumb} alt="" />{v.title}<small>{v.channel}</small></button>)}</div>
  </div>);
}
