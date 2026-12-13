export interface Video { id: string; title: string; channel: string; thumb: string; at: string }
export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
let token = '';
declare global { interface Window { google?: any } }

export function preloadSignIn() {
  if (document.getElementById('gsi')) return;
  const s = document.createElement('script'); s.id = 'gsi'; s.src = 'https://accounts.google.com/gsi/client'; document.head.append(s);
}
export const signIn = () => new Promise<void>((ok, fail) => {
  if (!window.google) return fail(new Error('Google sign-in is still loading. Try again.'));
  window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID, scope: 'https://www.googleapis.com/auth/youtube.readonly',
    callback: (r: { access_token?: string }) => { if (r.access_token) { token = r.access_token; ok(); } else fail(new Error('Sign-in was not completed.')); },
    error_callback: () => fail(new Error('Sign-in window was closed.')),
  }).requestAccessToken();
});
async function api(path: string) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, { headers: { Authorization: `Bearer ${token}` } }), j = await r.json();
  if (!r.ok) throw new Error(j.error?.message ?? 'YouTube refused the request.');
  return j.items as any[];
}
const text = (s: string) => new DOMParser().parseFromString(s, 'text/html').body.textContent ?? '';
const toVideo = (v: any): Video => ({ id: v.snippet.resourceId?.videoId ?? v.id.videoId ?? v.id, title: text(v.snippet.title), channel: text(v.snippet.videoOwnerChannelTitle ?? v.snippet.channelTitle), thumb: v.snippet.thumbnails?.medium?.url ?? '', at: v.snippet.publishedAt });
export const search = async (q: string) => (await api(`search?part=snippet&type=video&videoEmbeddable=true&maxResults=24&q=${encodeURIComponent(q)}`)).map(toVideo);
export const myName = async () => String((await api('channels?part=snippet&mine=true'))[0]?.snippet.title ?? '').slice(0, 18);
export const liked = async () => (await api('videos?part=snippet&myRating=like&maxResults=24')).map(toVideo);
/** Newest uploads from the channels you subscribe to. */
export async function subscriptions() {
  const subs = await api('subscriptions?part=snippet&mine=true&order=relevance&maxResults=15');
  const lists = await Promise.all(subs.map(s => api(`playlistItems?part=snippet&maxResults=3&playlistId=UU${s.snippet.resourceId.channelId.slice(2)}`).catch(() => [])));
  return lists.flat().map(toVideo).sort((a, b) => b.at.localeCompare(a.at));
}
