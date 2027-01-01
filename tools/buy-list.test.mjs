/* The buying list (v9.99, js/buy-list.js) and its place in the Guide
 * (js/ui-buy.js), without a browser.
 *   node tools/buy-list.test.mjs */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = f => readFileSync(join(ROOT, f), "utf8");
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? "OK   " : "FAIL ") + name + (ok || !detail ? "" : " -> " + detail));
  if (!ok) failures++;
}

// The coffees sit in js/buy-*.js (v10.06), the files the page loads.
const DATA_FILES = [...read("index.html").matchAll(/src="(js\/buy-(?!list)[\w-]+\.js)/g)].map(m => m[1]);
const R = new Function(["js/grind.js", "js/recipes.js", "js/buy-list.js", ...DATA_FILES].map(read).join("\n") +
  "\nreturn { STARTER_RECIPES, RECIPE_MAP, BUY_LIST, BUY_KINDS, BUY_SHOPS, buyForRecipe, buyPer100, buyPriceText, buyDelivery, buyReadOn };")();
const { STARTER_RECIPES, RECIPE_MAP, BUY_LIST, BUY_KINDS, BUY_SHOPS, buyForRecipe, buyPer100, buyPriceText, buyDelivery, buyReadOn } = R;

/* ---------- The data ---------- */
{
  const ids = BUY_LIST.map(c => c.id);
  check("six hundred coffees to buy or more, each id once", BUY_LIST.filter(c => !c.out).length >= 600 && new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join());
  const kinds = new Set(BUY_KINDS.map(k => k.id));
  check("each coffee in a known type", BUY_LIST.every(c => kinds.has(c.kind)), BUY_LIST.filter(c => !kinds.has(c.kind)).map(c => c.id).join());
  check("every type holds a coffee", BUY_KINDS.every(k => BUY_LIST.some(c => c.kind === k.id)));
  const recipeIds = new Set(STARTER_RECIPES.map(r => r.id));
  const unknown = BUY_LIST.flatMap(c => c.recipes.filter(id => !recipeIds.has(id)).map(id => c.id + ":" + id));
  check("each advised recipe exists", unknown.length === 0, unknown.join());
  const bare = BUY_LIST.filter(c => c.verdict !== "avoid" && !c.recipes.length).map(c => c.id);
  check("each coffee worth buying names a recipe", bare.length === 0, bare.join());
  check("verdicts, beans and roasts are known values", BUY_LIST.every(c => ["pick", "ok", "risky", "avoid"].includes(c.verdict) &&
    ["yes", "seen", "likely", "ask", "no", "choose"].includes(c.beans) && (c.roast === null || (c.roast >= 0 && c.roast <= 4))));
  const crowd = BUY_LIST.filter(c => c.crowd);
  check("what the buyers say: a mark, reviews, sales, and the Shopee sheet it comes from", crowd.length >= 20 && crowd.every(c => c.crowd.length === 4 && c.crowd[0] > 0 && c.crowd[0] <= 5 && (c.crowd[2] > 0 || c.crowd[3] > 0) && c.links.some(l => /shopee\.vn/.test(l[1]))));
  check("links are https", BUY_LIST.every(c => c.links.every(([l, u]) => l && /^https:\/\//.test(u))));
  const tops = BUY_LIST.filter(c => c.top).map(c => c.top).sort((a, b) => a - b).join();
  check("the top 10 of 25 December, once each", tops === "1,2,3,4,5,6,7,8,9,10", tops);
  check("the coffee ordered on 6 December is there", BUY_LIST.some(c => c.kind === "ordered" && /Jibabu/.test(c.name)));
  check("no long dash in the list", ["js/buy-list.js", ...DATA_FILES].every(f => !/[\u2012-\u2015]/.test(read(f))));
  check("several data files, none above 1200 lines", DATA_FILES.length >= 5 && DATA_FILES.every(f => read(f).split("\n").length <= 1200),
    DATA_FILES.map(f => f + " " + read(f).split("\n").length).join(", "));
  check("each entry has a link to order", BUY_LIST.every(c => c.links.length > 0), BUY_LIST.filter(c => !c.links.length).map(c => c.id).join());
  const badSizes = BUY_LIST.filter(c => (c.sizes || []).some(s => !(s[0] >= 10 && s[0] <= 5000) || !(s[1] >= 10000 && s[1] < 2e7))).map(c => c.id);
  check("weights and prices are plausible", badSizes.length === 0, badSizes.join());
  // The ceiling is a wild civet at 9 300 000 for 250 g, read on its page.
  const far = BUY_LIST.filter(c => buyPer100(c) && (buyPer100(c) < 10000 || buyPer100(c) > 4000000)).map(c => c.id + " " + buyPer100(c));
  check("so are the prices per 100 g", far.length === 0, far.join());
  check("the coffees of v10.24 on say the day they came in", BUY_LIST.filter(c => c.added).length >= 140 && BUY_LIST.every(c => !c.added || /^2026-\d\d-\d\d$|^20(2[7-9]|3\d)-\d\d-\d\d$/.test(c.added)));
  check("each reading day is a real day, not to come", BUY_LIST.every(c => /^2026-\d\d-\d\d$/.test(buyReadOn(c)) && !isNaN(new Date(buyReadOn(c)))));
  check("in stock and sold out never together", !BUY_LIST.some(c => c.out && c.stock));
  const same = new Map();
  BUY_LIST.forEach(c => { const k = (c.roaster + "|" + c.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9|]+/g, " "); same.set(k, (same.get(k) || 0) + 1); });
  const twice = [...same].filter(([, n]) => n > 1).map(([k]) => k);
  check("no coffee twice at the same roaster", twice.length === 0, twice.join(", "));
  const shops = new Set(BUY_LIST.map(c => c.roaster));
  check("each delivery line is a roaster of the list", Object.keys(BUY_SHOPS).every(n => shops.has(n)), Object.keys(BUY_SHOPS).filter(n => !shops.has(n)).join());
}

/* ---------- On the recipes ---------- */
{
  // A card speaks for its family; a Brikka recipe also for the classic one.
  const cards = [];
  STARTER_RECIPES.forEach(r => {
    const key = r.family || r.id;
    if (cards.some(c => c.key === key)) return;
    const members = STARTER_RECIPES.filter(x => (x.family || x.id) === key);
    const ids = members.map(x => x.id);
    if (r.method === "Brikka" && !ids.includes("brikka-classique")) ids.push("brikka-classique");
    const mapId = RECIPE_MAP[r.id] ? r.id : RECIPE_MAP[r.family] ? r.family : r.method === "Brikka" ? "brikka-classique" : ids.find(id => RECIPE_MAP[id]) || r.id;
    cards.push({ key, ids, mapId, ...buyForRecipe(ids, mapId) });
  });
  const empty = cards.filter(c => !c.advised.length && !c.suits.length).map(c => c.key);
  check("every recipe card lists coffees to buy", empty.length === 0, empty.join());
  const shown = new Set(cards.flatMap(c => c.advised.concat(c.suits).map(x => x.id)));
  const missing = BUY_LIST.filter(c => c.verdict !== "avoid" && !shown.has(c.id)).map(c => c.id);
  check("every coffee worth buying shows on at least one recipe", missing.length === 0, missing.join());
  check("no coffee to avoid shows on a recipe", !BUY_LIST.some(c => c.verdict === "avoid" && shown.has(c.id)));
  const one = cards.find(c => c.key === "one-and-done");
  check("One and Done: the Cư M'gar and the Gesha are advised", ["everyhalf-cumgar", "dongphe-gesha-jibabu"].every(id => one.advised.some(x => x.id === id)));
  const brikka = cards.find(c => c.key === "brikka-classique");
  check("Brikka: the Whisky and the Sumatra are advised, picks first", ["homeroast-whisky", "blagu-sumatra"].every(id => brikka.advised.some(x => x.id === id)) &&
    brikka.advised[0].verdict === "pick");
  const tetsu = cards.find(c => c.key === "tetsu-devil");
  check("4:6: a pick that can be bought leads, the Datanla is sold out", tetsu.advised[0].verdict === "pick" && !tetsu.advised[0].out && BUY_LIST.find(c => c.id === "laviet-datanla").out === true);
  check("what is sold out comes after what can be bought", cards.every(c => [c.advised, c.suits].every(l => l.every((x, i) => !i || !l[i - 1].out || x.out))));
  check("the August list is there", ["blagu-peru-peaberry", "blagu-honduras", "greenfields-lintong", "koke-guatemala", "koke-colombia", "koke-malabar", "koke-liberica", "koke-png",
    "koke-costa-rica", "meefee-tuoi-tho", "meefee-tuoi-tho-2", "everyhalf-mdrak", "everyhalf-costa-rica", "amber-brazil"].every(id => BUY_LIST.some(c => c.id === id)));
  check("a coffee is never both advised and only suited", cards.every(c => !c.suits.some(s => c.advised.includes(s))));
}

/* ---------- Prices and delivery ---------- */
{
  check("100 g is priced on the bag closest to 250 g", buyPer100({ sizes: [[40, 70000], [250, 320000], [1000, 900000]] }) === 128000 && buyPer100({ sizes: [[40, 70000]] }) === 175000);
  check("no weight, no price per 100 g", buyPer100({ price: "320 000 ₫" }) === 0 && buyPer100({ sizes: [] }) === 0);
  check("the price in words comes from the sizes, the usual bag first", buyPriceText({ sizes: [[40, 70000], [1000, 1250000], [250, 320000]] }) === "320 000 ₫ / 250 g, 70 000 ₫ / 40 g, 1 250 000 ₫ / 1 kg");
  check("a price in words wins over the sizes", buyPriceText({ price: "sur devis", sizes: [[250, 1]] }) === "sur devis");
  check("a sheet's own delay wins over the shop's", buyDelivery({ roaster: "?", delivery: "3 jours" }).text === "3 jours" && buyDelivery({ roaster: "?" }).text === "");
}

/* ---------- In the Guide ---------- */
{
  const guide = read("js/ui-buy.js"), html = read("index.html");
  check("each recipe card carries its block", /UI\.recipeBuyBlock\(r\)/.test(read("js/ui-guide.js")));
  check("the buying guide has its zone, the old August tables are gone", html.includes('id="buy-list"') && !html.includes("<h3>Les cafés Brikka</h3>") && !html.includes("<h3>Les cafés Switch</h3>"));
  check("the list loads after the recipes, everywhere", /recipes\.js\?v=[\d.]+"><\/script>\n<script defer src="js\/buy-list\.js/.test(html) && read("sw.js").includes('"./js/buy-list.js"'));
  check("a recipe shows its best coffees first, the rest folds", /advised, rowHtml, BUY_FIRST\)/.test(guide) && /BUY_FIRST = 8;/.test(guide));
  check("the buying guide can be searched", /id="buy-search"/.test(guide) && /applyFilters\(\)/.test(guide));
  check("and filtered: recipe, roaster, roast, price, stock, whole beans, delivery, decaf, and sorted", ['"recipe"', '"roaster"', '"roast"', '"price"', '"sort"'].every(k => guide.includes("selectHtml(" + k)) &&
    ['["stock"', '["beans"', '["fast"', '["decaf"'].every(k => guide.includes(k)));
  check("a type shows its ten first, then the next ones", /KIND_FIRST = 10;/.test(guide) && /data-buy-next/.test(guide));
  check("every data file is loaded after the logic and works offline", DATA_FILES.every(f => html.indexOf('src="js/buy-list.js') < html.indexOf('src="' + f) && read("sw.js").includes('"./' + f + '"')));
  check("a name leads to the buying guide, a recipe back to its card", /data-buy="/.test(guide) && /data-buy-recipe/.test(guide) && /UI\.showRecipe\(r\.dataset\.buyRecipe\)/.test(guide));
}

/* ---------- « Cafés à acheter » (v10.17): the tags and the houses ---------- */
{
  const F = new Function(["js/grind.js", "js/recipes.js", "js/buy-list.js", ...DATA_FILES.filter(f => !f.includes("facets")), "js/buy-facets.js"].map(read).join("\n") +
    "\nreturn { BUY_LIST, BUY_FACETS, buyFacets, buyFacetsHold, buyHouses, buyLetter };")();
  const { BUY_FACETS, buyFacets, buyFacetsHold, buyHouses, buyLetter } = F;
  const none = () => Object.fromEntries(BUY_FACETS.map(g => [g.id, new Set()]));
  const keep = tags => { const c = none(); tags.forEach(t => c[t[0]].add(t[1])); return F.BUY_LIST.filter(x => buyFacetsHold(x, c)); };
  const known = Object.fromEntries(BUY_FACETS.map(g => [g.id, new Set(g.options.map(o => o[0]))]));
  check("each tag of a coffee is one the screen offers", F.BUY_LIST.every(c => BUY_FACETS.every(g => buyFacets(c)[g.id].every(t => known[g.id].has(t)))));
  check("no tag chosen: every coffee", keep([]).length === F.BUY_LIST.length);
  const decaf = keep([["caffeine", "decaf"]]), co = keep([["caffeine", "decaf"], ["origin", "colombia"]]);
  check("the decafs are the decafs, a second group narrows them", decaf.length >= 36 && co.length > 0 && co.length < decaf.length && co.every(c => decaf.includes(c)));
  check("two tags of a group add up", keep([["origin", "colombia"], ["origin", "kenya"]]).length > keep([["origin", "colombia"]]).length);
  check("the handy tags must all hold", keep([["handy", "shopee"], ["handy", "site"]].map(t => [BUY_FACETS.find(g => g.all).id, t[1]])).every(c => c.links.some(l => /shopee/.test(l[1])) && c.links.some(l => !/shopee/.test(l[1]))));
  check("Catimor is a variety, not Timor", !keep([["origin", "timor"]]).some(c => /catimor/i.test(c.process + c.name) && !/(?<!ca)timor/i.test(c.origin + c.name)));
  const houses = buyHouses(F.BUY_LIST);
  check("every coffee sits in one house, the houses in order", houses.reduce((n, h) => n + h.coffees.length, 0) === F.BUY_LIST.length && new Set(houses.map(h => h.name)).size === houses.length);
  check("the letter ignores the accents, the figures go together", buyLetter("Àla") === "A" && buyLetter("Đen") === "D" && buyLetter("1857 Coffee") === "0-9");
}
{
  const html = read("index.html"), app = read("js/app.js"), core = read("js/ui-core.js");
  check("the screen is in the main menu, wired, and offline", /rail-entry" data-screen="market"/.test(html) && html.includes('id="screen-market"') && app.includes("UI.wireMarket()") && core.includes("UI.renderMarket()") &&
    ["js/buy-facets.js", "js/ui-market.js", "css/market.css"].every(f => html.includes(f + "?v=") && read("sw.js").includes('"./' + f + '"')));
}

/* ---------- The proofs of quality (v10.32) ---------- */
{
  const A = new Function(["js/grind.js", "js/recipes.js", "js/buy-list.js", ...DATA_FILES].map(read).join("\n") +
    "\nreturn { BUY_LIST, BUY_AWARDS, BUY_CONTESTS, BUY_CONTESTS_SHORT, buyAwards, buyHouseAwards, buyAwardOf, buyOrder, buyFacets };")();
  const ids = new Map(A.BUY_LIST.map(c => [c.id, c])), houses = new Set(A.BUY_LIST.map(c => c.roaster));
  const lost = A.BUY_AWARDS.filter(a => (a.coffee ? !ids.has(a.coffee) : !houses.has(a.house)) || !!a.coffee === !!a.house);
  check("each prize names a coffee or a house of the guide, never both", A.BUY_AWARDS.length >= 40 && !lost.length, lost.map(a => a.coffee || a.house).join());
  const odd = A.BUY_AWARDS.filter(a => !A.BUY_CONTESTS[a.contest] || !A.BUY_CONTESTS_SHORT[a.contest] || !/^https:\/\//.test(a.url) || !(a.year === 0 || (a.year >= 2015 && a.year <= 2100)) ||
    !(a.rank || a.top || a.stars || a.score || ["gold", "silver", "bronze"].includes(a.medal)) || (a.score && (a.score < 80 || a.score > 100)));
  check("a known contest, a year, a place or a score, and where it was read", !odd.length, odd.map(a => a.coffee || a.house).join());
  const own = A.BUY_AWARDS.filter(a => a.coffee && !a.said && ids.get(a.coffee).links.some(l => l[1] === a.url));
  check("a prize read on the shop's own sheet says so", !own.length, own.map(a => a.coffee).join());
  check("8Ro is not 9R\u00f4: the prize of one never goes to the other", !A.BUY_AWARDS.some(a => /9R\u00f4/.test(a.house || ids.get(a.coffee).roaster)));
  const best = A.buyAwards(ids.get("pun-no1-arabica-natural-top-1-ca-phe-dac-san-v"));
  check("the best prize first: the latest year wins between two first places", best.length === 2 && best[0].year === 2025);
  check("a prized lot leads the plain coffees of its verdict, never a pick", (() => {
    const l = A.BUY_LIST.filter(c => !c.out && !c.top && c.state !== "ordered").sort(A.buyOrder), firstOk = l.findIndex(c => c.verdict === "ok");
    return l.slice(0, firstOk).every(c => c.verdict === "pick") && A.buyAwards(l[firstOk]).length > 0;
  })());
  check("the prize of a house does not make its coffees prized", !A.buyFacets(ids.get("tamba-arabica")).extra.includes("award") && A.buyFacets(ids.get("tamba-arabica")).extra.includes("laureate"));
}

/* ---------- « Cafés à acheter » redrawn (v10.23): the ways in, the coffees put aside ---------- */
{
  const F = new Function(["js/grind.js", "js/recipes.js", "js/buy-list.js", ...DATA_FILES.filter(f => !f.includes("facets")), "js/buy-facets.js"].map(read).join("\n") +
    "\nreturn { BUY_LIST, BUY_FACETS, BUY_MOODS, buyFacetsHold, buyMoodOn };")();
  const sets = tags => Object.fromEntries(F.BUY_FACETS.map(g => [g.id, new Set(tags[g.id] || [])]));
  const src = read("js/ui-market.js");
  const sorts = [...src.slice(src.indexOf("const SORTS"), src.indexOf("const HOUSE_SORTS")).matchAll(/\["(\w+)", "/g)].map(m => m[1]);
  check("each way in asks for tags and a sort the screen has", F.BUY_MOODS.every(m => sorts.includes(m.sort) &&
    Object.entries(m.tags).every(([g, ids]) => ids.every(t => F.BUY_FACETS.find(x => x.id === g).options.some(o => o[0] === t)))));
  check("each way in leads to a dozen coffees at least", F.BUY_MOODS.every(m => F.BUY_LIST.filter(c => F.buyFacetsHold(c, sets(m.tags))).length >= 12),
    F.BUY_MOODS.map(m => m.id + " " + F.BUY_LIST.filter(c => F.buyFacetsHold(c, sets(m.tags))).length).join());
  const m = F.BUY_MOODS[0];
  check("a way in is lit on its own tags and sort only", F.buyMoodOn(m, sets(m.tags), m.sort) && !F.buyMoodOn(m, sets(m.tags), "cheap") && !F.buyMoodOn(m, sets({ ...m.tags, type: ["arabica"] }), m.sort) && !F.buyMoodOn(m, sets({}), m.sort));
  check("every id of the guide can be put aside", F.BUY_LIST.every(c => /^[a-z0-9][a-z0-9-]{0,90}$/.test(c.id)), F.BUY_LIST.filter(c => !/^[a-z0-9][a-z0-9-]{0,90}$/.test(c.id)).map(c => c.id).slice(0, 5).join());
  check("the hearts are written in the synced settings", /updateSettings\(\{ buy_saved:/.test(src));
}

/* ---------- The latest cups of a coffee with a recipe (v10.17) ---------- */
{
  const cup = (id, day, more) => ({ id, coffee_id: "a", recipe: "R", date_time: "2026-12-" + day + "T08:00", score_10: 7, ...more });
  const list = [cup("1", "01"), cup("3", "03"), cup("2", "02"), cup("x", "04", { recipe: "S" }), cup("y", "05", { coffee_id: "b" }), cup("m", "06", { blend: true })];
  const UI = { $: () => null, $$: () => [], entry: {} };
  new Function("UI", "TOOLS", "DATA", "I18N", read("js/ui-recent-cups.js"))(UI, { escapeHtml: s => s, isBlend: e => !!e.blend }, { state: { extractions: list }, subscribe() {} }, { t: k => k });
  check("same coffee, same recipe, the latest first, no blend", UI.recentCupsOf("a", "R").map(e => e.id).join() === "3,2,1");
  check("nothing chosen, nothing listed", UI.recentCupsOf("", "R").length === 0 && UI.recentCupsOf("a", "").length === 0);
  const src = read("js/ui-recent-cups.js");
  check("five, then ten, then ten more", /FIRST = 5, SECOND = 10, STEP = 10;/.test(src));
  check("it follows the form, and is wired", read("js/ui-entry-aside.js").includes("UI.updateRecentCups()") && read("js/app.js").includes("UI.wireRecentCups()") && read("index.html").includes('id="recent-cups"'));
  const css = read("css/market.css");
  check("the list floats over the form: choosing moves nothing", /\.recent-cups \{ position: absolute;/.test(css) && /\.entry-head \{ position: relative; \}/.test(css));
  check("it opens from the chip beside the recipe", /class="label-row">\s*<label for="f-recipe">[^<]*<\/label>\s*<span class="rc-forecast" id="rc-forecast" hidden><\/span>\s*<button type="button" class="rc-chip" id="rc-chip"/.test(read("index.html")));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
