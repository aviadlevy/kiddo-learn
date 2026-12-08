# Kiddo Learn (kiddo-english-trainer)

English and Math for Hebrew-speaking kids: React + Vite + Tailwind; Family sync through Cloudflare Pages Functions + KV (`functions/`, `server/`), device state in localStorage.
Run `npm run dev`, `npm test`, `npm run build`.
Showing the user a prototype or a running app: start your own `vite --host --port <free port>` and give the LAN URL, so they can open it on a phone. Stay a Guest Device there: vite proxies `/api` to the real Family data on :8788.
Device-only bugs (speech voices, touch, small screens): `docs/agents/device-debugging.md`.
Changing one of Pandi's lines (text, IPA, voice file): `docs/agents/pandi-lines.md`.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five roles: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
