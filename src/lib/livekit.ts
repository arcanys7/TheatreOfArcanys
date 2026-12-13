import { Room, RoomEvent } from 'livekit-client';
import { supabase } from './supabase';
export async function joinMedia(code: string, identity: string, host: boolean, video: () => HTMLVideoElement | null) {
  const url = import.meta.env.VITE_LIVEKIT_URL;
  if (!supabase || !url) return null;
  const { data, error } = await supabase.functions.invoke('livekit-token', { body: { room: code, identity, host } });
  if (error) throw error;
  const room = new Room();
  room.on(RoomEvent.TrackSubscribed, track => { const v = video(); if (v) { track.attach(v); v.play().catch(() => { v.muted = true; void v.play(); }); } });
  await room.connect(url, data.token);
  return room;
}
