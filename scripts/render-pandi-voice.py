# /// script
# requires-python = ">=3.13"
# dependencies = [
#   "pocket-tts-onnx @ git+https://github.com/thewh1teagle/pocket-tts-onnx@9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5",
#   "soundfile",
# ]
#
# [tool.uv.sources]
# conikud-onnx = { git = "https://github.com/conikud/conikud-onnx" }
# ///
"""Render Pandi's fixed lines (src/guide/lines.ts) to src/guide/voice/<lineId>.m4a in his voice.

Pocket TTS with the Hebrew adapter, voice `michael`, from each line's hand-checked `ipa`; then 0.9x speed with
the pitch kept, -16 LUFS, AAC mono 24 kHz 64 kbps. `voice/manifest.json` records the IPA and seed behind each
file, and `npm test` fails when a line's `ipa` differs from it or a line has no file.

    uv run scripts/render-pandi-voice.py                        # render only the lines whose IPA changed or that have no file
    uv run scripts/render-pandi-voice.py --line wrong --seed 7  # re-take one line with another seed

How to change a line: edit its `text` and `ipa` in lines.ts (check the IPA by hand: diacritizers misread the
plural commands), run this script (it also deletes the file of a line that's gone), listen to the new file on a phone, and commit it with the manifest in the
same PR. A bad take: run it again with `--line <id> --seed <another seed>`.

Mac only: with the same seed, the Mac and Linux render different audio, so CI and Docker never render.
"""

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINES_TS = ROOT / "src/guide/lines.ts"
VOICE_DIR = ROOT / "src/guide/voice"
MANIFEST = VOICE_DIR / "manifest.json"
DEFAULT_SEED = 1


def read_lines() -> dict[str, str]:
    """Each line's id and IPA, from the `id: { text: "...", ipa: "..." }` entries of lines.ts."""
    source = LINES_TS.read_text()
    entries = re.findall(r'^\s+"?([\w-]+)"?: \{ text: "[^"]*", ipa: "([^"]+)" \}', source, re.M)
    if not entries or len(entries) != source.count('ipa: "'):
        sys.exit(f"Write each line in {LINES_TS} on one line, as `id: {{ text: \"...\", ipa: \"...\" }}`.")
    return dict(entries)


def render(tts, ipa: str, seed: int, out: Path) -> None:
    import soundfile as sf

    samples, sample_rate = tts.create(
        ipa, voice="michael", phonemes=True, temperature=0.3, decode_steps=2, seed=seed
    )
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, samples, sample_rate)
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", wav.name,
             "-af", "atempo=0.9,loudnorm=I=-16:TP=-1.5",
             "-ac", "1", "-ar", "24000", "-c:a", "aac", "-b:a", "64k", "-map_metadata", "-1", str(out)],
            check=True,
        )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--line", help="re-take this one line (with --seed)")
    parser.add_argument("--seed", type=int, help="another seed for --line")
    args = parser.parse_args()
    if sys.platform != "darwin":
        sys.exit("Render on the Mac only: other platforms render different audio from the same seed.")
    if (args.seed is None) != (args.line is None):
        sys.exit("--line and --seed go together: a re-take needs another seed.")

    lines = read_lines()
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    manifest = {k: v for k, v in manifest.items() if k in lines}
    for gone in VOICE_DIR.glob("*.m4a"):
        if gone.stem not in lines:
            gone.unlink()
            print(f"deleted {gone.name}: no such line")

    if args.line:
        if args.line not in lines:
            sys.exit(f"Unknown line {args.line!r}; lines are: {', '.join(lines)}")
        seeds_to_render = {args.line: args.seed}
    else:
        seeds_to_render = {
            line_id: manifest.get(line_id, {}).get("seed", DEFAULT_SEED)
            for line_id, ipa in lines.items()
            if manifest.get(line_id, {}).get("ipa") != ipa or not (VOICE_DIR / f"{line_id}.m4a").exists()
        }

    if seeds_to_render:
        from pocket_tts_onnx import PocketTTS

        tts = PocketTTS.from_pretrained("english-ipa")
        VOICE_DIR.mkdir(parents=True, exist_ok=True)
        for line_id, seed in seeds_to_render.items():
            render(tts, lines[line_id], seed, VOICE_DIR / f"{line_id}.m4a")
            manifest[line_id] = {"ipa": lines[line_id], "seed": seed}
            print(f"rendered {line_id} (seed {seed})")
    else:
        print("Every line is up to date.")

    ordered = {line_id: manifest[line_id] for line_id in lines if line_id in manifest}
    MANIFEST.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
