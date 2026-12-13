import { AccessToken } from 'npm:livekit-server-sdk@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { room, identity, host } = await req.json();
  const at = new AccessToken(Deno.env.get('LIVEKIT_API_KEY'), Deno.env.get('LIVEKIT_API_SECRET'), { identity });
  at.addGrant({ roomJoin: true, room, canPublish: !!host, canSubscribe: true });
  return Response.json({ token: await at.toJwt() }, { headers: cors });
});
