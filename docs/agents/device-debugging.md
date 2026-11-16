# Debugging on the user's phone

Some bugs only show on a real device: which speech voices exist, touch feel, layout on a small screen. jsdom tests can't see them, and the user is the only one holding the phone. Ask for one reading at a time, and make each one fit on the phone's screen.

## Reading a value off the phone

`chrome://inspect` needs the phone on USB with developer options on; for this user it failed with "site can't be reached". Use a `javascript:` URL instead:

1. The user opens the app in Chrome on the phone.
2. They tap the address bar and **type** `javascript:` by hand: Chrome strips it from pasted text. The rest can be pasted.
3. Enter shows the result in an `alert`.

An alert shows only a screenful, so filter before printing. Speech voices, Hebrew only:

```
javascript:alert(speechSynthesis.getVoices().filter(v=>/^(he|iw)/i.test(v.lang)).map(v=>v.lang+" "+v.name).join("\n")||"none")
```

Voices load late in Chrome: an empty answer means run it once more before concluding "none".

## Known device facts

- Chrome on Android names voices with an underscore (`he_IL Hebrew Israel`, `en_US …`); Apple uses a hyphen (`he-IL Carmit`). Captured lists live in `src/test/fakeSpeech.ts`; add new captures there so tests run against what devices really report.
