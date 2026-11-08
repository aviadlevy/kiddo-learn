# English Fun

An English trainer for a Hebrew-speaking child. A parent prepares what to practise; the child plays.

## People

**Parent**:
The adult who prepares Word Lists, chooses the Active List and may lock it.
_Avoid_: admin, teacher, user

**Child**:
The learner who plays the Word Games.
_Avoid_: kid, student, player, user

**Family**:
One or more Parents and their Child, sharing one Word Bank, set of Word Lists and progress across their devices.
_Avoid_: account, household, group

**Parent Code**:
The secret that joins a device to a Family as a Parent Device.
_Avoid_: password, pin, admin code

**Child Code**:
The secret that joins a device to a Family as a Child Device.
_Avoid_: password, pin, invite

**Join Link**:
The link that joins a device with a code: the app's address, then `/join#` and the Parent Code or Child Code. A Parent Device shows it as a QR and can share it.
_Avoid_: share link, invite link

**Parent Device**:
A device joined with the Parent Code; it prepares Word Lists. A Family may have several.
_Avoid_: admin phone, parent phone

**Child Device**:
A device joined with the Child Code, used only to play; it records progress and cannot change Word Lists.
_Avoid_: kid phone, child phone

**Guest Device**:
A device not joined to any Family; it plays All Words and keeps its progress to itself.
_Avoid_: anonymous user, offline mode

## Words

**Word**:
An English word or short phrase together with its one Hebrew meaning and, optionally, an emoji. Identified by its English, ignoring case.
_Avoid_: vocab item, card, entry

**Word Bank**:
Every Word the app knows: the built-in Words plus the ones the Parent added.
_Avoid_: dictionary, all words, vocabulary

**Clue**:
What a Word Game shows to prompt a Word: its emoji, or its Hebrew when it has no emoji.
_Avoid_: hint, picture

## Lists

**Word List**:
A named selection of Words from the Word Bank, optionally with a Test Date. It refers to Words; it never holds its own copies.
_Avoid_: test list, set, deck, lesson

**Active List**:
The one Word List the Word Games currently draw from. The Parent chooses it; while it isn't a Locked List, the Child may pick another Word List (or All Words) on the Child Device, and that pick is the Active List there.
_Avoid_: current list, selected list, enabled words

**Locked List**:
An Active List the Parent locked, so the Child plays it and can't pick another. A new Family's Active List is unlocked.
_Avoid_: forced list, fixed list

**All Words**:
The built-in Word List that always holds the entire Word Bank and cannot be deleted.
_Avoid_: default list, everything

**Test Date**:
The day of the school test a Word List prepares for; informational only.
_Avoid_: deadline, expiry

## Play

**Word Game**:
An activity that draws its Words from the Active List: Vocabulary, Match, Spelling and Memory.
_Avoid_: game (alone), exercise

**Letter Activity**:
An activity built on the fixed A–Z alphabet or fixed sentences, independent of the Active List: Letters and Reading.
_Avoid_: game (alone)

**Difficulty**:
The Child's level: easy, medium, hard or expert. It sets how much help a Word Game gives (Clues, Hebrew, locked letters; on expert, Spelling is typed with no letter tiles). On All Words it also filters what Vocabulary, Match and Memory play: each level adds its Words to those of the levels below, and a Word with no level counts as easy. An Active List always plays every Word, and Spelling and the Mock Test are never filtered.
_Avoid_: level

## Progress

**Mistake**:
A wrong answer about one specific Word: a wrong pairing in Match, or the first wrong letter in a Spelling round. Recorded on the Word, not on a Word List.
_Avoid_: error, miss, wrong answer

**Tricky Word**:
A Word with a Mistake that has not since been answered correctly twice in a row.
_Avoid_: weak word, hard word, mistake word

**Tricky Practice**:
Playing Word Games on only the Tricky Words of the Active List; a choice the Child can make, besides picking the Active List when it isn't a Locked List.
_Avoid_: review mode, practise mistakes

**Mock Test**:
One pass over every Word in the Active List, in random order and with no help: the Child sees the Hebrew and Clue and spells the English. Wrong answers count as Mistakes.
_Avoid_: quiz, exam, test mode

**Mock Test Result**:
The score and date of one Mock Test on a Word List, with the Words that were wrong. Each Word List keeps its newest 20 as its Mock Test history; the latest is the one Settings shows.
_Avoid_: grade, report

**Daily Activity**:
The Child's tally of one local day on the Child Device: answers and correct answers per Difficulty level (every recorded answer in Match, Spelling and the Mock Test, right or wrong), and rounds played per game (a new letter opened in a visit to Letters, a card turned, a sentence answered, a Memory game, a Match round, a Spelling Word, a Mock Test), and Mistakes per Word (by its lowercased English, at most 40 Words a day). The device always sends the day's whole totals; the newest 90 days are kept and only a Parent sees them. A Guest Device and a Parent Device record none.
_Avoid_: stats, usage, log

**Problem Word**:
One of the 10 Words with the most Mistakes summed over the last 30 days of Daily Activity, Tricky now or not. Shown on the Progress page; a Word renamed or deleted since shows under the key its Mistakes were counted by until they age out.
_Avoid_: hard word, weak word
