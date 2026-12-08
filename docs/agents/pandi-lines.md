# Changing one of Pandi's lines

Pandi's fixed lines live in `src/guide/lines.ts` as `{ text, ipa }`, and each one has a voice file in `src/guide/voice/` that the parent approved by ear.

1. Edit the line's `text` and `ipa` together, keeping the entry on one line. Check the IPA by hand: automatic diacritizers misread the plural commands. Copy the style of the other lines (`ʔ`, `ʁ`, `χ`, and `ˈ` before the stressed vowel), and use colloquial stress.
2. On the Mac, run `uv run scripts/render-pandi-voice.py`. It renders only the lines whose text or IPA changed. To re-take a bad take, run `--line <id> --seed <another seed>`.
3. Serve the new file on a LAN page, and have the parent approve it on a phone.
4. Commit the file and `manifest.json` in the same PR. `npm test` fails while a line's text or IPA doesn't match the manifest, or while a line has no file.

Never render in CI or Docker. With the same seed, Linux renders different audio than the Mac.
