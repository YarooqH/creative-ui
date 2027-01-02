# Lantern Wishes API

A small Cloudflare Worker on a D1 (SQLite) database that stores the shared
wishes. The page works without it (wishes stay in your own browser); set the
API address in `day-59/index.html` to make the river shared:

```html
<meta name="wish-api" content="https://lantern-wishes.<your-subdomain>.workers.dev">
```

## Deploy (free tier)

```sh
cd day-59/server
npx wrangler login
npx wrangler d1 create lantern-wishes        # paste the database_id into wrangler.toml
npx wrangler d1 execute lantern-wishes --remote --file schema.sql
npx wrangler secret put SALT                 # any long random string
npx wrangler secret put ADMIN_TOKEN          # another one, for moderation
npx wrangler deploy
```

## What keeps it civil

- **Filter** (`filter.js`): 2 to 60 characters, no links, handles, emails or
  phone numbers, a folded word list (catches `sh1t`, `f u c k`, stretched
  letters) with an allow list for innocent words like *cocktail*.
- **Rate limits**: one wish per 20 seconds and 12 per day per visitor, no
  repeats of the same wish within a day, 30 reports per visitor per day.
- **Reports**: every lantern has a Report button. A wish is hidden for everyone
  after 3 reports from different visitors (`HIDE_AFTER_REPORTS`).
- **Privacy**: IP addresses are never stored, only a salted hash used for the
  limits.
- **Origins**: only the Pages site (and localhost) may post
  (`ALLOWED_ORIGINS`).

## Moderation

```sh
API=https://lantern-wishes.<your-subdomain>.workers.dev
curl -H "authorization: Bearer $ADMIN_TOKEN" $API/admin/reported
curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" $API/admin/wishes/42/hide
curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" $API/admin/wishes/42/show
```
