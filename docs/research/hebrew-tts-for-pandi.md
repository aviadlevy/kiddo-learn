# Hebrew TTS for Pandi: which open model can voice his fixed lines

Research for issue #111 (parent #103). Written 2026-12.

## Question

Which free, open-source Hebrew text-to-speech model can give Pandi (a male panda) his own voice for about 15 fixed Hebrew lines? The lines are rendered once on a Mac (Apple silicon, 8 GB RAM) into audio files that ship with the app. No model runs on the phone. For each candidate:

1. Licence of the weights and of the voice or dataset behind them: may we ship the audio in a free, openly published family app?
2. Is there a male voice? Can a voice be chosen, or cloned from a sample we are allowed to use?
3. Does it need nikud, or a G2P step, to read plain Hebrew right?
4. Does it run offline on an Apple-silicon Mac, and how much setup does it take?
5. Output rate and format, and what to encode to for Safari on iOS.

## Sources

Each claim below cites one of these labels. Everything was read on 2026-12-08.

| Label | Document | URL |
|---|---|---|
| [arena-code] | TTS Arena Hebrew, `models.py` (the list of models in the arena) | https://huggingface.co/spaces/ivrit-ai/TTS-Arena-Hebrew/blob/main/models.py |
| [arena-lb] | TTS Arena Hebrew, public leaderboard | https://ivrit-ai-tts-arena-hebrew.hf.space/leaderboard |
| [arena-about] | TTS Arena Hebrew, About page | https://ivrit-ai-tts-arena-hebrew.hf.space/about |
| [drh] | danielrosehill/Hebrew-TTS-Providers README (snapshot of 22 Mar 2025) | https://github.com/danielrosehill/Hebrew-TTS-Providers |
| [bluev3-onnx] | notmax123/BlueV3-onnx model card | https://huggingface.co/notmax123/BlueV3-onnx |
| [bluev3-lic] | BlueV3-onnx `LICENSES.md` (third-party files) | https://huggingface.co/notmax123/BlueV3-onnx/blob/main/LICENSES.md |
| [openrail] | BlueV3-onnx `LICENSE.OpenRAIL-M` (audio decoder) | https://huggingface.co/notmax123/BlueV3-onnx/blob/main/LICENSE.OpenRAIL-M |
| [bluev3] | notmax123/BlueV3 (PyTorch) model card | https://huggingface.co/notmax123/BlueV3 |
| [bluetts] | maxmelichov/BlueTTS README and LICENSE (MIT) | https://github.com/maxmelichov/BlueTTS |
| [blue-onnx] | notmax123/blue-onnx model card (earlier Blue bundle) | https://huggingface.co/notmax123/blue-onnx |
| [lightblue] | LightBlue model card, mirror of `notmax123/LightBlue` | https://huggingface.co/niobures/LightBlue/blob/main/README.md |
| [lightblue-redirect] | `notmax123/LightBlue` now redirects to `notmax123/blue-onnx` (HTTP 307 from the Hub API) | https://huggingface.co/api/models/notmax123/LightBlue |
| [mambo] | maxmelichov/MamboTTS README (desktop app for BlueV3) | https://github.com/maxmelichov/MamboTTS |
| [israwave-gh] | thewh1teagle/israwave README (no LICENSE file in the repo) | https://github.com/thewh1teagle/israwave |
| [israwave-hf] | thewh1teagle/israwave model card | https://huggingface.co/thewh1teagle/israwave |
| [saspeech] | SASPEECH, OpenSLR SLR134 (licence summary, speaker) | https://openslr.org/134/ |
| [kokoro-avris] | avris/kokoro-hebrew-saspeech, gated card; only its metadata and gate text are public | https://huggingface.co/avris/kokoro-hebrew-saspeech |
| [kokoro-nc] | thewh1teagle/kokoro-hebrew-nc model card | https://huggingface.co/thewh1teagle/kokoro-hebrew-nc |
| [kokoro-ex] | kokoro-onnx `examples/hebrew.py` | https://github.com/thewh1teagle/kokoro-onnx/blob/main/examples/hebrew.py |
| [phonikud] | phonikud/phonikud README (G2P, licence CC BY 4.0) | https://github.com/phonikud/phonikud |
| [phonikud-onnx] | Phonikud/phonikud-onnx model card (MIT) | https://huggingface.co/Phonikud/phonikud-onnx |
| [phonikud-tts] | phonikud/phonikud-tts README and LICENSE | https://github.com/phonikud/phonikud-tts |
| [phonikud-ckpt] | Phonikud/phonikud-tts-checkpoints card ("non commercial (cc-nc)") | https://huggingface.co/Phonikud/phonikud-tts-checkpoints |
| [ilspeech] | Phonikud/ILSpeech dataset card | https://huggingface.co/datasets/Phonikud/ILSpeech |
| [renikudplus] | notmax123/RenikudPlus (Apache-2.0) | https://huggingface.co/notmax123/RenikudPlus |
| [renikud] | renikud/renikud (CC BY 4.0) | https://huggingface.co/renikud/renikud |
| [piper-sas] | rhasspy/piper-voices, `he_IL-saspeech-medium` MODEL_CARD | https://huggingface.co/rhasspy/piper-voices/blob/main/he/he_IL/saspeech/medium/MODEL_CARD |
| [piper-heb] | Piper `phonemize_hebrew.py` and CHANGELOG ("1.6.0: Add Hebrew phonemizer using Nakdimon") | https://github.com/OHF-Voice/piper1-gpl/blob/main/src/piper_tts/phonemize_hebrew.py |
| [piper-pypi] | piper-tts 1.9.0 on PyPI (GPL-3.0, macOS arm64 wheel) | https://pypi.org/project/piper-tts/ |
| [piper-noa] | thewh1teagle/piper-he-noa model card | https://huggingface.co/thewh1teagle/piper-he-noa |
| [piper-mh] | notmax123/piper-medium-heb model card | https://huggingface.co/notmax123/piper-medium-heb |
| [mms] | facebook/mms-tts-heb card, `config.json`, `vocab.json` | https://huggingface.co/facebook/mms-tts-heb |
| [xtts] | coqui/XTTS-v2 model card | https://huggingface.co/coqui/XTTS-v2 |
| [cb-hf] | ResembleAI/chatterbox model card | https://huggingface.co/ResembleAI/chatterbox |
| [cb-gh] | resemble-ai/chatterbox README and `pyproject.toml` | https://github.com/resemble-ai/chatterbox |
| [cb-tok] | Chatterbox `tokenizer.py` (Hebrew diacritization) | https://github.com/resemble-ai/chatterbox/blob/master/src/chatterbox/models/tokenizers/tokenizer.py |
| [cb-sr] | Chatterbox `s3gen/const.py` (`S3GEN_SR = 24000`) | https://github.com/resemble-ai/chatterbox/blob/master/src/chatterbox/models/s3gen/const.py |
| [dicta-onnx] | thewh1teagle/dicta-onnx `__init__.py` (`Dicta(model_path)`) | https://github.com/thewh1teagle/dicta-onnx/blob/main/src/dicta_onnx/__init__.py |
| [pocket-hf] | thewh1teagle/pocket-tts-onnx model card (CC BY 4.0) | https://huggingface.co/thewh1teagle/pocket-tts-onnx |
| [pocket-gh] | thewh1teagle/pocket-tts-onnx README, `docs/USAGE.md`, `examples/hebrew.py`, release models-v1.0 | https://github.com/thewh1teagle/pocket-tts-onnx |
| [kyutai-pocket] | kyutai/pocket-tts card metadata (CC BY 4.0) | https://huggingface.co/kyutai/pocket-tts |
| [qwen-he] | notmax123/QwenTTS-he-1.7B card (Apache-2.0 LoRA) | https://huggingface.co/notmax123/QwenTTS-he-1.7B |
| [qwen-gguf] | notmax123/QwenTTS-he-1.7B-GGUF card | https://huggingface.co/notmax123/QwenTTS-he-1.7B-GGUF |
| [qwen-base] | Qwen/Qwen3-TTS-12Hz-1.7B-Base card metadata (Apache-2.0) | https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base |
| [qwentts-cpp] | ServeurpersoCom/qwentts.cpp README (MIT; CPU, Metal) | https://github.com/ServeurpersoCom/qwentts.cpp |
| [magpie-he] | notmax123/magpie_tts_multilingual_357m-he card | https://huggingface.co/notmax123/magpie_tts_multilingual_357m-he |
| [fish-he] | notmax123/Fish-Audio-S2-Pro-He card | https://huggingface.co/notmax123/Fish-Audio-S2-Pro-He |
| [zonos-he] | notmax123/Zonos-Hebrew card | https://huggingface.co/notmax123/Zonos-Hebrew |
| [mamre] | notmax123/MamreTTS card | https://huggingface.co/notmax123/MamreTTS |
| [robo-shaul] | notmax123/robo_shaul card metadata (CC BY-NC-SA 4.0) | https://huggingface.co/notmax123/robo_shaul |
| [f5-he] | Yzamari/f5tts-hebrew-v2 card | https://huggingface.co/Yzamari/f5tts-hebrew-v2 |
| [f5-base] | SWivid/F5-TTS card (CC BY-NC 4.0, trained on Emilia) | https://huggingface.co/SWivid/F5-TTS |
| [fleurs] | google/fleurs dataset card (CC BY 4.0) | https://huggingface.co/datasets/google/fleurs |
| [kyutai-voices] | kyutai/pocket-tts-without-voice-cloning README, list of stock voices and their source clips | https://huggingface.co/kyutai/pocket-tts-without-voice-cloning |
| [vctk] | CSTR VCTK Corpus 0.92, Edinburgh DataShare (CC BY 4.0) | https://datashare.ed.ac.uk/handle/10283/3443 |
| [pocket-export] | pocket-tts-onnx `export.py` (`DEFAULT_VOICES`) and `chorefile` (the voices bundled into `english-ipa`) | https://github.com/thewh1teagle/pocket-tts-onnx/blob/main/src/pocket_tts_onnx/export/export.py |
| [ciu-opus] | caniuse data, Opus | https://github.com/Fyrd/caniuse/blob/main/features-json/opus.json |
| [ciu-mp3] | caniuse data, MP3 | https://github.com/Fyrd/caniuse/blob/main/features-json/mp3.json |
| [ciu-aac] | caniuse data, AAC | https://github.com/Fyrd/caniuse/blob/main/features-json/aac.json |
| [ciu-ogg] | caniuse data, Ogg Vorbis | https://github.com/Fyrd/caniuse/blob/main/features-json/ogg-vorbis.json |
| [gemini-terms] | Gemini API Additional Terms of Service | https://aistudio.google.com/docs/terms |
| [gemini-pricing] | Gemini API pricing | https://aistudio.google.com/docs/pricing |
| [11labs] | ElevenLabs pricing page | https://elevenlabs.io/pricing |

"LightBlue" is the earlier name of BlueTTS by Maxim Melichov (notmax123). The LightBlue card links GitHub `maxmelichov/Light-BlueTTS`, which now resolves to `maxmelichov/BlueTTS`, and `notmax123/LightBlue` redirects to `notmax123/blue-onnx` ([lightblue], [lightblue-redirect]). The current release is **BlueV3**, and it is the one to use.

## The arena

The ivrit.ai arena runs 14 TTS models. Only two are open: **Blue V2** (retired) and **Blue V3** ([arena-code]). Everything else is a closed API. Leaderboard on 2026-12-08 ([arena-lb]):

| Rank | Model | Open? | Votes | Elo |
|---|---|---|---|---|
| 1 | Gemini 3.1 Flash TTS | no | 205 | 1593 |
| 2 | Deepdub dd-etts-3.3 | no | 207 | 1577 |
| 3 | ElevenLabs v3 | no | 217 | 1546 |
| 4 | Soniox v1 | no | 180 | 1543 |
| 5 | Deepdub dd-etts-4.0 | no | 15 | 1513 |
| 6 | OpenAI Realtime 1.5 (retired) | no | 22 | 1503 |
| **7** | **Blue V3** (voice `noa`) | **yes, MIT** | **19** | **1497** |
| 8 | Inworld TTS v1 (retired) | no | 17 | 1491 |
| 9 | Inworld TTS-2 | no | 156 | 1484 |
| 10 | Blue V2 (retired) | yes | 136 | 1474 |
| 11 | Inworld TTS v1.5 MAX | no | 206 | 1469 |
| 12 | OpenAI GPT-4o Mini TTS | no | 213 | 1447 |
| 13 | OpenAI TTS-1 HD | no | 175 | 1444 |
| 14 | OpenAI TTS-1 | no | 198 | 1412 |

Blue V3 has only 19 votes, so its rank is not settled yet. Blue V2 (136 votes) already beat four OpenAI and Inworld entries. The arena's own clips "may not be redistributed" ([arena-about]), so we render our own.

## Comparison

"Free app OK?" asks whether the licence lets us publish the rendered audio in a free, non-commercial app. **Yes** = permissive. **NC** = allowed only while the app stays non-commercial. **No** = not allowed for us, or avoid.

| Candidate | Licence: weights / data | Free app OK? | Male voice | Nikud / G2P | Mac offline | Output |
|---|---|---|---|---|---|---|
| **BlueV3** (ex-LightBlue) | MIT, audio decoder OpenRAIL-M; voices CC BY 4.0; Hebrew training data not disclosed [bluev3-onnx][bluev3-lic] | **Yes** | 7 stock male voices, plus zero-shot cloning [bluev3-onnx][bluetts] | Plain text; G2P (RenikudPlus) built in [bluev3-onnx] | Yes: ONNX, macOS 14+ arm64, Python 3.12+ [bluetts] | 44.1 kHz mono [bluev3-onnx] |
| **Chatterbox Multilingual V3** | MIT; data not disclosed [cb-hf] | **Yes** | Cloning only, from a reference clip [cb-gh] | Built-in diacritizer call is broken: pre-diacritize [cb-tok][dicta-onnx] | Yes: PyTorch, `mps` or `cpu` [cb-gh] | 24 kHz [cb-sr]; watermarked [cb-hf] |
| **Pocket TTS + Hebrew adapter** | CC BY 4.0; adapter data not disclosed [pocket-hf][kyutai-pocket] | **Yes**, with credit | Stock `michael`, `javert`, `marius`; Hebrew voice `omer`; cloning [pocket-gh][pocket-export] | Plain text; G2P (conikud) built in [pocket-gh] | Yes: one ONNX file, Python 3.13+ [pocket-gh] | 24 kHz [pocket-gh] |
| **QwenTTS-he 1.7B** | Apache-2.0 (adapter and base); data not disclosed [qwen-he][qwen-base] | **Yes** | Cloning only [qwen-gguf] | Needs IPA from a G2P (RenikudPlus) [qwen-he] | Yes, via GGUF and qwentts.cpp (Metal or CPU), a C++ build [qwen-gguf][qwentts-cpp] | 24 kHz mono [qwen-gguf] |
| Piper `he-noa` | CC BY 4.0; data synthetic, made with Chatterbox [piper-noa] | Yes | **No**: female only [piper-noa] | Plain text; G2P built into Piper [piper-noa] | Yes: `piper-tts` wheel [piper-pypi] | 22.05 kHz [piper-noa] |
| Magpie 357M-he | NVIDIA Open Model License; data synthetic [magpie-he] | Probably yes (licence text not read) | 6 Hebrew male voices by index [magpie-he] | Needs IPA (RenikudPlus) [magpie-he] | Unclear: NeMo, script targets CUDA [magpie-he] | not checked |
| Israwave | Card says both MIT and "Non commercial (cc-nc)"; trained on SASPEECH [israwave-hf][israwave-gh] | **No** (SASPEECH) | Shaul Amsterdamski's voice only [saspeech] | Built in (Nakdimon + espeak-ng) [israwave-gh] | Yes: ONNX, `pip install israwave` [israwave-gh] | In model metadata, not checked |
| Kokoro Hebrew (SASPEECH) | "saspeech-noncommercial", gated [kokoro-avris][kokoro-nc] | **No** (SASPEECH) | `he_shaul` only [kokoro-nc] | Needs G2P (renikud) [kokoro-ex] | Yes: `kokoro-onnx` [kokoro-ex] | not checked |
| Piper `he_IL-saspeech` | Data: SASPEECH [piper-sas] | **No** (SASPEECH) | Shaul only | Built in (Nakdimon) [piper-heb] | Yes [piper-pypi] | 22.05 kHz [piper-sas] |
| phonikud-tts models | CC BY-NC 4.0 plus academic research and educational use only [phonikud-tts] | **No** | Shaul, Ran Levi, "michael" checkpoints [phonikud-ckpt] | Phonikud [phonikud-tts] | Yes: ONNX | Piper-based |
| piper-medium-heb | CC BY-NC 4.0; data not stated [piper-mh] | NC | `piper_medium_male.onnx` [piper-mh] | Phonikud | Yes: Piper ONNX | Piper |
| MMS-TTS heb | CC BY-NC 4.0 [mms] | NC | 1 speaker, gender unknown [mms] | Letters only, no nikud in vocab [mms] | Yes: `transformers` | 16 kHz [mms] |
| F5-TTS Hebrew v2 | Card says Apache-2.0, but base is CC BY-NC and data includes SASPEECH [f5-he][f5-base] | **No** | 58 voices, cloning [f5-he] | Phonikud-vocalized training [f5-he] | Possible (PyTorch); not checked | 24 kHz [f5-he] |
| Zonos-Hebrew / MamreTTS | CC BY-NC 4.0; Mamre trained on SASPEECH and ILSpeech [zonos-he][mamre] | **No** | Cloning | Phonikud [mamre] | **No**: Linux plus NVIDIA only [zonos-he] | 44 kHz [zonos-he] |
| Fish S2-Pro-He | Fish Audio Research License: research and non-commercial [fish-he] | NC at best | Cloning [fish-he] | IPA | Not checked | not checked |
| robo_shaul | CC BY-NC-SA 4.0 [robo-shaul] | **No** (SASPEECH) | Shaul | — | Tacotron2 plus WaveGlow `.pt` | — |
| Coqui XTTS-v2 | CPML [xtts] | — | — | **No Hebrew** (17 languages) [xtts] | — | — |

## Candidates

### BlueV3 (BlueTTS; formerly LightBlue)

- **Licence.** The weights and code are MIT ([bluev3-onnx], [bluetts]). Some bundled files carry other licences ([bluev3-lic]):
  - The audio decoder is an OpenRAIL-M derivative. OpenRAIL-M says "Licensor claims no rights in the Output", but its use restrictions travel with the model ([openrail] §6, Attachment A). Those restrictions bar things like harming minors, impersonation and medical advice. None of them touches a kids' learning app.
  - The 15 stock voices are style vectors computed from LibriTTS-R speakers, under CC BY 4.0. They are English audiobook readers ([bluev3-lic]).
  - The Hebrew G2P (RenikudPlus) is Apache-2.0 ([bluev3-lic], [renikudplus]).
- **Training data.** The cards do not say which Hebrew corpora BlueV3 learned from. The old LightBlue card listed `notmax123/RanLevi40h` ([lightblue]), and that dataset is no longer public. **Unknown** whether the Hebrew data includes non-commercial corpora. The MIT grant is the author's claim, and we can rely on it, but the data's provenance is not stated.
- **Male voice.** `adam`, `daniel`, `david`, `jonathan`, `ethan`, `michael`, `ariel` ([bluev3-onnx]). There is no emotion control. Delivery comes from the voice or the reference clip ([bluetts]).
- **Cloning.** Zero-shot from about 10 s of clean speech. Only the first ~9 s are read, and no transcript is needed. It "copies timbre and pitch level, not delivery" ([bluetts]). A permitted sample means our own recording, made with the speaker's consent. A Hebrew clip from a CC BY corpus such as FLEURS ([fleurs]) also works, with attribution. The README's cloning measurements are English-only ([bluetts]).
- **Nikud.** Takes plain Hebrew. Any pointed input has its points stripped, then goes through the normaliser and RenikudPlus ([bluev3-onnx]).
- **Hebrew quality signals.** On an unseen test set, Hebrew phone error rate is 1.80% and UTMOS 3.56 (English 4.43) ([bluev3-onnx]). Stock voices score lower speaker similarity in a language other than their own, so the English-speaker voices may carry an accent in Hebrew ([bluev3-onnx]). This needs listening.
- **Mac.** Supported: "macOS 14+ on Apple Silicon", Python 3.12+, `uv`, every dependency from prebuilt wheels, no compiling. About 22x real time on an M5 ([bluetts]). There is also a ready-made Mac app, MamboTTS, with all 15 voices offline ([mambo]).
- **Output.** 44.1 kHz mono float. The OpenAI-style server can also write mp3, aac or opus through ffmpeg ([bluev3-onnx], [bluetts]).

### Chatterbox Multilingual V3 (Resemble AI)

- **Licence.** MIT. Hebrew (`he`) is one of its 23 languages ([cb-hf], [cb-gh]). The training data is not disclosed. Every output carries an imperceptible Perth watermark ([cb-hf]). That is harmless for us.
- **Voice.** There are no named stock voices. Pass `audio_prompt_path` to clone ([cb-gh]). The README advises a reference clip in the target language, or the output inherits that clip's accent ([cb-gh]).
- **Nikud. This matters.** For `he`, Chatterbox calls `Dicta()` with no arguments ([cb-tok]). The current `dicta_onnx.Dicta` requires a `model_path` ([dicta-onnx]). The call therefore raises, the code catches it, logs "Hebrew diacritization failed" and sends **unpointed** text on. That matches the "Dicta ONNX model not loaded; output was still gibberish" note in [drh], who rated Chatterbox Hebrew "Poor" in March 2025, on an earlier version. Workaround: diacritize first with Phonikud or dicta-onnx, then pass the pointed text.
- **Mac.** `pip install chatterbox-tts`, with torch 2.6.0 pinned. Device `"mps"` or `"cpu"` is supported ([cb-gh]). The model is 0.5B ([cb-hf]). Measured on an 8 GB M-series Mac: on `mps` it produced nothing in 10 minutes. On `cpu` it takes about 1–2 minutes per line. It also needs `setuptools<81`, because its watermarker imports `pkg_resources`. Without that, `perth.PerthImplicitWatermarker` is `None` and loading fails.
- **Output.** 24 kHz ([cb-sr]).

### Pocket TTS with the Hebrew adapter (thewh1teagle/pocket-tts-onnx)

- **Licence.** CC BY 4.0, for both the ONNX export and Kyutai's base model ([pocket-hf], [kyutai-pocket]). Ship the audio with a credit. The Hebrew adapter (rank 16, 3 MB) does not name its training data. **Unknown.**
- **Voice.** `tts.voices()` on the `english-ipa` model lists `alba`, `anna`, `cosette`, `javert`, `liat`, `marius`, `michael`, `omer` (run on 2026-12-08). The English ones are Kyutai's stock voices ([pocket-export]). `omer` and `liat` are Hebrew clips added by the exporter, with no stated source. `clone_voice("my_voice.wav")` clones from a clip ([pocket-gh]).
- **Where `michael` comes from.** Kyutai built it from VCTK speaker p360, clip `vctk/p360_023_enhanced.wav` ([kyutai-voices]). VCTK is CC BY 4.0 ([vctk]). So the voice can ship with a credit to VCTK, as well as to Kyutai and the adapter. Kyutai's gate forbids "voice impersonation or cloning without explicit and lawful consent" ([kyutai-voices]). Using a stock voice isn't cloning anyone.
- **Nikud.** Takes plain Hebrew; conikud supplies the vowels. Pointed or Phonikud-enhanced text is kept as typed, and `[[ipa]]` fixes a single word ([pocket-gh]).
- **Mac.** One ONNX file of 231 MB for `english-ipa`. Install with `uv add git+https://github.com/thewh1teagle/pocket-tts-onnx`, Python 3.13+, no torch ([pocket-gh], [pocket-hf]).
- **Output.** 24 kHz ([pocket-gh] USAGE: voices are resampled to 24 kHz).

### QwenTTS-he 1.7B (Qwen3-TTS + Hebrew LoRA)

- **Licence.** Apache-2.0 for the adapter, the GGUF and the Qwen3-TTS base ([qwen-he], [qwen-gguf], [qwen-base]). It was trained on 131,569 Hebrew utterances from a source that is not named. **Unknown.**
- **Voice.** Clone only. The voice comes from `--ref-wav`, and there are no named speakers ([qwen-gguf]). The card warns that cloning "may carry over training-speaker prosody" ([qwen-he]).
- **Nikud.** The input must be stressed IPA. Run RenikudPlus first ([qwen-he]).
- **Mac.** The PyTorch path in the card uses `cuda:0` ([qwen-he]). The practical Mac path is the Q4 GGUF (1.22 GB + 255 MB) on qwentts.cpp, which runs on CPU or Metal and is built with CMake ([qwen-gguf], [qwentts-cpp]). Setup is medium: a C++ build plus a separate G2P step.
- **Output.** 24 kHz mono ([qwen-gguf]).

### Piper `he-noa` (thewh1teagle)

This voice has the cleanest licence: CC BY 4.0, trained on 24 h of Hebrew made with Chatterbox plus public-domain LJSpeech ([piper-noa]). It is **female only** ([piper-noa]), so it is no good for Pandi. Piper itself is GPL-3.0 software ([piper-pypi]). The GPL covers the program, not the audio it writes.

### Magpie TTS 357M Hebrew

The NVIDIA Open Model License; I did not read its full text. Six Hebrew male voices (indices 11-16) are chosen by `--speaker-index`, with no cloning. The input is IPA. The training data is synthetic TTS output, and the teacher systems are not named ([magpie-he]). Inference needs NeMo, and the script picks a CUDA device ([magpie-he]). Mac support is unverified. Try it only if the four above fail.

### SASPEECH, and every model trained on it

- **Who.** About 30 h of **Shaul Amsterdamski**, a male Kan (IPBC) presenter, recorded in a studio at 44.1 kHz ([saspeech]).
- **Licence.** Copyright belongs to the IPBC. "Free for use for non-commercial purposes", and you may not: suggest that the IPBC endorses you, harm Shaul Amsterdamski or the IPBC, use it "for commercial or broadcast needs", or use it for political needs ([saspeech]). The Kokoro gate turns those terms into checkboxes, including "I will not use it to harm, defame, or impersonate Shaul Amsterdamski" ([kokoro-avris]).
- **Verdict for Pandi: avoid.** A free app is non-commercial. But Pandi would speak in a real, recognisable journalist's voice, the dataset is owned by a broadcaster, and the endorsement and "broadcast" terms are vague. That is a poor base for a mascot.
- **Models this rules out:** Israwave ([israwave-gh]: "trained on saspeech gold standard"); Kokoro Hebrew ([kokoro-nc], [kokoro-avris]); Piper `he_IL-saspeech-medium` ([piper-sas]); robo_shaul; the Shaul checkpoints of phonikud-tts; F5-TTS Hebrew v2 ([f5-he]); MamreTTS ([mamre]).
- **Israwave's licence is muddled anyway.** The HF metadata says MIT, the card body says "Non commercial (cc-nc)" ([israwave-hf]), and the GitHub repo has no licence file ([israwave-gh]).

### phonikud-tts

Its LICENSE reads "CC BY-NC 4.0, with an additional restriction: It is intended only for academic research and educational use. Commercial use and non-academic non-commercial use are not permitted" ([phonikud-tts]). A family app is non-academic, so this is **not permitted** without asking the authors. The checkpoints are Shaul (SASPEECH), Ran Levi and "michael" ([phonikud-ckpt]). ILSpeech, with two male speakers, is also non-commercial ([ilspeech]).

### Phonikud (G2P only, not a voice)

This is a diacritizer plus a phonemizer. The code is CC BY 4.0 ([phonikud]) and the ONNX weights are MIT ([phonikud-onnx]). Install with `pip install phonikud phonikud-onnx` and get `phonikud-1.0.int8.onnx` from [phonikud-onnx]. `model.add_diacritics(text)` returns pointed text, and `phonemize(...)` returns IPA ([phonikud]). Use it to point text for Chatterbox. A G2P's licence does not restrict the audio we render. RenikudPlus (Apache-2.0) is the newer G2P that BlueV3 ships ([renikudplus]).

### Others

- **MMS-TTS heb (Meta).** CC BY-NC 4.0, so NC only. It is one 16 kHz speaker of unknown gender. Its vocabulary is bare letters, with no nikud ([mms]), so vowels are guessed. It is not a fit.
- **piper-medium-heb (notmax123).** CC BY-NC 4.0 and has a male model. The card names no training data ([piper-mh]). NC only, with unknown provenance. Use it only as a fallback.
- **Coqui XTTS-v2.** Has no Hebrew among its 17 languages ([xtts]). Out.
- **Zonos-Hebrew.** CC BY-NC 4.0, and "only supports Linux systems ... with recent NVIDIA GPUs" ([zonos-he]). Out.
- **Fish S2-Pro-He.** Under the Fish Audio Research License: "research and non-commercial use only" ([fish-he]). Out.

### Closed APIs (out of scope: not open source)

From the arena ([arena-code]) and [drh]: Gemini TTS, Deepdub, ElevenLabs, Soniox, OpenAI, Inworld, MiniMax, Resemble AI's hosted voices, and Microsoft Edge TTS. Two notes on the "free" ones:

- **Gemini** has a free tier for its Flash TTS models ([gemini-pricing]). Google doesn't claim ownership of the output, but its terms bar using the API "as part of" any app "directed towards or ... likely to be accessed by individuals under the age of 18" ([gemini-terms]). That is a poor fit for a kids' app.
- **ElevenLabs** adds a "Commercial License" only from its paid Starter plan ([11labs]).

## Output format for iOS Safari

What the `<audio>` element plays on iOS Safari ([ciu-mp3], [ciu-aac], [ciu-opus], [ciu-ogg]):

| Format | iOS Safari |
|---|---|
| MP3 | every version since iOS 4 |
| AAC (`.m4a`) | every version since iOS 4 |
| Opus in CAF | iOS 11+, constant bit rate only |
| Opus in WebM | iOS 17.4+ (17.4 has a known regression) |
| Opus in Ogg | iOS 18.4+ |

**Recommendation: AAC-LC in `.m4a`, mono, 64 kbps.** It plays on every iPhone and iPad the family might own. macOS encodes it with the built-in `afconvert`, with no extra install. MP3 at 64 kbps is just as safe. Opus would halve the size but needs iOS 17.4+, and the saving is trivial here.

Size per ~3 s line:

| Format | Size per line | All 15 lines |
|---|---|---|
| AAC or MP3, 64 kbps | ≈ 24 KB | ≈ 360 KB |
| AAC, 48 kbps | ≈ 18 KB | ≈ 270 KB |
| Opus, 32 kbps | ≈ 12 KB | ≈ 180 KB |

Encode the master WAV like this. Keep the model's native rate; 44.1 or 24 kHz both encode fine.

```sh
afconvert -f m4af -d aac -b 64000 -c 1 line.wav line.m4a        # built into macOS
ffmpeg -i line.wav -ac 1 -c:a aac -b:a 64k line.m4a             # or ffmpeg (installed)
ffmpeg -i line.wav -ac 1 -c:a libmp3lame -b:a 64k line.mp3      # MP3 alternative
```

## How the samples were rendered

On 2026-12-08, on a MacBook (Apple silicon, 8 GB RAM). Each model has its own venv, and each download its own folder.

| Model | Install | Download | 15 lines take |
|---|---|---|---|
| BlueV3 | `pip install ./BlueTTS[hebrew]` (clone of [bluetts]), weights `snapshot_download('notmax123/BlueV3-onnx', allow_patterns=['onnx/*','frontend/*'])` | 2.2 GB | about 10 s per voice |
| Pocket TTS | `pip install git+https://github.com/thewh1teagle/pocket-tts-onnx` (Python 3.13); `PocketTTS.from_pretrained("english-ipa")` fetches the model | 0.4 GB | about 9 s per voice |
| Chatterbox | `pip install chatterbox-tts "setuptools<81" phonikud` (Python 3.11) | 1.2 GB of packages plus the weights | 15–30 min on `cpu` |
| Israwave, Kokoro, phonikud-tts (comparison only) | as in their READMEs | 0.1–0.4 GB | 10–15 s |

- **BlueV3:** `load_text_to_speech(onnx_dir)`, then `tts(text, lang="he", style=load_voice_style([voice_json]), total_step=8, cfg_scale=4.0)`. The voices are the repo's `voices/*.json`. The `BlueTTS` class in the card's example isn't what the package exports.
- **Pocket TTS:** `tts.create(ipa, voice="michael", phonemes=True, temperature=0.3, decode_steps=2)`.
- **phonikud-tts:** the package doesn't import, because `style_onnx` is missing. Call `phonikud_onnx`, `phonikud.phonemize` and `piper_onnx` directly.
- **The Chatterbox clone** used FLEURS Hebrew dev clip `1311124095984319939.wav` ([fleurs], CC BY 4.0), labelled MALE.

### The automatic diacritizers misread Pandi's lines

Every G2P misread the plural commands, which make up most of Pandi's lines.

| Word | Wanted | Nakdimon (Israwave) | Phonikud | RenikudPlus (BlueV3) |
|---|---|---|---|---|
| קראו | kiʁʔˈu | kaʁʔˈu | kaʁʔˈu | kaʁʔˈu |
| וכתבו | veχitvˈu | veχatvˈu | veχatvˈu | vekatvˈu |
| הפכו / ומצאו | hifχˈu / umitsʔˈu | hafχu / umatsʔu | hafχˈu / umatsʔˈu | hafχˈu / vematsʔˈu |
| ואייתו | veʔajtˈu | garbled | veʔijtˈu | veʔajtˈu |
| הסבב | hasvˈav | hasevev | hasˈevev | hasˈevev |
| לחצו | laχatsˈu | לָחֲצוּ (past tense) | ✓ | liχtsˈu |

Writing nikud by hand fixed the words, but the stress then fell on the last syllable (`boʔˈu`, `jofˈi`), and כָּל came out as *kal*. What works is Phonikud's output with the wrong words fixed by hand. Phonikud's own marks carry stress (U+05AB), the spoken shva (U+05BD) and the prefix boundary (`|`). That output then goes through `phonikud.phonemize`. **The fixed lines should be stored and rendered as checked phonemes, not as plain text.** Both BlueV3 (`text_is_phonemes=True`) and Pocket TTS (`phonemes=True`) take the same IPA alphabet.

The checked phonemes that the samples used:

| Line | IPA |
|---|---|
| `subject-picker` | ʃalˈom! mˈa lomdˈim hajˈom, ʔanɡlˈit ʔˈo χeʃbˈon? |
| `english-home` | bˈoʔu nivχˈaʁ misχˈak. ʔanˈi pˈo ʔˈim tsaʁˈiχ ʔezʁˈa! |
| `math-hub` | ʔˈejze nosˈe beχeʃbˈon bˈa leχˈa hajˈom? |
| `math-round` | kiʁʔˈu ʔˈet hataʁɡˈil, veχitvˈu ʔˈet hatʃuvˈa lemˈata. |
| `letters` | laχatsˈu ʔˈal ʔˈot kedˈej liʃmˈoa ʔˈejχ ʔomʁˈim ʔotˈa. |
| `vocabulary` | laχatsˈu ʔˈal kaʁtˈis kedˈej liʃmˈoa ʔˈet hamilˈa. |
| `reading` | kiʁʔˈu ʔˈet hamilˈa bekˈol, veʔˈaz laχatsˈu liʃmˈoa ʔˈim tsedaktˈem. |
| `memory` | hifχˈu ʃnˈej kaʁtisˈim umitsʔˈu zˈuɡ milˈa vetaʁɡˈum. |
| `match` | baχaʁˈu milˈa beʔanɡlˈit, veʔˈaz ʔˈet hataʁɡˈum ʃelˈa. |
| `spelling` | tistaklˈu ʔˈal hatmunˈa veʔajtˈu ʔˈet hamilˈa. |
| `mock-test` | mivχˈan katˈan, blˈi ʔezʁˈa. ʔanˈi maʔamˈin baχˈem! |
| `progress` | hˈine kˈol mˈa ʃelemˈadtem. ʔˈejze jˈofi! |
| `fallback` | ʔanˈi pˈo ʔˈim tsaʁˈiχ ʔotˈi! |
| `round-end` | kˈol hakavˈod! sijamtˈem ʔˈet hasvˈav! |
| `wrong` | kimʔˈat! nasˈu ʃˈuv. |

## Samples and verdict

The samples were heard on a phone, from a page that put every voice side by side over the same 15 lines (the 12 screen lines from `LINES` on `prototype/103-guide`, plus the fallback, end-of-round and wrong-answer lines). Each line was 15–20 KB as 48 kbps mono MP3. The samples aren't in the repo.

| Model | Voices rendered | Ship? |
|---|---|---|
| BlueV3 | adam, daniel, david, jonathan, ethan, michael, ariel (corrected phonemes); adam (its own G2P) | Yes (MIT; LibriTTS-R voices CC BY 4.0) |
| Pocket TTS + Hebrew adapter | omer, javert, michael, marius | Yes (CC BY 4.0; `michael` is from VCTK, CC BY 4.0) |
| Chatterbox Multilingual | clone of a FLEURS male speaker (10 of 15 lines; stopped once the voice was chosen); default voice (2 lines) | Yes (MIT; FLEURS CC BY 4.0) |
| Kokoro Hebrew, Israwave, phonikud-tts `shaul` and `michael` | 1 each | No: SASPEECH or academic-only licence |
| QwenTTS-he, Magpie-he | not rendered: a C++ build and 1.7B weights on 8 GB; NeMo and CUDA | — |

**Verdict: Pocket TTS with the Hebrew adapter, voice `michael`** (the parent chose it after listening, 2026-12-08). Render each line from its checked phonemes.
- **Credit:** Pocket TTS (Kyutai, CC BY 4.0), the Hebrew adapter (thewh1teagle/pocket-tts-onnx, CC BY 4.0) and the VCTK Corpus (CC BY 4.0).
- **Cost:** about 9 s to render all 15 lines on the Mac, and about 300 KB of audio in the app.
- **Next:** #112 settles the files, re-rendering and playback.
