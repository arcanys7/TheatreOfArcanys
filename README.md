# AFTERHOURS (ARCANYS Theatre)
    npm install
    npm run dev
Solo viewing works with no keys. For watch parties:
1. Create a Supabase project and a LiveKit Cloud project.
2. Copy `.env.example` to `.env` and fill in the three values.
3. `supabase secrets set LIVEKIT_API_KEY=... LIVEKIT_API_SECRET=...`
4. `supabase functions deploy livekit-token`

Before a public launch, add sign-in: party codes are the only protection, and the token function trusts the caller.
## YouTube sign-in
1. In Google Cloud Console enable "YouTube Data API v3".
2. Set up the OAuth consent screen and add your own email as a test user.
3. Create an OAuth client ID (Web application) with authorised JavaScript origin `http://localhost:5173`.
4. Put it in `.env` as `VITE_GOOGLE_CLIENT_ID=...` and restart.

For the button logo, save the official icon from YouTube's brand resources as `public/assets/youtube.png`.

Model: "Theater Auditorium" by vinish.dev, CC BY 4.0.
