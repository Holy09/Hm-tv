# H.M TV

Live TV from Uganda and around the world, plus Ugandan and VJ-translated movies.

Next.js on Vercel · Supabase (accounts, favourites, admin data, poster images) · Cloudflare Stream (movie video).

## Setup

1. **Supabase**: create a project, open SQL Editor, paste `supabase/schema.sql` and run it.
   Under Authentication → URL Configuration, set Site URL to your Vercel address and add `https://<your-domain>/**` to Redirect URLs.
2. **Vercel**: import this repo and add these Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API)
   - `CLOUDFLARE_ACCOUNT_ID` (Cloudflare dashboard, right sidebar)
   - `CLOUDFLARE_STREAM_TOKEN` (Cloudflare → My Profile → API Tokens → Create Token → permission *Account · Stream · Edit*)
3. Open the site, create your account, then run `supabase/make-me-admin.sql` in Supabase with your email in place of the example.
4. Go to Account → Manage movies and channels.

Never commit keys. They live only in Vercel's Environment Variables (and `.env.local` for local dev).

## Local dev

```
cp .env.example .env.local   # fill in values
npm install
npm run dev
```
