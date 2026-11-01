# Family sync with one writer role per kind of data

The Parents prepare Word Lists on their own devices and the Child plays on a different one, so the app syncs through a Family stored server-side (Cloudflare Pages Functions + KV) from the first release instead of staying browser-only. To avoid merge logic, each kind of data has one writer role, enforced by the server through two secrets: Parent Devices (Parent Code) write the Word Bank additions, Word Lists and Active List; the Child Device (Child Code) writes only progress (Mistakes, Tricky Words, Mock Test Results) and is play-only. Two Parents editing the same Word List at the same moment is accepted as last-save-wins per Word List.

## Considered Options

- **Share link (one-way, no server)**: rejected because Mock Test Results and Tricky Words would never reach the Parent Devices.
- **Prepare lists on the Child's device**: rejected; the Parent works from their own phone, where the worksheet photo is taken.
- **One shared Family Code, roles enforced only in the app**: rejected; anyone holding the code could rewrite Word Lists.
- **Free-for-all sync with merging**: rejected; conflict resolution isn't worth it for one family's word lists.
