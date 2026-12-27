# Buying guide: collecting more coffees

How the guide went from 200 to 2 647 coffees (v10.06 to v10.24), and how to go on.
Nothing here is served by the site (`.assetsignore` leaves `tools/` out).

## In short

```
node tools/buying-guide/start.mjs <folder>     # outside the repository: tools, BRIEF.md, existing.txt, sites.json
# the agents read shops and write <folder>/out/<agent>.json, one file each
node <folder>/check.mjs <folder>/out/<agent>.json
node tools/buying-guide/merge.mjs <folder>     # writes <folder>/new.json, prints what it dropped and why
node tools/buying-guide/verify.mjs <folder> 30 # opens 30 random coffees again, live
node tools/buying-guide/build.mjs <folder>/new.json
node tools/buying-guide/sites.mjs <folder>     # remembers which shops were tried
node tools/buy-list.test.mjs                   # then the other suites
```

Start from this commit's list: `build.mjs` reads `js/buy-*.js` as they are and only adds or patches.
Building the same `new.json` twice stops with "already there". `build.mjs --check` tells whether a hand
edit left the files in the shape the script writes.

## Who does what

- One agent per group of shops, each with `BRIEF.md` and its own list of shops. They never touch the repository.
- One session merges, checks and commits.
- `merge.mjs` holds the rules: house names (`CANON`), id prefixes (`PRE`), liked and sharp notes, types,
  recipes, verdicts, and the houses that never enter (`DEAD`). `words.mjs` turns Vietnamese and English
  tasting words into French; a word it does not know gives nothing, so look at `notes_text` when notes come out empty.
- By hand afterwards: the top 10 (`top`, 1 to 10, each once) and `verdict: "pick"` in `js/buy-*.js`,
  the delivery of a new shop in `BUY_SHOPS` (`js/buy-list.js`), a new type in `BUY_KINDS` and in `FILES` (`list.mjs`).

## Rules that cost time when forgotten

- Never guess: a field that was not read stays empty. A sold out new coffee is not added; a known one is marked `out`.
- A shop that refuses (403, captcha) is left alone. Shopee is read only when Chris asks, in his own Chrome, after he
  passed its captcha himself: one page every 10 seconds, sheets first (lists and searches count too). It came back after
  2 to 150 sheets, or not at all in 230: when it does, stop there, never pass or work around it, and go on with other sites. Its prices may be shown "After Voucher": say so in `why`.
- Most Shopee shops have a site of their own. Try the name as a domain (.vn, .com, .com.vn, coffee, caphe) and read that.
  The Shopee shops found and not read yet are the `shopee.vn/shop/<id>` lines, `todo`, of `sites.json`.
- Prices without VAT are said in `price`. Weights not written stay out of the price per 100 g.
- Coffees are the same when house and name match, or the page address. Two lots or two processes of a farm are two coffees.
- rosto.vn: the `#CF-...` anchor is the page, never strip it. fruzii.com writes price differences, not prices.
- A page that vanished is not proof that a coffee is gone everywhere: the entry is marked `out`, never deleted.
- Finding new shops: Google in the browser with `hl=vi&gl=vn` and `-site:shopee.vn -site:lazada.vn -site:facebook.com`
  works far better than a general web search. After about ten queries in a row it shows a captcha: stop there.
- A shop whose domain does not resolve may only be blocked by a VPN: check with 1.1.1.1 before writing it off.

## Where to look next

`sites.json` lists every shop tried, by result: `todo` (found, never opened), `silent` (worth another try),
`empty` (list drawn by script, a browser may read it), `refused`, `no-shop`, `read`.
