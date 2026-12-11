# Wiz baseline: what our own reels measure

Compare every niche breakdown against these numbers, so a finding says "they do X,
we do Y", not just "they do X". Measured with `scripts/breakdown.py` on the
exported file (no `--crop-ui`). Add a row each time an episode is exported.

| Episode | Length | Shots | Median shot | Shortest–longest shot | Cuts in first 3 s | First frame | Pauses over 0.4 s | SFX hits |
|---|---|---|---|---|---|---|---|---|
| E01 The Speed Paradox (Full 68s, v7) | 67.6 s | 18 | 3.54 s | 1.9–7.5 s | 0 (first shot 5.8 s) | moving (3.7/255) | 11, all after 31 s | 19 |

## E01: what stands out before any niche data is in

- **The hook card holds for 5.8 s with no cut** (only the 22.7–30.1 s shot runs longer).
  If the niche outliers cut inside 3 s, this is the first thing to test.
- **The pauses all fall in the second half (31–63 s).** The first 30 s run with
  no breath over 0.4 s. That may be right (pace for the hook) or may read as
  rushed; the niche cards will show which.
- **19 sound-effect hits in 68 s** is about one every 3.5 s, close to one per
  shot. Check whether outliers hit every cut or only the reveals.

These are observations, not findings: they become findings only when set
against at least 3 outlier reels from the niche.

## How the tool was checked on this reel

The first version used a fixed scene-score threshold of 0.30 and found 8 shots.
Wiz's flat beige backgrounds make real cuts score 0.18–0.30, while a zoom on one
image scores 0.14–0.18. The detector now takes candidates at 0.10 or more and keeps
only those where a 16x28 blurred frame changes by 12/255 or more across the
peak (real cuts scored 16.8–37.6; the two zooms scored 3.4 and 7.4). That gives 18 shots,
matching the image changes on the contact sheet.
