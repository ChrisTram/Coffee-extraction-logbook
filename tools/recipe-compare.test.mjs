/* The Guide's comparison of the Switch recipes (v9.98, js/ui-recipe-compare.js),
 * without a browser: its table against the recipes, its results, its words.
 *   node tools/recipe-compare.test.mjs */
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

const R = new Function(read("js/grind.js") + "\n" + read("js/recipes.js") + "\nreturn { STARTER_RECIPES, RECIPE_MAP };")();
const TOOLS = { escapeHtml: s => String(s) };
const average = l => l.reduce((a, b) => a + b, 0) / l.length;
const UI = { average };
new Function("UI", "TOOLS", "RECIPE_MAP", read("js/ui-recipe-compare.js"))(UI, TOOLS, R.RECIPE_MAP);
const { COMPARED, results, suited } = UI.recipeCompareMath;

/* ---------- The table against the recipes ---------- */
{
  const sw = R.STARTER_RECIPES.filter(r => r.method === "Switch").map(r => r.id).sort();
  check("every Switch recipe is compared, once", COMPARED.map(c => c.id).sort().join() === sw.join());
  check("each course starts at 0, has no gap, and ends with the valve open", COMPARED.every(c =>
    c.course[0][1] === 0 && c.course.every((s, i) => s[2] > s[1] && (i === 0 || s[1] === c.course[i - 1][2])) && c.course.at(-1)[0] === "p" && c.course.at(-1)[2] <= 240));
  const bad = COMPARED.filter(c => c.course.map(s => s[0]).join("") !== R.RECIPE_MAP[c.id].phases + (R.RECIPE_MAP[c.id].phases.endsWith("i") ? "p" : ""))
    .map(c => c.id);
  check("its phases are the map's, the final draining aside", bad.length === 0, bad.join());
  const off = COMPARED.filter(c => {
    const steps = R.STARTER_RECIPES.find(r => r.id === c.id).steps.map(s => s.t);
    return steps.length && !c.pours.every(p => steps.includes(Array.isArray(p) ? p[0] : p));
  }).map(c => c.id);
  check("each pour is at a step of the recipe", off.length === 0, off.join());
  check("three levels out of five", COMPARED.every(c => c.levels.length === 3 && c.levels.every(n => n >= 1 && n <= 5)));
}

/* ---------- The results ---------- */
{
  const row = { span: [150, 210] }, r = { name: "A" };
  const cup = (s, t, d) => ({ recipe: "A", score_10: s, total_time_s: t, date_time: d });
  const s = results(r, row, [cup(8, 240, "1"), cup(7, 250, "2"), cup(8, 1, "3"), cup("", 260, "4"), { ...cup(10, 200, "5"), recipe: "B" }]);
  check("the average of its rated cups only", s.n === 3 && Math.abs(s.avg - 23 / 3) < 1e-9);
  check("the best cup, the latest on a tie", s.best.date_time === "3");
  check("the median time, a slip of the stopwatch aside, said too long", s.time === 250 && s.drift === "long");
  check("no target, no verdict on the time", results(r, { span: null }, [cup(8, 95, "1"), cup(8, 100, "2")]).drift === "");
  check("one timed cup says no habit", results(r, row, [cup(8, 240, "1")]).time === null);
}

/* ---------- Which of his coffees ---------- */
{
  const gesha = { c: { name: "Ethiopia Gesha Jibabu Gori" }, roast: 1, processes: ["washed"] };
  const anaerobic = { c: { name: "X" }, roast: 2, processes: ["anaerobic"] };
  const rec = id => R.STARTER_RECIPES.find(r => r.id === id);
  check("a coffee the recipe names", suited(rec("boen-switch"), [gesha]).length === 1);
  check("a coffee by roast and process", suited(rec("hoffmann-1cup"), [gesha]).length === 1 && suited(rec("chronicler"), [gesha]).length === 0);
  check("an anaerobic is a fermented one", suited(rec("chronicler"), [anaerobic]).length === 1);
}

/* ---------- The words and the wiring ---------- */
{
  const fr = read("js/i18n.fr2.js"), en = read("js/i18n.en.js"), src = read("js/ui-recipe-compare.js");
  const keys = COMPARED.flatMap(c => ["how", "cup", "for", "watch"].map(x => "rc_" + c.k + "_" + x))
    .concat([...src.matchAll(/I18N\.t\("(rc_\w+[a-z])"/g)].map(m => m[1]), ["rc_lv_clarity", "rc_lv_sugar", "rc_lv_body", "rc_mode_mine", "rc_mode_all", "rc_time_long", "rc_time_short"]);
  const missing = keys.filter(k => !fr.includes("    " + k + ": {") || !en.includes("    " + k + ": "));
  check("every word in both languages", missing.length === 0, missing.join());
  const html = read("index.html");
  check("first of the Guide's recipe cards, loaded before the Guide, precached", html.indexOf('id="recipe-compare-zone"') > 0 &&
    html.indexOf('id="recipe-compare-zone"') < html.indexOf('id="recipe-map-card"') && html.indexOf('src="js/ui-recipe-compare.js') < html.indexOf('src="js/ui-guide.js') &&
    read("sw.js").includes('"./js/ui-recipe-compare.js"') && read("js/i18n.js").includes("#recipe-compare-zone,"));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
