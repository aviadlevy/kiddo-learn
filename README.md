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

## Deploy

Cloudflare Pages builds and deploys every push to `main`, through its GitHub integration. The one-time setup is done in the Cloudflare dashboard; `scripts/deploy-wizard.sh` walks you through it step by step.

1. Create a Cloudflare account (the free plan is enough).
2. Storage & Databases → Workers KV → create a namespace, e.g. `english-fun-family`.
3. Workers & Pages → Create → Pages → Connect to Git → this repo. Production branch `main`, framework preset Vite, build command `npm run build`, output directory `dist`. Save and Deploy.
4. The Pages project → Settings → Bindings → add a KV namespace binding: variable name `FAMILY_KV` (exactly), the namespace from step 2. Then retry the latest deployment, since bindings apply only to new deployments.
5. Open the `.pages.dev` address on a Parent phone, create a Family, and join from the Child phone by scanning the Child Code's QR.

There is no `wrangler.toml` on purpose: the KV binding lives in the Pages project settings, so no account or namespace id sits in the repo. Nothing secret is needed at build time.
