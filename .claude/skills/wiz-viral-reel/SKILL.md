---
name: wiz-viral-reel
description: Research what is working on Instagram Reels in Wiz's niche (faceless, animated philosophy and thought-experiment explainers), rank reels by how far each beat its own account, break the top ones down component by component from screen recordings, and turn the findings into concrete changes to the next Wisdom, Abridged episode. Use when the user says "what's working", "find viral reels", "break down this reel", "research the niche", "update the swipe file", or before planning a new batch of episodes.
---

# wiz-viral-reel

Research that feeds production. It reads Instagram the way a person does and
hands back decisions for the next episode, not a mood board. Run the research
monthly; run a single breakdown whenever the person sends a reel worth studying.

It builds on `ig-viral` (ranking and hook formulas) and `ig-reel` (hook scores).
Paths below are relative to this skill's folder.

## Rules (not negotiable)

- **Instagram only.** Wiz lives on Instagram. YouTube Shorts numbers are not
  evidence for this skill; don't mix them in.
- **No login, no password, no scraping service.** Instagram shows reel view
  counts only to logged-in people, so the person collects them on their own
  phone. Do not route around that with a third-party Instagram data API unless
  the person explicitly chooses it for that run, and say in the report which
  source the numbers came from.
- **Reading, not crawling.** About 10 accounts, 12 reels each.
- **Copy the formula, never the video.** Shape, length, rhythm, hook grammar.
  Not their script, voice, characters, art or music. Attribute every row.
- **Nothing is posted, followed, liked or messaged.**

## Step 1: the account list

Start from `references/accounts.md`. Add anything the person saved. Send them the
list with the collection instructions from Step 2, and nothing else to do.

## Step 2: the person collects (about 2 minutes per account)

Ask them to paste this, one block per account, into the chat or a Drive doc:

```
@handle 137K
1.2M 45K 38K 51K 300K 40K 42K 39K 61K 35K 44K 48K
TOP 1.2M <reel link> | <first line, spoken or on screen, word for word>
TOP 300K <reel link> | <first line>
NORMAL 45K <reel link> | <first line>
```

- line 2 = views of the last 12 reels on the profile's Reels tab, newest first,
  skipping pinned ones (pinned reels are old hits and distort the median)
- the two biggest get TOP lines; one ordinary reel gets a NORMAL line, so the
  ranking can compare winners with the account's normal day

Then ask for **screen recordings** of the 3-5 reels that come out on top after
Step 3 (full length, sound on), dropped into Drive `02 Templates & Tools /
Research / Recordings`. The person records them on their own phone; you never
download from Instagram.

## Step 3: rank

```bash
python3 scripts/collect.py pasted.txt --outdir ~/.claude/instagram
python3 <ig-viral>/swipe.py ~/.claude/instagram/swipe.tsv --out ~/.claude/instagram/swipe.md
```

`collect.py` writes `outliers.md` (every reel, views over its own account's
median: 3x and up is a signal, under 1.5x is noise) and `swipe.tsv` (the rows
with hooks). `swipe.py` names each hook's formula and compares top vs bottom.
`<ig-viral>` is the installed ig-viral skill folder (find it with
`find / -path '*ig-viral/swipe.py' 2>/dev/null | head -1`).

## Step 4: break down the top 3-5

For each recording:

```bash
python3 scripts/breakdown.py rec.mp4 --out ~/.claude/instagram/breakdowns/<handle>_<n> --crop-ui
```

It measures length, cuts and shot lengths, whether the first frame moves,
pauses, loudness spikes (sound-effect hits), and words per minute and the hook
when there is a transcript (`--transcript words.txt`, or faster-whisper if its
model can download). It writes `contact.png` (first frame, 1 s, 2 s, 3 s, then
the middle of every shot) and `card.md`, the component card with the measured
fields filled in.

Then **look at `contact.png` and the frames** and fill in the judged fields of
`card.md` (`references/component-card.md` lists all 15): visual style, captions,
structure beats with timestamps, payoff, ending, why it held, copyable or not.
Say "not measured" rather than guess.

## Step 5: report (three things, then the sample size)

1. Which hook formulas over-index in the top third, with counts.
2. What the top reels share structurally that the bottom ones don't: hook
   length, first-frame motion, median shot length, wpm, where the payoff lands,
   ending type. Use the measured numbers.
3. The unclassified hooks, read by hand: a new shape is the most valuable find.

State the sample in plain words ("31 reels across 9 accounts, 6 above 3x:
enough to act on two findings, not five"). Under ~25 reels or ~3 signals, say
the evidence is thin.

## Step 6: turn it into the next episodes

Set each finding against `references/wiz-baseline.md` (say "they do X, we do Y"),
then use `references/wiz-translation.md`. For the next 2-3 episodes in the Content
Schedule, hand back:

- 3 hook lines per episode in the winning shapes, scored with ig-reel's
  `hookscore.py`, best first. A line Arthur could say tomorrow, not "make one
  like theirs".
- the shot count and shot lengths to plan for
- the one or two production changes to test this episode, and the metric that
  will show whether they worked (3-second hold, average watch time, saves)

Write the swipe file to `~/.claude/instagram/swipe.md` and copy the report, the
cards and `outliers.md` to Drive `02 Templates & Tools / Research / <YYYY-MM>`.
Log the tested change in the episode's Script & Notes doc.

## Files

- `scripts/collect.py`: paste -> `outliers.md` + `swipe.tsv`
- `scripts/breakdown.py`: recording -> measurements, contact sheet, card
- `references/accounts.md`: who to study, and why
- `references/component-card.md`: the 15 components
- `references/wiz-translation.md`: finding -> production change
- `references/wiz-baseline.md`: our own episodes measured the same way; compare every card against it
