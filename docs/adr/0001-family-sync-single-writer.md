# Family sync with one writer role per kind of data

The Parents prepare Word Lists on their own devices and the Child plays on a different one, so the app syncs through a Family stored server-side (Cloudflare Pages Functions + KV) from the first release instead of staying browser-only. To avoid merge logic, each kind of data has one writer role, enforced by the server through two secrets: Parent Devices (Parent Code) write the Word Bank additions, Word Lists and Active List; the Child Device (Child Code) writes only progress (Mistakes, Tricky Words, Mock Test Results) and is play-only. Two Parents editing the same Word List at the same moment is accepted as last-save-wins per Word List.


One accepted exception: when a Parent renames a Word (or merges it into another), the Parent Device moves the Child's progress records to the new name (`PUT /api/family/progress/move`). It only relabels records, keeping the lower count on a merge; it never records an answer. After a read, the Child Device takes the server's progress over its own, except for its own writes the read may not include yet, so the relabelled records reach it too.

Progress history is Child-written and Parent-read: every Mock Test Result is kept per Word List (the newest 20), and only a Parent's Family read carries that history, so the Child Device's sync stays as small as before.

Daily Activity follows the same rule: the Child Device alone writes each local day's whole tally (`PUT /api/family/activity`, the newest 90 days kept in one item), and only a Parent's Family read carries it. Since every write is the day's full totals rather than an increment, a retried send can't double-count, and the Child Device's own tally never needs a server read.

Picking the Active List is not an exception: the Parent writes the Active List and whether it is a Locked List; while it is unlocked, the Child's own pick is kept only on the Child Device and never sent, so the Parent Devices see the Parent's choice (and the Mock Test Results of every list), not the Child's pick.

## Considered Options

- **Share link (one-way, no server)**: rejected because Mock Test Results and Tricky Words would never reach the Parent Devices.
- **Prepare lists on the Child's device**: rejected; the Parent works from their own phone, where the worksheet photo is taken.
- **One shared Family Code, roles enforced only in the app**: rejected; anyone holding the code could rewrite Word Lists.
- **Free-for-all sync with merging**: rejected; conflict resolution isn't worth it for one family's word lists.
