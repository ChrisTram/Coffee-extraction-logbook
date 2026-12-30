# Buying guide: collecting more coffees

How the guide went from 200 to 2 928 coffees (v10.06 to v10.40), and how to go on.
Nothing here is served by the site (`.assetsignore` leaves `tools/` out).

## In short

```
node tools/buying-guide/next.mjs               # what to look at next, in the order that pays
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

## Good coffees first

Most shops of the country are in the guide by now: a day of searching brings a handful of new coffees. What it
lacks is knowing which are good, so start from the proofs, not from the shops.

1. **Contests.** `contests.json` holds each contest, when its results come out, what to search and the last year read.
   A new result goes in `js/buy-awards.js`: on the `coffee` when the shop says this lot is the one that won, on the
   `house` otherwise. `said: true` when only the shop says it. The winners nobody was seen selling go in `untraced`.
2. **The winners' own sites**, then the roasters that buy from them (a farm's name in a coffee's name).
3. **Prices of the picks and the prized coffees**, once a month: `next.mjs` lists the old ones.
4. **Articles that list roasters**, then each house's own site.

Only prizes given blind, on the coffee, with a published rank or medal: `contests.json` says which ones were left out
and why. A prize judged with milk is written so, and weighs less.

The name is a trap: 8Ro (Đà Lạt, contest winner, sold by Monstera) is not 9Rô. Tamba's arabica on sale is not its
winning lot, its sheet says so. A coffee named after a contest without a place (« Amazing Cup 2025 ») took part, no more.

**From a cloud session** the shops refuse `get.mjs`: the network only lets WebSearch (mode "extended") and WebFetch
through. They read most sheets one by one, not the catalogues (`products.json`), nor lists drawn by a script. Good for
contests, articles and a few dozen sheets; keep the big collections for Chris's computer. Ask WebFetch for the exact words
(« quote verbatim »): it summarises otherwise, and a summary loses the roast and the weight.

**Shopee without his computer** (29 December). WebFetch opens `shopee.vn/search?keyword=...`, `shopee.vn/shop/<id>` and
`shopee.vn/product/<shop>/<item>`, as any visitor who is not signed in. A search gives about 40 names with their price;
a sheet gives the name, the price range and « Đã bán hết », never the description, the weights nor the roast. The shops'
own sites say their stock at `<product page>.js` (Haravan and Sapo): `available`, sometimes the bags left. For the
weights, `vn.biggo.com/s/<words>/` (a price comparison) names the first variant: « 100g, Nguyên Hạt ». The tasting notes
still need his Chrome, or a screenshot from him. If Shopee starts to refuse, stop there.

Shopee asked WebFetch and Chrome for a captcha on 30 December: leave it alone then, and go through BigGo, which is public.
`vn.biggo.com/s/<words>/` gives the full title, the first weight, the price range and the `shopee.vn/product/...` link of
each offer. By kind of coffee (« cà phê liberica hạt », « fine robusta hạt ») or by shop name, two pages at a time. The
title sometimes carries the notes, the process and the roast; the sheet's text never shows. Leave out the Chinese resellers.
What stays unread is said in `why`. For a named lot (a farm, a station), other roasters' notes go in `why` too, never in
`notes`. WebFetch allows about 400 pages an hour for the whole session, subagents included: waves of three or four agents.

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
- A shop that refuses (403, captcha) is left alone. Shopee is read only when Chris asks. Two ways, below: WebFetch
  first, which needs nothing from him; his own Chrome for the full sheet, after he passed its captcha himself: one page every 10 seconds, sheets first (lists and searches count too). It came back after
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

`next.mjs` says it in order. `sites.json` lists every shop tried, by result: `todo` (found, never opened), `silent` (worth another try),
`empty` (list drawn by script, a browser may read it), `refused`, `no-shop`, `read`.
