# /// script
# requires-python = ">=3.13"
# dependencies = [
#   "pocket-tts-onnx @ git+https://github.com/thewh1teagle/pocket-tts-onnx@9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5",
#   "soundfile",
# ]
#
# [tool.uv.sources]
# conikud-onnx = { git = "https://github.com/conikud/conikud-onnx", rev = "ea3e785ee2bf82fa7a99c1d3109a8a47974089e5" }
# ///
"""Render Pandi's fixed lines (src/guide/lines.ts) to src/guide/voice/<lineId>.m4a in his voice.

Pocket TTS with the Hebrew adapter, voice `michael`, from each line's hand-checked `ipa`; then 0.9x speed with
the pitch kept, -16 LUFS, AAC mono 24 kHz 64 kbps. `voice/manifest.json` records the text, IPA and seed behind
each file, and `npm test` fails when a line's `text` or `ipa` differs from it or a line has no file.

    uv run scripts/render-pandi-voice.py                        # render only the lines that changed or have no file
    uv run scripts/render-pandi-voice.py --line wrong --seed 7  # re-take one line with another seed

How to change a line: edit its `text` and `ipa` in lines.ts, keeping the entry on one line (check the IPA by
hand: diacritizers misread the plural commands). Run this script, listen to the new file on a phone, and commit
it with the manifest in the same PR. A bad take: run it again with `--line <id> --seed <another seed>`.
Removing a line: the script deletes its file and manifest entry.

Mac only: with the same seed, the Mac and Linux render different audio, so CI and Docker never render.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINES_TS = ROOT / "src/guide/lines.ts"
VOICE_DIR = ROOT / "src/guide/voice"
MANIFEST = VOICE_DIR / "manifest.json"
DEFAULT_SEED = 1

_STRING = r'"((?:[^"\\]|\\.)*)"'  # a TS double-quoted string, escaped quotes included
_ENTRY = re.compile(r'^\s+"?([\w-]+)"?: \{ text: ' + _STRING + ", ipa: " + _STRING + r" \},?$", re.M)
_ANY_ENTRY = re.compile(r'^\s+"?[\w-]+"?: \{', re.M)


def parse_lines(source: str) -> dict[str, dict[str, str]]:
    """Each line's id, text and IPA, from lines.ts entries written on one line."""
    entries = _ENTRY.findall(source)
    if not entries or len(entries) != len(_ANY_ENTRY.findall(source)):
        raise ValueError(f'Write each line in {LINES_TS.name} on one line, as `id: {{ text: "...", ipa: "..." }}`.')
    return {line_id: {"text": json.loads(f'"{text}"'), "ipa": json.loads(f'"{ipa}"')} for line_id, text, ipa in entries}


def stale_lines(lines: dict[str, dict[str, str]], manifest: dict, files: set[str]) -> dict[str, int]:
    """The lines to render, with their seeds: those whose text or IPA changed, or that have no file."""
    return {
        line_id: manifest.get(line_id, {}).get("seed", DEFAULT_SEED)
        for line_id, line in lines.items()
        if f"{line_id}.m4a" not in files
        or {k: manifest.get(line_id, {}).get(k) for k in ("text", "ipa")} != line
    }


def gone_files(lines: dict, files: set[str]) -> list[str]:
    """The voice files of lines that are gone."""
    return sorted(name for name in files if name.removesuffix(".m4a") not in lines)


def _self_check() -> None:
    src = '  a: { text: "x \\"y\\"", ipa: "ʔa" },\n  "b-c": { text: "t", ipa: "b" },\n'
    lines = parse_lines(src)
    assert lines == {"a": {"text": 'x "y"', "ipa": "ʔa"}, "b-c": {"text": "t", "ipa": "b"}}, lines
    try:
        parse_lines(src + '  d: { text: "t",\n    ipa: "d" },\n')
        raise AssertionError("a wrapped entry must fail")
    except ValueError:
        pass
    manifest = {"a": {"text": 'x "y"', "ipa": "ʔa", "seed": 3}, "b-c": {"text": "old", "ipa": "b", "seed": 1}}
    assert stale_lines(lines, manifest, {"a.m4a", "b-c.m4a"}) == {"b-c": 1}  # text changed
    assert stale_lines(lines, manifest, {"b-c.m4a"}) == {"a": 3, "b-c": 1}  # file missing keeps its seed
    assert stale_lines(lines, {}, set()) == {"a": DEFAULT_SEED, "b-c": DEFAULT_SEED}
    assert gone_files(lines, {"a.m4a", "zz.m4a"}) == ["zz.m4a"]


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


def write_manifest(lines: dict, manifest: dict) -> None:
    ordered = {line_id: manifest[line_id] for line_id in lines if line_id in manifest}
    MANIFEST.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n")


def main() -> None:
    _self_check()
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--line", help="re-take this one line (with --seed)")
    parser.add_argument("--seed", type=int, help="another seed for --line")
    args = parser.parse_args()
    if sys.platform != "darwin":
        sys.exit("Render on the Mac only: other platforms render different audio from the same seed.")
    if (args.seed is None) != (args.line is None):
        sys.exit("--line and --seed go together: a re-take needs another seed.")
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is missing: brew install ffmpeg")
    try:
        lines = parse_lines(LINES_TS.read_text())
    except ValueError as e:
        sys.exit(str(e))
    if args.line is not None and args.line not in lines:
        sys.exit(f"Unknown line {args.line!r}; lines are: {', '.join(lines)}")

    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    manifest = {k: v for k, v in manifest.items() if k in lines}
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    files = {f.name for f in VOICE_DIR.glob("*.m4a")}
    for name in gone_files(lines, files):
        (VOICE_DIR / name).unlink()
        print(f"deleted {name}: no such line")
    write_manifest(lines, manifest)

    seeds_to_render = {args.line: args.seed} if args.line is not None else stale_lines(lines, manifest, files)
    if not seeds_to_render:
        print("Every line is up to date.")
        return

    from pocket_tts_onnx import PocketTTS

    tts = PocketTTS.from_pretrained("english-ipa")
    for line_id, seed in seeds_to_render.items():
        render(tts, lines[line_id]["ipa"], seed, VOICE_DIR / f"{line_id}.m4a")
        manifest[line_id] = {**lines[line_id], "seed": seed}
        write_manifest(lines, manifest)  # after each file, so a failure later leaves the manifest true to the files
        print(f"rendered {line_id} (seed {seed})")


if __name__ == "__main__":
    main()
