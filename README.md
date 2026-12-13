<div align="center">

# ⭐ Kiddo Learn

**לומדים בכיף.** English and Math practice for Hebrew-speaking children, on the Family's phones.

[![Test](https://github.com/aviadlevy/kiddo-learn/actions/workflows/test.yml/badge.svg)](https://github.com/aviadlevy/kiddo-learn/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Docker image](https://img.shields.io/badge/ghcr.io-kiddo--learn-2496ED?logo=docker&logoColor=white)](https://github.com/aviadlevy/kiddo-learn/pkgs/container/kiddo-learn)

<img src="docs/screenshots/home.webp" width="160" alt="Home: pick English or Math"> <img src="docs/screenshots/spelling.webp" width="160" alt="Spelling game"> <img src="docs/screenshots/math.webp" width="160" alt="Math exercise with a number pad"> <img src="docs/screenshots/memory.webp" width="160" alt="Memory game"> <img src="docs/screenshots/stickers.webp" width="160" alt="Sticker album">

</div>

## What's inside

- **English:** Word Games (Vocabulary, Match, Spelling, Memory), Letter Activities (Letters, Reading), and a Mock Test before the real one at school.
- **Word Lists from a photo:** snap the teacher's worksheet; OCR reads the English–Hebrew pairs into a Word List to practise.
- **Math by Grade:** Israeli-curriculum Topics for Grades 1 and 4 (Grades 2–3 and 5–6 play the nearest set), in school-year order, with a number pad, fractions, word problems and a Clock Lesson.
- **Pandi, the Guide:** a panda who speaks Hebrew, cheers right answers and nudges after wrong ones.
- **Stickers:** practice earns Sticker Points, which fill themed Albums of 3D Sticker art.
- **Family sync:** Parents build Word Lists and follow progress on their own phones; Children play on the Family's devices, shared or their own. Joining is a QR scan, with no accounts or passwords.
- **Hebrew-first:** right-to-left UI, Hebrew speech, built for Android phones.

## Under the hood

React + Vite + Tailwind for the app, Cloudflare Pages Functions + Workers KV for Family sync (see `GLOSSARY.md` and `docs/adr/`). The same handlers also run in a small Node server, published as a Docker image for self-hosting.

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
- `functions/api/`: Pages Functions routes (`/api/family`, `/api/family/children`, ...).
- `server/`: the sync logic those routes call: roles, codes, validation. `server/node.ts` runs them outside Cloudflare, for self-hosting.

## Deploy

Cloudflare Pages builds and deploys every push to `main`, through its GitHub integration. The one-time setup is done in the Cloudflare dashboard; `scripts/deploy-wizard.sh` walks you through it step by step.

1. Create a Cloudflare account (the free plan is enough).
2. Storage & Databases → Workers KV → create a namespace, e.g. `kiddo-learn-family`.
3. Workers & Pages → Create → Pages → Connect to Git → this repo. Production branch `main`, framework preset Vite, build command `npm run build`, output directory `dist`. Save and Deploy.
4. The Pages project → Settings → Bindings → add a KV namespace binding: variable name `FAMILY_KV` (exactly), the namespace from step 2. Then retry the latest deployment, since bindings apply only to new deployments.
5. Open the `.pages.dev` address on a Parent phone, create a Family, and join from the Child's phone or tablet by scanning the Play Code's QR.

There is no `wrangler.toml` on purpose: the KV binding lives in the Pages project settings, so no account or namespace id sits in the repo. Nothing secret is needed at build time.

## Self-host with Docker

Every push to `main` also publishes `ghcr.io/aviadlevy/kiddo-learn` (`latest` and `sha-<commit>`, amd64 and arm64) through the `image` job of `.github/workflows/test.yml`, once the tests and the build pass. The image is a small Node server (`server/serve.ts`, bundled by `npm run build:server`) that serves `dist` and calls the same Pages Functions handlers, with `FAMILY_KV` kept as one file per key in `/data`.

```sh
docker run -d --name kiddo-learn --restart unless-stopped -p 8788:8788 -v kiddo-learn-data:/data ghcr.io/aviadlevy/kiddo-learn:latest
```

Or with the repo's `docker-compose.yml` (host port 8789; its `kiddo_config` volume is external so `docker compose down -v` can't delete Family data, so create it once):

```sh
docker volume create kiddo_config
docker compose up -d                          # redeploy: docker compose pull && docker compose up -d
```

Open `http://<host-LAN-IP>:8788` (`:8789` with compose) on each device. Keep the `/data` volume: it holds every Family. A bind-mounted directory must be writable by uid 1000 (`node`). Over plain http, sync works only on the same network, and features that need https (Add to Home Screen as an app) need a reverse proxy with TLS in front. The first publish creates the package as private: make it public under the repo's Packages → Package settings, or run `docker login ghcr.io` on the host. To build the image locally: `docker build -t kiddo-learn .`.

## Credits

- Sticker and emoji art: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), MIT (`src/stickers/art/LICENSE`).
- Pandi's voice: rendered with [Pocket TTS](https://huggingface.co/kyutai/pocket-tts) by Kyutai and its [Hebrew ONNX export](https://huggingface.co/thewh1teagle/pocket-tts-onnx), CC BY 4.0. See `docs/research/hebrew-tts-for-pandi.md`.
- OCR: [Tesseract.js](https://github.com/naptha/tesseract.js), Apache-2.0.

## License

[MIT](LICENSE)
