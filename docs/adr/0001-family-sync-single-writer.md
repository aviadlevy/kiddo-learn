# Family sync with one writer role per kind of data

The Parents prepare Word Lists on their own devices and the Children play on others, so the app syncs through a Family stored server-side (Cloudflare Pages Functions + KV) from the first release instead of staying browser-only. To avoid merge logic, each kind of data has one writer role, enforced by the server through two secrets: Parent Devices (Parent Code) write the Word Bank additions, Word Lists and each Child's Active List; a Play Device (Play Code) writes only progress (Mistakes, Tricky Words, Mock Test Results) and is play-only. Two Parents editing the same Word List at the same moment is accepted as last-save-wins per Word List.


A Family has several Children, and progress is kept per Child. The writer is the role, not one device per Child: any Play Device may write progress for any Child of the Family, as whichever Child is the Playing Child there, with no per-Child secret. A Parent Device may also play as a Child and then writes that Child's progress too, since the Parent Code can already do everything. This trusts the household: a Child could play as a sibling and blur their progress, which was preferred to a code or PIN per Child that young children would lose. Each answer still belongs to the Child who gave it, even when it is sent after the device switched Child.

One accepted exception: when a Parent renames a Word (or merges it into another), the Parent Device moves every Child's progress records to the new name (`PUT /api/family/progress/move`). It only relabels records, keeping the lower count on a merge; it never records an answer. After a read, the Play Device takes the server's progress over its own, except for its own writes the read may not include yet, so the relabelled records reach it too.

Progress history is Child-written and Parent-read: every Mock Test Result is kept per Word List (the newest 20), and only a Parent's Family read carries that history, so the Play Device's sync stays as small as before.

Daily Activity follows the same rule: each device a Child plays on (a Play Device, or a Parent Device while the Child plays there) writes its own whole tally per Child for each local day (`PUT /api/family/activity` with the device's random id, the newest 90 days kept in one item), and the server sums the devices' tallies when a Parent's Family read carries it; only a Parent's read does. Since every write is that device's full totals for the day rather than an increment, a retried send can't double-count, and a device's own tally never needs a server read. A write with no device id (an older app or queue) counts as one legacy device.

The running total of a Child's Sticker Points (once their correct answers) that earns Stickers rides on the same write (`correctTotal`): each device sends its own total, the server keeps one item per Child with each device's total (never pruned, never lowered), and every Family read, the Play Device's too, carries that per-device map, since the Child's album needs it. A device counts its own total from what it keeps rather than from the read, so a read that hasn't caught up with its last send can't undercount it.

Picking the Active List is not an exception: the Parent writes the Active List and whether it is a Locked List; while it is unlocked, the Child's own pick is kept only on the device they play on (a Play Device, or a Parent Device they play on) and never sent, so the Parent Devices see the Parent's choice (and the Mock Test Results of every list), not the Child's pick.

## Considered Options

- **Share link (one-way, no server)**: rejected because Mock Test Results and Tricky Words would never reach the Parent Devices.
- **Prepare lists on the Child's device**: rejected; the Parent works from their own phone, where the worksheet photo is taken.
- **One shared Family Code, roles enforced only in the app**: rejected; anyone holding the code could rewrite Word Lists.
- **Free-for-all sync with merging**: rejected; conflict resolution isn't worth it for one family's word lists.
