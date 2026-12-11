# From a component card to a Wiz episode

How each finding becomes a production decision in the Wisdom, Abridged pipeline
(Higgsfield Seedream stills, Arthur narration on Eleven v4 Turbo, `make_reel.py`,
`add_sfx.py`, 1080x1920, ~60-70 s full reel, ~40 s cut). Only change one or two
things per episode, and log which, so the next audit can tell what worked.

| Finding in the outliers | What to change in a Wiz episode | Where |
|---|---|---|
| Hook shape (formula id) | Write 3 hook options in that shape for the episode's idea; score with ig-reel's hookscore.py; Arthur says the winner as the first words, no intro, no "Hi, I'm Wiz" | Script & Notes doc |
| On-screen hook text differs from the spoken one | Put a 3-6 word text card on shot 1 that states the stakes, not the topic | make_reel.py title card |
| First frame moving | Shot 1 must already be mid-motion at 0.0 s: start the Ken Burns zoom at frame 0 and start shot 1 on the first spoken word (TTS can start with silence: trim it) | make_reel.py, audio trim |
| Median shot length | Match it within 0.5 s. House default stays ~16 shots of 4 s or less; if the outliers run 2-2.5 s shots, plan 24-28 shots and budget the extra images (1.5 credits each) | shot list, credits |
| Cuts in first 3 s | If outliers cut 2+ times before 3 s, make shots 1-2 about 1.5 s each | shot list |
| Caption style | Copy the mechanics (words per card, position, highlight on the key word), in Wiz brand colours and font | make_reel.py captions |
| Voice pace (wpm while talking) | Arthur's pace is set by the script length: words = wpm x seconds / 60. For 65 s at 165 wpm write ~180 words. Cut words, don't speed the voice | script word count |
| Pauses | A 0.4-0.8 s pause right before the payoff line, nowhere else | script punctuation, audio edit |
| SFX hits | One hit per reveal or cut-to-payoff, peaks around -8 dBFS so phones keep it; never under the hook's first words | add_sfx.py |
| Music bed | If the outliers run a bed, keep it 18-24 dB under the voice | add_sfx.py |
| Structure | Map the beats onto the episode script with the same timestamps (e.g. question by 5 s, turn by 35 s, payoff by 50 s) | Script & Notes doc |
| Payoff shown visually | Spend the best image of the set on the payoff shot; Wiz reacts on the next shot | image prompts |
| Ending loop | Write the last line so it runs into the first ("...which is why stopping makes you faster." -> "Stopping makes you faster?") | script |
| CTA | One ask only, and only if the outliers ask: usually "save this" or a comment keyword | script + caption |
| Length | If outliers in the niche run 25-40 s, test the ~40 s cut as a full reel rather than only as a Trial Reel | episode plan |

Never copy: their script, their voice, their characters, their drawings, their
music track, their edit. Copy the formula and attribute it in swipe.md.
