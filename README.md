# English Fun

An English trainer for a Hebrew-speaking child. React + Vite + Tailwind for the app, Cloudflare Pages Functions + Workers KV for Family sync (see `GLOSSARY.md` and `docs/adr/`).

## Run locally

```sh
npm install
npm run dev:api   # terminal 1: Pages Functions + local KV on :8788 (data kept in .wrangler/)
npm run dev       # terminal 2: the app on :5173; /api is forwarded to :8788
```

Without `dev:api` the app still works as a Guest Device; only creating or joining a Family fails.

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the Network address it prints. The QR codes link to that same address, so a phone camera scan joins directly.

## Check

```sh
npm test            # app tests (fake server) and API tests (handlers + in-memory KV)
npx tsc --noEmit
npm run build
```

## Layout

- `src/`: the app. `src/family/` is the Family store; the UI talks only to it.
- `functions/api/`: Pages Functions routes (`/api/family`, `/api/family/child`).
- `server/`: the sync logic those routes call: roles, codes, validation.

Deploying to Cloudflare is not set up yet.
