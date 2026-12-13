import { useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { RoomEvent, type Room } from 'livekit-client';
import { supabase } from '../lib/supabase';
import { joinMedia } from '../lib/livekit';
import type { Command, Member, PartyState } from '../types';

interface Handlers { video(): HTMLVideoElement | null; snapshot(): PartyState; command(c: Command): void; follow(s: PartyState, lag: number): void }
export function useParty(h: Handlers, mine: Member | null) {
    const me = useRef(crypto.randomUUID()).current, handlers = useRef(h), channel = useRef<RealtimeChannel | null>(null), media = useRef<Room | null>(null), stream = useRef<MediaStream | null>(null), myself = useRef(mine), isHost = useRef(false);
  handlers.current = h; myself.current = mine;
  const [code, setCode] = useState(''), [status, setStatus] = useState(''), [friends, setFriends] = useState<Member[]>([]);

  const send = (event: string, payload: object) => void channel.current?.send({ type: 'broadcast', event, payload });
  const publish = async () => {
    const room = media.current; if (!room || !stream.current) return;
    for (const p of room.localParticipant.trackPublications.values()) if (p.track) await room.localParticipant.unpublishTrack(p.track);
    for (const t of stream.current.getTracks()) await room.localParticipant.publishTrack(t);
  };
  /** Host only: stream the movie file that just started. */
  const share = (v: HTMLVideoElement & { captureStream?(): MediaStream }) => {
    if (!v.captureStream) return setStatus('Use Chrome or Edge to stream a movie file.');
    stream.current = v.captureStream(); void publish();
  };

  function join(room: string, host: boolean) {
    if (!supabase) return setStatus('Add your Supabase keys to .env to use watch parties.');
    if (channel.current || room.length !== 6) return;
    isHost.current = host; setCode(room); setStatus('Connecting…');
    const ch = supabase.channel(`party:${room}`, { config: { presence: { key: me } } });
    channel.current = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const all = Object.entries(ch.presenceState<Member & { host: boolean }>());
      setFriends(all.filter(([id]) => id !== me).map(([id, v]) => { const m = v[v.length - 1]; return { ...m, id, char: m.char ?? 'kid' }; }).filter(m => m.seat != null));
      setStatus(!host && !all.some(([, v]) => v[0].host) ? 'Waiting for the host.' : `Party ${room} · ${all.length} here`);
    })
      .on('broadcast', { event: 'state' }, ({ payload }) => { if (!host) handlers.current.follow(payload as PartyState, lag); })
      .on('broadcast', { event: 'cmd' }, ({ payload }) => { if (host) handlers.current.command(payload as Command); })
      .on('broadcast', { event: 'ping' }, ({ payload }) => { if (host) send('pong', payload); })
      .on('broadcast', { event: 'pong' }, ({ payload }) => { if (payload.from === me) lag = (performance.now() - payload.at) / 2000; })
      .subscribe(async s => {
        if (s !== 'SUBSCRIBED') return;
        await ch.track({ ...myself.current, host });
        try {
          media.current = await joinMedia(room, me, host, handlers.current.video);
          media.current?.on(RoomEvent.Disconnected, () => setStatus('Movie stream disconnected. Reload to rejoin.'));
          await publish();
        } catch { setStatus('Party joined, but movie streaming failed. Check your LiveKit setup.'); }
      });
    let lag = 0;
  }
  useEffect(() => { void channel.current?.track({ ...myself.current, host: isHost.current }); }, [JSON.stringify(mine)]);
  useEffect(() => {
    const id = setInterval(() => { if (!channel.current) return; if (isHost.current) send('state', handlers.current.snapshot()); else send('ping', { from: me, at: performance.now() }); }, 1000);
    return () => clearInterval(id);
  }, []);
  return { code, status, friends, join, share, send, guest: () => !!channel.current && !isHost.current };
}
