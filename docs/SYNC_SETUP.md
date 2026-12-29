# MyDesk cloud sync setup

MyDesk works fully offline without any of this. These steps turn on optional
Supabase sync so your devices share one copy of your notes, events, deals and
settings, and so Terry can read (never change) that copy. Dashboard labels
change from time to time, so the steps below describe what to look for rather
than exact button names.

## 1. Create a Supabase project

Create a new project dedicated to MyDesk in the Supabase dashboard. Note the
project URL and the publishable/anon API key from the project's API settings.
The anon key is safe to publish — row-level security protects the data. Never
publish the service-role key.

> Free-tier projects can pause after a period of inactivity. If sync stops
> working, check the dashboard and resume the project; your local data is
> unaffected either way.

## 2. Create the table

Open the SQL editor in the dashboard, paste in
`supabase/migrations/20261229120000_mydesk_stores.sql`, and run it. This
creates `public.mydesk_stores` (one JSON store per user) with row-level
security so each signed-in user can only access their own row.

## 3. Configure email sign-in

In the authentication settings:

- Make sure the Email provider is enabled (magic links are used; no password).
- Set the Site URL to `https://alasrjadeed.github.io/MyDesk/`.
- Add `https://alasrjadeed.github.io/MyDesk/` to the allowed redirect URLs.
  If you also run MyDesk locally, add your local address too (for example
  `http://localhost:3000/`).

## 4. Give the build the project URL and anon key

In the GitHub repository settings, under Actions variables, add:

- `VITE_SUPABASE_URL` — the project URL, e.g. `https://<ref>.supabase.co`
- `VITE_SUPABASE_ANON_KEY` — the publishable/anon key

The deploy workflow already passes these into the build. Push to `main` (or
re-run the workflow) so the deployed app picks them up. For local development,
put the same two variables in a `.env.local` file instead.

## 5. First sign-in (important: use the device with your real data)

On the device/browser that holds your real MyDesk data, open
**Settings → Data & Sync → Cloud sync**, enter your email, and open the
sign-in link that arrives **on that same device**. The first sync seeds the
cloud from this device.

On other devices, sign in the same way, then use **Pull from cloud** to load
the cloud copy. (A device that has never synced will not overwrite an
existing cloud copy automatically — you choose with Pull/Push.)

From then on, changes sync automatically a few seconds after you make them,
and opening MyDesk pulls newer cloud changes as long as the device has no
unsynced edits of its own. If both sides changed, nothing is overwritten:
use **Sync now** for an explanation, then Pull or Push to pick a winner.

## 6. Read-only access for Terry (optional)

This deploys a small Edge Function that returns your store to anyone
presenting a secret read key. It cannot write anything.

1. Sign in once (step 5), then find your user ID in the dashboard's
   authentication users list.
2. Invent a long random read key (a password generator's output is fine).
   This is the only credential Terry needs; share it through a secure
   channel, not in chat or email.
3. Using the Supabase CLI linked to the project, set the function secrets
   and deploy:

   ```sh
   supabase secrets set MYDESK_READ_KEY="<your long random key>"
   supabase secrets set MYDESK_OWNER_USER_ID="<your auth user id>"
   supabase functions deploy mydesk-read --no-verify-jwt
   ```

   `--no-verify-jwt` is required because the function authenticates with
   its own read key instead of a user session.
4. Terry then reads with:

   ```sh
   curl https://<ref>.supabase.co/functions/v1/mydesk-read \
     -H "x-mydesk-read-key: <your long random key>"
   ```

   which returns `{ "store": { ... }, "updated_at": "..." }`.

To revoke Terry's access, change `MYDESK_READ_KEY` or delete the function.
