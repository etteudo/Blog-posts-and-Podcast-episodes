#!/usr/bin/env python3
"""
collect.py - turn the numbers pasted from Instagram into an outlier table and
a swipe.tsv that ig-viral's swipe.py can rank.

The paste format (one block per account, typed on a phone, forgiving):

    @thinkerarchive 137K
    1.2M 45K 38K 51K 300K 40K 42K 39K 61K 35K 44K 48K
    TOP 1.2M https://www.instagram.com/reel/AAA | Imagine you could never die. Would you take it?
    TOP 300K https://www.instagram.com/reel/BBB | This paradox broke Greek philosophy
    NORMAL 45K https://www.instagram.com/reel/CCC | Here's what Plato meant by the cave

- line 1: handle and follower count
- line 2: view counts of the last ~12 reels, newest first, any separator
- hook lines: TOP or NORMAL, the views, the link (optional), "|", then the
  first spoken or on-screen line, verbatim
- pinned reels are skipped by the person collecting (they distort the median)

Numbers accept 1.2M, 45.3K, 45,300, 45300.

Usage
  python3 collect.py pasted.txt --outdir ~/.claude/instagram/
  -> outliers.md   every reel, multiple over its own account median
  -> swipe.tsv     only rows with a hook, ready for ig-viral/swipe.py
"""

import argparse
import os
import re
import statistics
import sys

NUM = re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*([kKmM]?)")


def num(tok):
    m = NUM.fullmatch(tok.strip())
    if not m:
        return None
    n = float(m.group(1).replace(",", ""))
    return int(n * {"": 1, "k": 1e3, "m": 1e6}[m.group(2).lower()])


def parse(text):
    accounts, cur = [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            parts = line.split()
            cur = {"account": parts[0], "followers": None, "views": [], "hooks": []}
            if len(parts) > 1:
                cur["followers"] = num(parts[1])
            accounts.append(cur)
            continue
        if cur is None:
            continue
        head = line.split()[0].upper()
        if head in ("TOP", "NORMAL") or "|" in line:
            left, _, hook = line.partition("|")
            toks = left.split()
            views = next((num(t) for t in toks if num(t) is not None), None)
            link = next((t for t in toks if "instagram.com" in t), "")
            kind = head if head in ("TOP", "NORMAL") else "?"
            cur["hooks"].append({"kind": kind, "views": views, "link": link,
                                 "hook": hook.strip()})
            continue
        toks = []
        for t in re.split(r"[\s;/|]+|,\s+", line):
            t = t.strip(",")
            # "22K,19K" is a list; "45,300" is one number
            toks += t.split(",") if ("," in t and re.search(r"[kKmM]", t)) else [t]
        vals = [num(t) for t in toks if t]
        vals = [v for v in vals if v is not None]
        if vals:
            cur["views"].extend(vals)
    return accounts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--outdir", default=os.path.expanduser("~/.claude/instagram"))
    a = ap.parse_args()
    accounts = parse(open(a.input, encoding="utf-8").read())
    if not accounts:
        sys.exit("nothing parsed: each block must start with @handle")
    os.makedirs(a.outdir, exist_ok=True)

    rows, warn = [], []
    for acc in accounts:
        v = acc["views"]
        if len(v) < 6:
            warn.append(f"{acc['account']}: only {len(v)} view counts, median is shaky")
        acc["median"] = int(statistics.median(v)) if v else None
        for i, x in enumerate(v, 1):
            mult = x / acc["median"] if acc["median"] else 0
            rows.append((mult, acc["account"], acc["followers"], acc["median"], x, i))
        for h in acc["hooks"]:
            if h["views"] is None:
                warn.append(f"{acc['account']}: hook line without views: {h['hook'][:40]}")

    rows.sort(reverse=True)
    out = ["# Outliers (views / that account's median of its recent reels)", "",
           "| multiple | account | followers | median | views | reel # (1 = newest) |",
           "|---|---|---|---|---|---|"]
    for mult, acc, fol, med, x, i in rows:
        flag = " **signal**" if mult >= 3 else (" noise" if mult < 1.5 else "")
        out.append(f"| {mult:.1f}x{flag} | {acc} | {fol or '?'} | {med} | {x:,} | {i} |")
    n_sig = sum(1 for r in rows if r[0] >= 3)
    out += ["", f"{len(rows)} reels, {len(accounts)} accounts, {n_sig} above 3x."]
    if warn:
        out += ["", "Warnings:"] + [f"- {w}" for w in warn]
    open(os.path.join(a.outdir, "outliers.md"), "w").write("\n".join(out) + "\n")

    tsv = ["account\tfollowers\tmedian\tviews\thook\tlink"]
    for acc in accounts:
        for h in acc["hooks"]:
            if h["views"] and h["hook"]:
                tsv.append("\t".join([acc["account"], str(acc["followers"] or ""),
                                      str(acc["median"] or ""), str(h["views"]),
                                      h["hook"].replace("\t", " "), h["link"]]))
    open(os.path.join(a.outdir, "swipe.tsv"), "w").write("\n".join(tsv) + "\n")

    print("\n".join(out[:4 + min(15, len(rows))]))
    print(f"\n... wrote {a.outdir}/outliers.md and swipe.tsv ({len(tsv) - 1} hook rows)")
    for w in warn:
        print("warning:", w, file=sys.stderr)


if __name__ == "__main__":
    main()
