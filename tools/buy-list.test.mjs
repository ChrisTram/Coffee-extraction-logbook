/* The buying list (v9.99, js/buy-list.js) and its place in the Guide
 * (js/ui-guide.js), without a browser.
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

const R = new Function(read("js/grind.js") + "\n" + read("js/recipes.js") + "\n" + read("js/buy-list.js") +
  "\nreturn { STARTER_RECIPES, RECIPE_MAP, BUY_LIST, BUY_KINDS, buyForRecipe, buyProcessTags };")();
const { STARTER_RECIPES, RECIPE_MAP, BUY_LIST, BUY_KINDS, buyForRecipe } = R;

/* ---------- The data ---------- */
{
  const ids = BUY_LIST.map(c => c.id);
  check("about a hundred coffees, each id once", ids.length >= 80 && new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join());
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
  check("links are https", BUY_LIST.every(c => c.links.every(([l, u]) => l && /^https:\/\//.test(u))));
  const tops = BUY_LIST.filter(c => c.top).map(c => c.top).sort((a, b) => a - b).join();
  check("the top 10 of 6 December, once each", tops === "1,2,3,4,5,6,7,8,9,10", tops);
  check("the coffee ordered on 6 December is there", BUY_LIST.some(c => c.kind === "ordered" && /Jibabu/.test(c.name)));
  check("no long dash in the list", !/[\u2012-\u2015]/.test(read("js/buy-list.js")));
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
  check("4:6: the Datanla leads, top 10 n°1", tetsu.advised[0].id === "laviet-datanla");
  check("what is sold out comes after what can be bought", cards.every(c => [c.advised, c.suits].every(l => l.every((x, i) => !i || !l[i - 1].out || x.out))));
  check("the August list is there", ["blagu-peru-peaberry", "blagu-honduras", "greenfields-lintong", "koke-guatemala", "koke-colombia", "koke-malabar", "koke-liberica", "koke-png",
    "koke-costa-rica", "meefee-tuoi-tho", "meefee-tuoi-tho-2", "everyhalf-mdrak", "everyhalf-costa-rica", "amber-brazil"].every(id => BUY_LIST.some(c => c.id === id)));
  check("a coffee is never both advised and only suited", cards.every(c => !c.suits.some(s => c.advised.includes(s))));
}

/* ---------- In the Guide ---------- */
{
  const guide = read("js/ui-guide.js"), html = read("index.html");
  check("each recipe card carries its block", /recipeBuyBlock\(r, group\)/.test(guide));
  check("the buying guide has its zone, the old August tables are gone", html.includes('id="buy-list"') && !html.includes("<h3>Les cafés Brikka</h3>") && !html.includes("<h3>Les cafés Switch</h3>"));
  check("the list loads after the recipes, everywhere", /recipes\.js\?v=[\d.]+"><\/script>\n<script defer src="js\/buy-list\.js/.test(html) && read("sw.js").includes('"./js/buy-list.js"'));
  check("a recipe shows its best coffees first, the rest folds", /advised\.slice\(0, BUY_FIRST\)/.test(guide) && /advised\.slice\(BUY_FIRST\)/.test(guide));
  check("the buying guide can be searched", /id="buy-search"/.test(guide) && /filterBuyList\(\)/.test(guide));
  check("a name leads to the buying guide, a recipe back to its card", /data-buy="/.test(guide) && /data-buy-recipe/.test(guide) && /showRecipe\(r\.dataset\.buyRecipe\)/.test(guide));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
