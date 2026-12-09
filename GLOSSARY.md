# Kiddo Learn

A learning app for Hebrew-speaking children, one Subject at a time: English and Math. A parent prepares what to practise; the children play.

## People

**Parent**:
The adult who prepares Word Lists, chooses the Active List and may lock it.
_Avoid_: admin, teacher, user

**Child**:
A learner in the Family who plays the Word Games. A Family may have several; only a Parent adds, renames or removes them. Each has their own progress, Active List, Difficulty and Grade.
_Avoid_: kid, student, player, user, profile

**Family**:
One or more Parents and their Children, sharing one Word Bank and set of Word Lists across their devices; each Child's progress is their own.
_Avoid_: account, household, group

**Parent Code**:
The secret that joins a device to a Family as a Parent Device.
_Avoid_: password, pin, admin code

**Play Code**:
The one secret, shared by the whole Family, that joins a device to it as a Play Device.
_Avoid_: Child Code, password, pin, invite

**Join Link**:
The link that joins a device with a code: the app's address, then `/join#` and the Parent Code or Play Code. A Parent Device shows it as a QR and can share it.
_Avoid_: share link, invite link

**Parent Device**:
A device joined with the Parent Code; it prepares Word Lists. A Family may have several. A Child may also play on it as the Playing Child; it then records their progress like a Play Device, and only a deliberate hold switches it back to the Parent.
_Avoid_: admin phone, parent phone

**Play Device**:
A device joined with the Play Code, used only to play; it may be shared by several Children. It records the Playing Child's progress and cannot change Word Lists.
_Avoid_: Child Device, kid phone, child phone

**Playing Child**:
The Child a Play Device, or a Parent Device a Child is playing on, is playing as now. The device remembers the last one and greets them by name when the app opens; any Child of the Family can switch to themselves by tapping their name, with no PIN.
_Avoid_: current user, active profile, logged-in child

**Guest Device**:
A device not joined to any Family; it plays All Words, plays Math at a Grade picked on the device, and keeps its progress to itself.
_Avoid_: anonymous user, offline mode

## Subjects

**Subject**:
One area of learning the app teaches, with its own activities: English or Math. Opening the app always shows the Subject picker first.
_Avoid_: topic (kept for the units inside a Subject), course, module, app

**Grade**:
A Child's school year, 1 to 6, set only by a Parent and changed by hand each year. It decides what Math plays; English ignores it. A Child without a Grade can't play Math until a Parent sets one. A Guest Device, and a Parent Device with no Playing Child, play Math at a Grade picked on the device.
_Avoid_: level, class, year, Difficulty

**Topic**:
One kind of Math practice taught in a Grade, such as splits of 10 or division with remainder. A Child plays any Topic of their Grade, in rounds of Exercises; a Grade with no Topics of its own plays those of the nearest lower Grade that has some.
_Avoid_: skill, lesson, level, unit

**Exercise**:
One Math question made up fresh by the app for a Topic, with one right answer. The first wrong try counts as wrong.
_Avoid_: question, problem, item

**Clock Lesson**:
A Math activity of Grades 1–3 (those playing Grade 1's Topics) for reading a clock every five minutes: the Child moves both hands, the minute hand in five-minute steps, and sees and hears the time. It has no right or wrong answers. The clock Topics of those Grades use the same five-minute times.
_Avoid_: clock game, clock quiz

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
The one Word List a Child's Word Games currently draw from; each Child has their own. The Parent chooses it; while it isn't a Locked List, the Child may pick another Word List (or All Words) on a Play Device, and that pick is their Active List there.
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
Each Child's own level, kept on each device the Child plays on (a Play Device, or a Parent Device while the Child plays there): easy, medium, hard or expert. It sets how much help a Word Game or Letters gives (Clues, Hebrew, locked letters; on expert, Spelling is typed with no letter tiles). In Letters, easy shows each letter's word on its card, medium hides it until the card is opened, hard also hides the emoji, and expert shuffles the letters and never shows or speaks the word. In Match, a wrong pair says the English Word on easy, medium and hard, and highlights its Hebrew after the Word's first wrong pair in a round on easy and its second on medium; expert gives no help. In Vocabulary, hard and expert show the same card, just the English Word, with its Clue and Hebrew once turned: expert differs only in the Words it plays. On All Words it also filters what Vocabulary, Match and Memory play: each level adds its Words to those of the levels below, and a Word with no level counts as easy. An Active List always plays every Word, and Spelling and the Mock Test are never filtered.
_Avoid_: level

## Progress

**Mistake**:
A wrong answer about one specific Word: a wrong pairing in Match, or the first wrong letter in a Spelling round. Recorded on the Word, not on a Word List.
_Avoid_: error, miss, wrong answer

**Tricky Word**:
A Word with a Mistake that has not since been answered correctly twice in a row. Shown as "מאתגרת" ("מילים מאתגרות" on the Tricky Practice button), never "קשה", which is a Difficulty level.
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
One Child's tally of one local day on whichever device the Child plays on (a Play Device, or a Parent Device while the Child plays there): answers and correct answers per Difficulty level (every recorded answer in Match, Spelling and the Mock Test, right or wrong), and rounds played per game (a new letter opened in a visit to Letters, a card turned, a sentence answered, a Memory game, a Match round, a Spelling Word, a Mock Test), and Mistakes per Word (by its lowercased English, at most 40 Words a day). Each device always sends its own whole totals for the day, and the server sums the devices; the newest 90 days are kept and only a Parent sees them. It covers every Subject; Math's answers are tallied apart from English's per-Difficulty ones. Each device also sends its running total of the Child's Sticker Points, which the server keeps apart, sums over the devices the same way, and never prunes: it earns Stickers. A Guest Device, and a Parent Device with no Playing Child, record none.
_Avoid_: stats, usage, log

**Problem Word**:
One of the 10 Words with the most Mistakes summed over the last 30 days of Daily Activity, Tricky now or not. Shown on the Progress page; a Word renamed or deleted since shows under the key its Mistakes were counted by until they age out.
_Avoid_: hard word, weak word

## Rewards

**Sticker**:
A picture a Child earns with Sticker Points, summed over every device they play on. Games pay Points: Math 1 per Exercise right at the first try; Spelling 3, 4 or 5 (easy, medium, hard) per Word with no wrong letter; Reading 1 per right sentence (2 on hard); Match by the finished round's success rate; the Mock Test 1 per correct Word (2 on hard) on the day's first finished run of a Word List; 1 a finished Memory game; 2 the day's first Clock Lesson visit on that device; Letters and Vocabulary cards none. Expert pays as hard. Each Sticker costs 25 Points on its Album's first page and 5 more on each later page, back to 25 in the next Album. It is revealed inside the end-of-round moment where a round ends (a Match round, a Math round, a right Spelling Word, the Mock Test end), never mid-round; one earned in a round the Child left shows on the Subject picker, English Home or the Math hub. Which Sticker comes next follows from the Child's id, so only the running total of Points is stored. One Sticker on each page of an Album is shiny. A Guest Device, and a Parent Device with no Playing Child, earn none.
_Avoid_: reward, badge, prize, coin

**Album**:
A themed book a Child's Stickers fill in order, in pages of 8: Animals, Knights & Princesses, Food, Space, Ocean, Vehicles. Each holds every Sticker of its theme once, in an order of the Child's own; a full Album opens the next, and the earlier ones stay viewable. Opened from the 📒 card on the Subject picker, English Home and the Math hub, which also shows how many Points are left to the next Sticker.
_Avoid_: collection, book, sticker book

## Guide

**Guide**:
Pandi (פנדי), the panda who helps the Child in English and Math. He floats on a side edge of the screen on the hubs (Subject picker, English Home, Math hub, Progress) and shrinks to a small tab during a round. A long press picks him up; dragged and let go, he glides to the nearer side edge at that height, and stays there on every screen of the device. His bubble holds one fixed line for the screen. On a hub and at the Mock Test end it opens by itself on the first visit in a session. After that, and always during a round, it opens on a tap. He reacts to answers in place for 2.5s: a right one makes him grow and cheer (in Math saying "כל הכבוד!"), a wrong one makes his tab tilt with "כמעט! נסו שוב". He speaks in his own recorded voice when 🔊 is tapped, on a right Math answer, and in the end-of-round moment, after whatever is being said; on a right Math answer and at a round's end only while Mute is off. He is hidden during a Mock Test and appears at its end, and has no off setting.
_Avoid_: mascot, helper, assistant, character

**Mute**:
The 🔇 in the nav bar, on every screen: while on, the app says nothing by itself (an Exercise or the Clock's time read aloud, a letter, card or Word said when it's opened, flipped, picked or spelled right, Pandi's cheer and end-of-round line). Every 🔊 still speaks when tapped. Turning it on stops what is being said. It is kept per Child on each device (one for a Guest Device, or a Parent Device with no Playing Child), and anyone holding the device can set it.
_Avoid_: sound off, silent mode
