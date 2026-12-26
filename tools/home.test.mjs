/* Tests of the home group (v9.21): N1 the map of the app, L1 the home in
 * three questions, O1 the Analyses page and O6 the month in coffee.
 *
 *   node tools/home.test.mjs
 *
 * The pure parts of js/ui-home.js, js/ui-analytics.js and js/ui-story.js run
 * here on the real tools, i18n and tuning code, with a stub of the interface
 * core: the open coffees (trend, scale, which cup to brew again), the home's charts, the period and its bars, the
 * ranking, the tastes, the figures, the story of the month. Then the page,
 * the styles and the dictionaries are read for what the work promised: the
 * navigation, the draft dot, the lazy Analyses page, the calm path of every
 * movement, the two languages. boot.test.mjs runs the screens for real. */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = f => readFileSync(join(ROOT, f), "utf8");

let failures = 0;
function check(label, condition, detail) {
  if (!condition) failures += 1;
  console.log(`${condition ? "OK  " : "FAIL"} ${label}${!condition && detail ? ` -> ${detail}` : ""}`);
}

/* ---------- The real layers, and a stub of the core ---------- */

const layers = ["js/legacy-names.js", "js/tools.js", "js/grind.js", "js/recipes.js", "js/tuning.js", "js/i18n.fr.js", "js/i18n.fr2.js", "js/i18n.js"]
  .map(read).join("\n");
const fakeStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { TOOLS, TUNING, I18N, TETSU } = new Function("localStorage", "document",
  layers + "\nreturn { TOOLS, TUNING, I18N, TETSU };")(fakeStorage, { createElement: () => ({}) });

const DATA = { state: { coffees: [], extractions: [], purchases: [] } };
const UI = {
  $: () => null, $$: () => [], titleAttr: s => TOOLS.escapeHtml(s || ""), localDateKey: TOOLS.localDateKey,
  fmtDecimal: (n, dec) => Number(n.toFixed(dec)).toLocaleString("fr-FR", { maximumFractionDigits: dec }),
  average: TOOLS.average, nav: { screenName: "dashboard" }, extsWithCalcs: () => [], analyzableExts: () => [],
  animateCounter() {}, fallbacks: { dose: 15 }, caffeineOf: e => (Number(e.dose_g) || 0) * 10,
};
const fakeDocument = { visibilityState: "visible", querySelector: () => null, addEventListener() {} };
for (const f of ["js/ui-home.js", "js/ui-home-open.js", "js/ui-home-charts.js", "js/ui-bento.js", "js/ui-analytics.js", "js/ui-arrange.js", "js/ui-story.js"]) {
  new Function("UI", "DATA", "TOOLS", "I18N", "TUNING", "CHARTS", "document", "window", "localStorage", "TETSU", read(f))(
    UI, DATA, TOOLS, I18N, TUNING, {}, fakeDocument, { addEventListener() {} }, fakeStorage, TETSU);
}

// A cup, with what the pure parts read.
let seq = 0;
const cup = (day, o) => ({ id: "x" + (++seq), date_time: day + "T" + ((o && o.time) || "08:30"), coffee_id: "c1", method: "Switch",
  recipe: "", dose_g: 15, water_g: 250, grind_dial: "", temperature_c: "", heat_level: "", preheated_water: "",
  score_10: "", descriptors: "", diagnostic: "", ...o });
// A local date key, k days before `from`.
const before = (from, k) => { const d = new Date(from); d.setDate(d.getDate() - k); return TOOLS.localDateKey(d); };

/* ---------- v9.41: the open coffees ---------- */
{
  const now = new Date(2026, 9, 4, 10, 0);
  let t = UI.coffeeTrend([]);
  check("a coffee never rated has no average and no trend", t.n === 0 && t.avg === null && t.dir === null && t.last === null);
  t = UI.coffeeTrend([7, 8, 8]);
  check("under four scores, the average, the last and the best, but no trend", t.n === 3 && Math.abs(t.avg - 23 / 3) < 1e-9 && t.last === 8 && t.best === 8 && t.dir === null && t.delta === null);
  t = UI.coffeeTrend([6, 6, 8, 8]);
  check("four scores: the last two against the two before", t.window === 2 && t.delta === 2 && t.dir === "up");
  t = UI.coffeeTrend([8, 8, 8, 7, 6.5, 6.5]);
  check("from six scores on, the last three against all the ones before", t.window === 3 && Math.abs(t.delta - (20 / 3 - 8)) < 1e-9 && t.dir === "down", JSON.stringify(t));
  t = UI.coffeeTrend([7, 7.5, 7, 7.5, 7, 7.5]);
  check("within a quarter of a point, it is stable", t.dir === "flat" && Math.abs(t.delta) < 0.25);
  check("what is not a number is not a score", UI.coffeeTrend([7, "", undefined, "x", 8]).n === 3 && UI.coffeeTrend([7, "x", 8]).n === 2);

  const roll = UI.rollingMean([6, 8, 7, 9]);
  check("the rolling line is each score with the two before it", roll.length === 4 && roll[0] === 6 && roll[1] === 7 && roll[2] === 7 && roll[3] === 8);
  let s = UI.sparkScale([8, 8, 8]);
  check("a coffee that never moves sits in the middle of its chart", s.high - s.low >= 3 && Math.abs((s.high + s.low) / 2 - 8) < 1e-9, JSON.stringify(s));
  s = UI.sparkScale([5.5, 9]);
  check("half a point of air around the scores", s.low === 4.5 && s.high === 9.5);
  s = UI.sparkScale([10, 10, 9.5]);
  check("never past 10,5, and still three points tall", s.high === 10.5 && s.high - s.low >= 3);
  check("and never under zero", UI.sparkScale([0, 1]).low === 0);

  const rated = [cup("2026-10-01", { score_10: 8, method: "Brikka" }), cup("2026-10-02", { score_10: 6, method: "Switch" }),
    cup("2026-10-03", { score_10: 7, method: "Switch" })];
  const per = UI.methodAverages(rated);
  check("the average per brewer, the most used first", per.length === 2 && per[0].method === "Switch" && per[0].avg === 6.5 && per[0].n === 2 && per[1].method === "Brikka" && per[1].avg === 8);

  const cupsOf = (id, n, from, o) => Array.from({ length: n }, (_, i) => cup(before(now, from + i), { coffee_id: id, score_10: 8, recipe: "Chronicler", grind_dial: "1.5.0", ...o }));
  const recent = [...cupsOf("a", 3, 0), ...cupsOf("b", 3, 0, { score_10: 7 })];
  let b = UI.brewTarget("a", recent, recent);
  check("« Brasser » takes the winning setting: three cups of the same signature", b && b.kind === "best" && recent.some(e => e.id === b.refId && e.coffee_id === "a"), JSON.stringify(b));
  const scattered = [cup(before(now, 3), { coffee_id: "d", score_10: 8, recipe: "Tetsu 4:6", grind_dial: "1.6.0" }),
    cup(before(now, 0), { coffee_id: "d", recipe: "One and Done", grind_dial: "1.4.0" })];
  b = UI.brewTarget("d", scattered, scattered.filter(e => e.score_10 !== ""));
  check("without a winning setting, the setting of its latest cup, rated or not", b && b.kind === "last" && b.refId === scattered[1].id, JSON.stringify(b));
  check("a coffee never brewed has no cup to take a setting from", UI.brewTarget("n", recent, recent) === null);

  const row = { coffee: { id: "a", name: "Café a" }, leftover: 120, cups: 8, bag: 250, pc: 48 };
  const botched = cup(before(now, 1), { coffee_id: "a", score_10: 2 });
  const o = UI.openCoffee(row, [...recent, botched], recent);
  check("a card reads the coffee's analysable rated cups, oldest first", o.id === "a" && o.cups.length === 3 && o.total === 4 && o.trend.avg === 8 &&
    String(o.cups[0].date_time) < String(o.cups[2].date_time));
  check("and knows when the coffee was drunk last", o.latest.slice(0, 10) === before(now, 0));
  const many = cupsOf("m", 30, 0);
  check("the chart keeps the last 24 scores, the average all of them", UI.openCoffee({ ...row, coffee: { id: "m", name: "m" } }, many, many).cups.length === 24 &&
    UI.openCoffee({ ...row, coffee: { id: "m", name: "m" } }, many, many).trend.n === 30);
}

/* ---------- v9.44, v9.45: the home's charts ---------- */
{
  const now = new Date(2026, 10, 14, 10, 0); // Saturday 14 November 2026
  const mk = (k, o) => cup(before(now, k), { score_10: 8, recipe: "Brikka classique", method: "Brikka", ...o });
  const exts = [
    mk(0, { coffee_id: "a" }), mk(1, { coffee_id: "a", recipe: "Tetsu 4:6", method: "Switch", temperature_c: 88, score_10: 7.5 }),
    mk(1, { coffee_id: "b", time: "15:00", score_10: "" }), mk(3, { coffee_id: "b", recipe: "Tetsu 4:6", method: "Switch", temperature_c: 88, score_10: 8.5 }),
    mk(20, { coffee_id: "c", recipe: "Tetsu 4:6", method: "Switch", temperature_c: 93, score_10: 6 }),
    mk(70, { coffee_id: "old", recipe: "Ancienne", score_10: 5 }),
  ];
  const codes = UI.homeCodes(exts, ["a", "new"], now);
  check("a colour per coffee: the one drunk last first, then the open ones not brewed yet", codes.coffees.join() === "a,b,c,new", codes.coffees.join());
  check("a coffee not seen for 60 days has no colour of its own", codes.colour("old") === 0 && codes.colour("a") === 1 && codes.colour("new") === 4);
  check("a shape per recipe, the most brewed first", codes.recipes.join() === "Tetsu 4:6,Brikka classique");
  // v9.94: the Tetsu is the square, the One and Done the circle, the Emi the star, whatever their rank.
  check("v9.94: the Tetsu keeps the square, the others take the free shapes in order", codes.shape("Tetsu 4:6") === 1 && codes.shape("Brikka classique") === 2,
    codes.shape("Tetsu 4:6") + "/" + codes.shape("Brikka classique"));
  {
    const pins = UI.homeCodes([0, 1, 2, 3].map(k => mk(k, { coffee_id: "a", recipe: "Brikka classique" }))
      .concat([mk(1, { coffee_id: "a", recipe: "One and Done (Lance Hedrick)" }), mk(2, { coffee_id: "a", recipe: "Emi Fukahori (MAME)" }),
        mk(3, { coffee_id: "a", recipe: "Emi Fukahori (MAME)" }), mk(4, { coffee_id: "a", recipe: "Hoffmann" })]), [], now);
    check("the One and Done is the circle, the Emi the star, the most brewed takes the first free shape",
      pins.shape("One and Done (Lance Hedrick)") === 0 && pins.shape("Emi Fukahori (MAME)") === 7 && pins.shape("Brikka classique") === 2 && pins.shape("Hoffmann") === 3,
      ["One and Done (Lance Hedrick)", "Emi Fukahori (MAME)", "Brikka classique", "Hoffmann"].map(r => pins.shape(r)).join());
  }
  check("a recipe not brewed for 60 days has no shape of its own", codes.shape("Ancienne") === -1);
  const six = UI.homeCodes(["a", "b", "c", "d", "e", "f"].map((id, i) => mk(i, { coffee_id: id })), [], now);
  check("five colours, a sixth coffee is grey", six.colour("e") === 5 && six.colour("f") === 0);

  const days = UI.lastDays(exts, exts, now);
  check("30 days, today last", days.length === 30 && days[29].key === TOOLS.localDateKey(now) && days[0].key === before(now, 29));
  check("each day holds its cups in the order they were drunk", days[28].cups.length === 2 && days[28].cups[0].coffee_id === "a" && days[28].cups[1].coffee_id === "b");
  check("the day's average is over its rated cups only", days[28].mean === 7.5 && days[28].rated === 1 && days[29].mean === 8 && days[27].mean === null);
  check("a cup of 20 days ago is in them, one of 70 days ago is not", days[9].cups.length === 1 && days[9].cups[0].coffee_id === "c" &&
    days.every(d => d.cups.every(e => e.coffee_id !== "old")));
  const failedOut = UI.lastDays(exts, exts.filter(e => e.coffee_id !== "a"), now);
  check("a cup that is not analysable shows, but leaves the average", failedOut[29].cups.length === 1 && failedOut[29].mean === null);

  /* v10.02: the period and the choice of the coffees and the recipes. */
  {
    const r30 = UI.daysRange("30", null, exts, now), all = UI.daysRange("all", null, exts, now), today = TOOLS.localDateKey(now);
    const first = exts.map(e => e.date_time.slice(0, 10)).sort()[0];
    check("30 days end today; the whole logbook starts on its first cup", r30.n === 30 && r30.to === today && r30.from === before(now, 29) && all.from === first && all.to === today);
    check("the days of a range are its own", UI.lastDays(exts, exts, all.end, all.n)[0].key === first && UI.lastDays(exts, exts, all.end, all.n).length === all.n);
    const d = UI.daysRange("dates", { from: before(now, 3), to: before(now, 10) }, exts, now);
    check("two dates the wrong way round are put back in order", d.from === before(now, 10) && d.to === before(now, 3) && d.n === 8);
    const wide = UI.daysRange("dates", { from: "2001-01-01", to: "2099-01-01" }, exts, now);
    check("two dates never leave the logbook", wide.from === first && wide.to === today);
    const out = UI.daysRange("dates", { from: "2001-01-01", to: "2001-02-01" }, exts, now);
    check("dates before the first cup give a day, not a negative period", out.n === 1);
    let p = { only: false, ids: [] };
    check("nothing chosen: everything shows, a coffee to come too", UI.picked(p, "a") && UI.picked(p, "new"));
    p = UI.flipPick(p, "a");
    check("a chip unticked hides its coffee only, and comes back", !UI.picked(p, "a") && UI.picked(p, "b") && UI.picked(UI.flipPick(p, "a"), "a"));
    p = UI.flipPick({ only: true, ids: [] }, "b");
    check("after « Aucun », only what is ticked shows, whatever comes later", UI.picked(p, "b") && !UI.picked(p, "a") && !UI.picked(p, "new"));
    const opt = UI.daysOptions(exts, codes);
    check("the chips: the coffees of the codes first, then the old ones, with their cups", opt.coffees[0].id === codes.coffees.find(id => exts.some(e => e.coffee_id === id)) &&
      opt.coffees.some(o => o.id === "old") && opt.coffees.reduce((s, o) => s + o.n, 0) === exts.filter(e => e.coffee_id).length);
    const lent = UI.lentCodes(codes, ["old", "a"], ["Ancienne"]);
    check("an old coffee and an old recipe chosen take a free colour and a free shape, the others keep theirs",
      lent.colour("old") > 0 && lent.colour("old") !== lent.colour("a") && lent.colour("a") === codes.colour("a") && lent.shape("Ancienne") >= 0);
    const months = UI.lastDays([], [], new Date(2026, 11, 23), 120), lab = UI.axisLabels(months);
    check("over months: the first of each month and the Mondays away from it, the first label says its month", lab.filter(l => l === "month").length >= 4 && lab.find(Boolean) === "month" &&
      lab.every((l, i) => l !== "day" || months[i].date.getDay() === 1) && lab.every((l, i) => !l || !lab.slice(i + 1, i + 5).some(Boolean)));
    const src = read("js/ui-home-charts.js");
    check("the demo does not write its choice over Chris's", src.includes("if (daysDemo) return;") && src.includes("demo ? null : JSON.parse(localStorage.getItem(DAYS_KEY)"));
    check("a date being typed keeps its field", src.includes("drawDays(true)") && src.includes('if (typing) written.set(part("period"), p.period);'));
  }

  check("v10.03: on an open coffee's card, the two buttons are one group that wraps under the facts, never over them",
    read("js/ui-home-open.js").includes('<span class="ho-acts">') && /\.ho-foot \{ grid-area: foot; flex-wrap: wrap; \}/.test(read("css/home.css")) && /\.ho-facts \{ display: grid;[^}]*flex: none; \}/.test(read("css/home.css")));

  check("a cup alone stands in the middle of its day", Math.abs(UI.cupX(0, 0, 1, 15) - 0.5 / 15) < 1e-9);
  const xs = [0, 1, 2].map(j => UI.cupX(4, j, 3, 15));
  check("several cups of a day stand side by side, inside the day's column", xs[0] < xs[1] && xs[1] < xs[2] && xs[0] > 4 / 15 && xs[2] < 5 / 15 &&
    Math.abs(xs[1] - 4.5 / 15) < 1e-9);
  check("the score scale runs to 10, from a point under the lowest score, four points tall at least", UI.scoreScale([8, 9]).low === 6 && UI.scoreScale([8, 9]).high === 10 &&
    UI.scoreScale([4.5, 9]).low === 3 && UI.scoreScale([]).low === 5);

  const m = UI.recipeMatrix(exts.filter(e => e.score_10 !== ""), ["a", "b"], ["Tetsu 4:6", "Brikka classique", "Jamais"]);
  check("the matrix: a row per recipe that has a cup, a column per coffee", m.length === 2 && m[0].recipe === "Tetsu 4:6" && m[0].cells.length === 2);
  check("a cell is the average and the count, or nothing", m[0].cells[0].avg === 7.5 && m[0].cells[0].n === 1 && m[1].cells[1] === null);
  check("the best recipe of a coffee is flagged, when it has two to compare", m[1].cells[0].best === true && m[0].cells[0].best === false && m[0].cells[1].best === false);

  // v9.57: the matrix reads the whole logbook, and has margins.
  {
    const codes = { coffees: ["new", "open"], recipes: ["R1"] };
    const cup = (coffee, recipe, day, score) => ({ coffee_id: coffee, recipe: recipe, date_time: "2026-" + day + "T08:00", score_10: score });
    const all = [cup("new", "R1", "11-20", 8), cup("new", "R1", "11-21", 7), cup("old1", "R2", "08-01", 6), cup("old2", "R3", "09-01", 9), cup("old2", "R2", "09-02", 7),
      cup("old3", "R1", "07-01", ""), cup("", "R1", "06-01", 5)];
    const axes = UI.matrixAxes(all, codes);
    check("the coffees of the last 60 days and the open ones first, then every coffee with a rated cup, the one drunk last first",
      axes.coffees.join() === "new,open,old2,old1" && axes.recent === 2, axes.coffees.join());
    check("the recipes of the last 60 days first, then every other one, the most brewed first", axes.recipes.join() === "R1,R2,R3", axes.recipes.join());
    const rows = UI.recipeMatrix(all.filter(e => axes.coffees.includes(e.coffee_id)), axes.coffees, axes.recipes);
    check("an old coffee and an old recipe have their cells", rows.length === 3 && rows[1].recipe === "R2" && rows[1].cells[3].avg === 6 && rows[2].cells[2].avg === 9);
    const t = UI.matrixTotals(all, axes.coffees, rows);
    check("the margin of a recipe: its average over every coffee shown", t.rows[0].avg === 7.5 && t.rows[0].n === 2 && t.rows[1].avg === 6.5 && t.rows[1].n === 2);
    check("the margin of a coffee: its average over every recipe; none without a rated cup", t.cols[2].avg === 8 && t.cols[2].n === 2 && t.cols[1] === null);
    check("the corner: everything shown, a cup without a coffee left out", t.all.n === 5 && Math.abs(t.all.avg - 7.4) < 1e-9, JSON.stringify(t.all));
    const src = read("js/ui-home-charts.js"), css = read("css/home.css");
    check("no more four coffees and six recipes", /const MATRIX_COFFEES = 14, MATRIX_RECIPES = 16;/.test(src) && src.includes("matrixAxes(brewed, codes)"));
    // v9.64: the filter. A coffee or a recipe unticked leaves the matrix, its margins follow.
    const full = UI.matrixShown(axes, null);
    check("nothing hidden: every coffee and every recipe, none counted as hidden",
      full.coffees.join() === axes.coffees.join() && full.recipes.join() === axes.recipes.join() && full.hiddenCoffees === 0 && full.hiddenRecipes === 0);
    const some = UI.matrixShown(axes, { coffees: ["old1", "gone"], recipes: ["R3"] });
    check("a coffee and a recipe unticked leave, the others keep their order", some.coffees.join() === "new,open,old2" && some.recipes.join() === "R1,R2", some.coffees.join() + " | " + some.recipes.join());
    check("what is hidden is counted, a name no longer in the logbook is not", some.hiddenCoffees === 1 && some.hiddenRecipes === 1);
    const kept = UI.recipeMatrix(all.filter(e => some.coffees.includes(e.coffee_id)), some.coffees, some.recipes);
    const tk = UI.matrixTotals(all, some.coffees, kept);
    check("the margins count only what is shown", kept.length === 2 && tk.all.n === 3 && tk.rows[1].n === 1 && tk.rows[1].avg === 7 && tk.cols[2].n === 1, JSON.stringify(tk));
    check("the choice stays on the device, under an English key", src.includes('const HIDDEN_KEY = "home-matrix-hidden";') && src.includes("localStorage.setItem(HIDDEN_KEY"));
    check("a button in the card's head opens the chips, pressed when shown", src.includes("data-pick-toggle aria-expanded=") && src.includes('class="hm-chip" aria-pressed="') &&
      src.includes("data-pick-coffee") && src.includes("data-pick-recipe") && src.includes("data-pick-open") && src.includes("data-pick-all"));
    check("everything unticked: the card stays, with its chips", src.includes('if (empty) return head + \'<p class="hc-none">\'') && src.includes('(pickOpen || forced ? "" : " hidden")'));
    check("the card keeps its width while the chips are open", src.includes('if (layout && !pickOpen) layout.classList.toggle("matrix-wide"'));
    check("the chips are styled, a finger's size on a phone", css.includes(".hm-pick[hidden] { display: none; }") && css.includes('.hm-chip[aria-pressed="false"]') &&
      css.includes("@media (pointer: coarse) { .hm-pick-btn, .hm-chip { min-height: 38px; }"));
    // v9.65: one water at a time, the first one at each opening.
    {
      const w = (id, water) => ({ id: id, water_name: water });
      const list = [w(1, "Aquafina"), w(2, "LaVie"), w(3, ""), w(4, undefined), w(5, "Volvic")];
      check("the cups of one water; a cup that names none counts with the first water", UI.cupsOfWater(list, "Aquafina").map(e => e.id).join() === "1,3,4" &&
        UI.cupsOfWater(list, "LaVie").map(e => e.id).join() === "2" && UI.cupsOfWater(list, "Volvic").length === 1 && UI.cupsOfWater(list, "Evian").length === 0);
      check("the matrix reads the cups of the chosen water only, the first water unless a chip chose another",
        src.includes("const chosen = names.includes(pickWater) ? pickWater : TOOLS.WATERS[0];") && src.includes("const brewed = cupsOfWater(o.analyzable, chosen);") &&
        src.includes("matrixTotals(kept, coffees, rows, measure)") && src.includes("const kept = hv.size ? brewed.filter(") && !/matrixTotals\(o\.analyzable/.test(src));
      check("the water is a single choice, one chip per water with its cups", src.includes('role="radiogroup"') && src.includes('role="radio" aria-checked="') && src.includes("data-pick-water") &&
        src.includes('(!w.n && w.name !== waters.chosen ? " disabled" : "")'));
      check("the water chosen is not kept: each opening starts on the first water", src.includes('let pickWater = "";') && !/localStorage\.setItem\([^)]*[wW]ater/.test(src) &&
        src.includes('if (attr !== "data-pick-toggle" && attr !== "data-pick-water") writeHidden(next);'));
      check("the button's tooltip says the water and the cups set aside, the button lights up on another water", src.includes('I18N.t("hc_matrix_sub_water", { w: chosen, n: aside, s: plural(aside) })') &&
        src.includes("const filtered = nHidden > 0 || chosen !== TOOLS.WATERS[0];"));
      check("a coffee brewed with another water only has no column", src.includes("(here.has(id) || !known.has(id))"));
      check("the waters are plain chips, not struck", css.includes('.hm-chip.hm-water[aria-checked="false"] { border: 1px solid var(--lines); background: none; color: var(--text); }') &&
        css.includes(".hm-chip.hm-water:disabled { opacity: 0.45; cursor: default; }"));
      const fr = read("js/i18n.fr2.js"), en = read("js/i18n.en.js");
      check("the water choice speaks both languages", ["hc_pick_water", "hc_pick_water_title", "hc_matrix_sub_water"].every(k => fr.includes("    " + k + ": {") && en.includes("    " + k + ": \"")));
    }
    {
      const fr = read("js/i18n.fr2.js"), en = read("js/i18n.en.js");
      check("the filter speaks both languages", ["hc_pick_btn", "hc_pick_aria", "hc_pick_hidden", "hc_pick_open_only", "hc_pick_all", "hc_pick_none",
        "hc_matrix_shown_coffees", "hc_matrix_shown_recipes", "hc_matrix_shown"].every(k => fr.includes("    " + k + ": {") && en.includes("    " + k + ": \"")));
    }
    // v9.66: the measure. Average, best cup or the three latest; no subtitle any more.
    {
      const c = (coffee, recipe, day, score) => ({ coffee_id: coffee, recipe: recipe, date_time: "2026-11-" + day + "T08:00", score_10: score });
      const list = [c("a", "R1", "05", 9), c("a", "R1", "01", 5), c("a", "R1", "03", 6), c("a", "R1", "04", 7), c("a", "R1", "02", 8), c("a", "R2", "06", 7), c("b", "R2", "07", 6)];
      const five = list.slice(0, 5);
      check("a cell's figure: the average by default, and for a measure nobody knows", UI.measured(five) === 7 && UI.measured(five, "avg") === 7 && UI.measured(five, "median") === 7);
      check("the best cup of the cell", UI.measured(five, "best") === 9);
      check("the three latest cups by date, whatever their order in the logbook", Math.abs(UI.measured(five, "last") - 22 / 3) < 1e-9 && UI.measured(five.slice(0, 2), "last") === 7);
      const avg = UI.recipeMatrix(list, ["a", "b"], ["R1", "R2"]);
      const best = UI.recipeMatrix(list, ["a", "b"], ["R1", "R2"], "best");
      const last = UI.recipeMatrix(list, ["a", "b"], ["R1", "R2"], "last");
      check("the matrix takes the measure: the figure changes, the count of cups does not", avg[0].cells[0].avg === 7 && best[0].cells[0].avg === 9 &&
        Math.abs(last[0].cells[0].avg - 22 / 3) < 1e-9 && [avg, best, last].every(m => m[0].cells[0].n === 5 && m[1].cells[1].n === 1));
      check("the ring follows the measure: a tie on the average, a winner on the best cup", avg[0].cells[0].best === true && avg[1].cells[0].best === true &&
        best[0].cells[0].best === true && best[1].cells[0].best === false);
      const tb = UI.matrixTotals(list, ["a", "b"], best, "best"), tl = UI.matrixTotals(list, ["a", "b"], last, "last");
      check("the margins take the measure too", tb.rows[0].avg === 9 && tb.cols[1].avg === 6 && tb.all.avg === 9 && tb.all.n === 7 &&
        Math.abs(tl.all.avg - 22 / 3) < 1e-9 && tl.rows[1].avg === 6.5 && tl.rows[1].n === 2, JSON.stringify([tb, tl]));
      const vb = UI.variantRows(vcups(), ["a"], "Tetsu 4:6", "best");
      check("and the options of the Tetsu 4:6", vb[0].cells[0].avg === 8 && vb[0].cells[0].n === 2);
      check("three positions in the card, one checked, the choice kept on the device", src.includes('const MEASURES = ["avg", "best", "last"], LAST_CUPS = 3;') &&
        src.includes('<div class="hm-measure" role="radiogroup"') && src.includes('role="radio" aria-checked="\' + (m === measure ? "true" : "false")') &&
        src.includes('const MEASURE_KEY = "home-matrix-measure";') && src.includes("localStorage.setItem(MEASURE_KEY, measureMemo)") &&
        src.includes("if (measureClick(matrix, ev.target) || pickClick(matrix, ev.target)) return;"));
      check("the cells, the options, the margins and the tooltips read the measure", src.includes("coffees, shown.recipes, measure).slice(0, MATRIX_RECIPES)") &&
        src.includes("matrixTotals(kept, coffees, rows, measure)") && src.includes("variantRows(cups, coffees, row.recipe, measure)") &&
        src.includes('I18N.t(tipKey("hc_cell_title")') && src.includes('I18N.t(tipKey("hc_total_title")'));
      const matrix = src.slice(src.indexOf("function matrixHtml("), src.indexOf("// ---------- The bags, until when"));
      check("no subtitle on the matrix any more (Chris: it takes room for nothing)", !matrix.includes("hc-sub") && !src.includes('"hc_matrix_sub"') && !src.includes("hc_matrix_sub_some"));
      const fr = read("js/i18n.fr2.js"), en = read("js/i18n.en.js");
      check("the subtitle's words left both dictionaries", ["hc_matrix_sub", "hc_matrix_sub_some"].every(k => !fr.includes("    " + k + ": {") && !en.includes("    " + k + ": \"")));
      check("the measure speaks both languages", ["hc_measure", "hc_measure_avg", "hc_measure_best", "hc_measure_last", "hc_measure_avg_title", "hc_measure_best_title", "hc_measure_last_title",
        "hc_cell_title_best", "hc_cell_title_last", "hc_total_title_best", "hc_total_title_last"].every(k => fr.includes("    " + k + ": {") && en.includes("    " + k + ": \"")));
      check("the switch is styled, a finger's size on a phone", css.includes('.hm-measure button[aria-checked="true"]') && css.includes("@media (pointer: coarse) { .hm-measure button { min-height: 38px;"));
    }
    check("a narrow card slides sideways, the recipes' names in place", css.includes(".hm-scroll { overflow-x: auto;") && /.hm-corner, .hm-row { position: sticky; left:/.test(css));
    check("with many coffees the matrix takes half of a wide home", src.includes('classList.toggle("matrix-wide"') && css.includes(".home-layout.matrix-wide { grid-template-columns: minmax(0, 1fr) minmax(280px, 1fr); }"));
    check("the latest cups keep six, more wait hidden for the gap beside the matrix", /const LATEST_MORE = 8;/.test(read("js/ui-last-cup.js")) &&
      read("js/ui-dashboard.js").includes('(i >= LATEST_SHOWN ? " hidden" : "")') && css.includes("tr.last-clickable[hidden] { display: none; }") && src.includes("function fitLatest()"));
  }

  // v9.55: the Tetsu 4:6 split by its options, only those used.
  function vcups() {
    return [
      { coffee_id: "a", recipe: "Tetsu 4:6", recipe_variant: "sweet-heavy", score_10: 8, water_g: 225, date_time: "2026-11-01T08:00" },
      { coffee_id: "a", recipe: "Tetsu 4:6", recipe_variant: "sweet-heavy", score_10: 7, water_g: 225, date_time: "2026-11-02T08:00" },
    ];
  }
  const vc = [
    { coffee_id: "a", recipe: "Tetsu 4:6", recipe_variant: "sweet-heavy", score_10: 8, water_g: 225 },
    { coffee_id: "a", recipe: "Tetsu 4:6", recipe_variant: "sweet-heavy", score_10: 7, water_g: 225 },
    { coffee_id: "a", recipe: "Tetsu 4:6", recipe_variant: "bright-light", score_10: 9, water_g: 225 },
    { coffee_id: "b", recipe: "Tetsu 4:6", recipe_variant: "", score_10: 6, water_g: 225 },
    { coffee_id: "b", recipe: "Tetsu 4:6", recipe_variant: "bright-light", score_10: "" },
    { coffee_id: "b", recipe: "Brikka classique", score_10: 9 },
    { coffee_id: "z", recipe: "Tetsu 4:6", recipe_variant: "balanced-medium", score_10: 9 },
  ];
  const vr = UI.variantRows(vc, ["a", "b"], "Tetsu 4:6");
  check("the options used, the most brewed first; no options counts as the default; other coffees, other recipes, unrated cups out",
    vr.map(r => r.code + ":" + r.n).join() === "sweet-heavy:3,bright-light:1", JSON.stringify(vr.map(r => [r.code, r.n])));
  check("an option's cells are its average and count per coffee, the best of a coffee flagged",
    vr[0].cells[0].avg === 7.5 && vr[0].cells[0].n === 2 && vr[0].cells[1].avg === 6 && vr[1].cells[1] === null &&
    vr[1].cells[0].best === true && vr[0].cells[0].best === false && vr[0].cells[1].best === false);

  /* v9.76: a family of recipes is one row, split back by the recipe of each
     cup, as the 4:6 by its options. */
  UI.recipeGroupOf = n => n.replace(/\s*\([^()]*\)\s*$/, "");
  const fc = [
    { coffee_id: "a", recipe: "Le Costaud (Bloom)", score_10: 6 },
    { coffee_id: "a", recipe: "Le Costaud (Immersion)", score_10: 8 },
    { coffee_id: "a", recipe: "Le Costaud (Immersion)", score_10: 7 },
    { coffee_id: "b", recipe: "Le Costaud (Bloom)", score_10: 9 },
  ];
  const fm = UI.recipeMatrix(fc, ["a", "b"], ["Le Costaud"]);
  const fr = UI.variantRows(fc, ["a", "b"], "Le Costaud", undefined, true);
  /* v9.88: the filter offers each sub-variant of a recipe brewed in two of
     them, the family's head too (its plain cups); a plain recipe offers none. */
  const fam = [...fc, { coffee_id: "a", recipe: "Le Costaud", score_10: 5 }, { coffee_id: "a", recipe: "Plain", score_10: 7 }, { coffee_id: "a", recipe: "Plain", score_10: "" }];
  const fams = UI.familiesOf(fam);
  const choices = UI.variantChoices(fam, ["Le Costaud", "Plain"], fams);
  check("v9.88: a family's sub-variants are offered, its head's plain cups included, with their rated cups",
    fams.has("Le Costaud") && !fams.has("Plain") && !choices.Plain &&
    choices["Le Costaud"].map(v => v.key + ":" + v.n).sort().join() === "f:Le Costaud (Bloom):2,f:Le Costaud (Immersion):2,f:Le Costaud:1", JSON.stringify(choices));
  check("each cup knows the key it is hidden by", UI.variantKey(fam[0], fams) === "f:Le Costaud (Bloom)" && UI.variantKey(fam[4], fams) === "f:Le Costaud" && UI.variantKey(fam[5], fams) === "");
  delete UI.recipeGroupOf;
  const src88 = read("js/ui-home-charts.js");
  check("an unticked sub-variant's cups leave the cells and the margins; a shortcut hides those of a single cup",
    src88.includes("const kept = hv.size ? brewed.filter(e => !hv.has(variantKey(e, families))) : brewed;") && src88.includes("matrixTotals(kept, coffees, rows, measure)") &&
    src88.includes('data-pick-variant="') && src88.includes("data-pick-singles") && src88.includes("next.variants = []"));
  check("a family's cups make ONE row of the matrix, under the family's name",
    fm.length === 1 && fm[0].recipe === "Le Costaud" && fm[0].cells[0].n === 3 && fm[0].cells[1].n === 1, JSON.stringify(fm));
  check("the family's row splits by the recipe of its cups, the most brewed first, the best of a coffee flagged",
    fr.map(r => r.code + ":" + r.n).join() === "Le Costaud (Bloom):2,Le Costaud (Immersion):2" || fr.map(r => r.code + ":" + r.n).join() === "Le Costaud (Immersion):2,Le Costaud (Bloom):2",
    JSON.stringify(fr.map(r => [r.code, r.n])));
  check("a family's sub-row is flagged as such, its best cell found",
    fr.every(r => r.family) && fr.find(r => r.code === "Le Costaud (Immersion)").cells[0].best === true && fr.find(r => r.code === "Le Costaud (Bloom)").cells[1].avg === 9);

  // A bag of 250 g opened ten days ago: three cups of 15 g, 205 g left, 5 g a day.
  const opened = before(now, 10);
  const bagCups = [3, 5, 9].map(k => ({ date_time: before(now, 10 - k) + "T08:00", grams: 15 }));
  const line = UI.bagLine(205, bagCups, opened, now, 5);
  check("a bag's line starts from what it held: what is left plus what was drunk", line.start === 250 && line.steps[0].t === 0 && line.steps[0].g === 250);
  check("each cup is a step: the same time, 15 g lower", line.steps.length === 8 && line.steps[1].g === 250 && line.steps[2].g === 235 && line.steps[1].t === line.steps[2].t &&
    Math.abs(line.steps[1].t - (3 + 8 / 24)) < 1e-6);
  check("it ends today, at what is left", line.left === 205 && Math.abs(line.steps[7].t - line.today) < 1e-9 && line.steps[7].g === 205 && line.today > 10 && line.today < 11);
  check("at 5 g a day, 205 g last 41 more days", Math.abs(line.end - (line.today + 41)) < 1e-9);
  check("without a pace, no end", UI.bagLine(205, bagCups, opened, now, 0).end === null);
  const fresh = UI.bagLine(250, [], TOOLS.localDateKey(now), now, 0);
  check("a bag opened today and not brewed yet is a flat line", fresh.start === 250 && fresh.left === 250 && fresh.steps.length === 2 && fresh.end === null);
  check("a count that went under zero stays at zero", UI.bagLine(0, bagCups, opened, now, 5).left === 0 && UI.bagLine(0, bagCups, opened, now, 5).end === null);
}

/* ---------- O1: the period ---------- */
{
  const now = new Date(2026, 9, 4, 22, 30);
  check("7 days start six days back, at midnight", TOOLS.localDateKey(UI.periodStart("7", now)) === "2026-09-28" && UI.periodStart("7", now).getHours() === 0);
  check("30 days start 29 days back", TOOLS.localDateKey(UI.periodStart("30", now)) === "2026-09-05");
  check("« Tout » has no start, an unknown period neither", UI.periodStart("all", now) === null && UI.periodStart("12", now) === null);
  const list = [cup("2026-09-27"), cup("2026-09-28"), cup("2026-10-04", { time: "23:50" })];
  check("the period keeps the cups from its first day on", UI.inPeriod(list, UI.periodStart("7", now)).length === 2 && UI.inPeriod(list, null).length === 3);

  const exts = [cup("2026-10-04", { score_10: 8 }), cup("2026-10-04", { score_10: 6 }), cup("2026-10-01"), cup("2026-08-02", { score_10: 9 })];
  const w7 = UI.timeBars(exts, exts, "7", now);
  check("7 days: a bar per day, today last", w7.unit === "day" && w7.bars.length === 7 && w7.bars[6].from === "2026-10-04" && w7.bars[0].from === "2026-09-28");
  check("each bar counts its cups and averages its rated ones", w7.bars[6].n === 2 && w7.bars[6].mean === 7 && w7.bars[3].n === 1 && w7.bars[3].mean === null);
  check("30 days: thirty bars", UI.timeBars(exts, exts, "30", now).bars.length === 30);
  const w90 = UI.timeBars(exts, exts, "90", now);
  const from90 = TOOLS.localDateKey(UI.periodStart("90", now));
  check("3 months: whole weeks, Monday to Sunday, this one last", w90.unit === "week" && w90.bars.length === 13 &&
    w90.bars[12].from === "2026-09-28" && w90.bars[12].to === "2026-10-04" && w90.bars[12].n === 3);
  check("3 months: the bars cover the period from its first day, whatever today is", [0, 1, 2, 3, 4, 5, 6].every(k => {
    const day = new Date(2026, 9, 5 + k, 9), bars = UI.timeBars([], [], "90", day).bars;
    const first = TOOLS.localDateKey(UI.periodStart("90", day));
    return bars[0].from <= first && bars[0].to >= first;
  }) && w90.bars[0].from <= from90);
  const all = UI.timeBars(exts, exts, "all", now);
  check("« Tout »: a bar per month from the first cup", all.unit === "month" && all.bars.length === 3 && all.bars[0].from === "2026-08-01" &&
    all.bars[0].to === "2026-08-31" && all.bars[0].n === 1 && all.bars[2].n === 3, all.bars.map(b => b.from + ":" + b.n).join());
  const old = [cup("2020-01-15")];
  check("never more than three years of months", UI.timeBars(old, old, "all", now).bars.length === 36);
}

/* ---------- O1: coffees, tastes, figures ---------- */
{
  DATA.state.coffees = [{ id: "c1", name: "Bana" }, { id: "c2", name: "Mít" }, { id: "c3", name: "Brazil" }];
  const exts = [
    cup("2026-10-01", { coffee_id: "c1", score_10: 8, method: "Brikka" }), cup("2026-10-02", { coffee_id: "c1", score_10: 9 }),
    cup("2026-10-02", { coffee_id: "c2", score_10: 8.5 }), cup("2026-10-03", { coffee_id: "c2", score_10: 8.5 }), cup("2026-10-03", { coffee_id: "c2" }),
    cup("2026-10-03", { coffee_id: "c3" }),
  ];
  /* v9.68: every cup on its score, in place of « Tes cafés » (a ranking) and
     of « Tes recettes » and its podium. Chris: « mets N1 dans analyses pour
     remplacer tes cafés qui dit la même chose », « vire le podium inutile ». */
  const s = UI.strips(exts, "coffee", "mean");
  check("a row per coffee with its rated cups, the best average first", s.map(g => g.key).join() === "c1,c2" && s[0].n === 2 && s[0].worst === 8 && s[0].best === 9 &&
    s[1].mean === 8.5 && s[1].n === 2, JSON.stringify(s.map(g => [g.key, g.n, g.mean])));
  check("a coffee without a rated cup has no row", !s.some(g => g.key === "c3"));
  const more = exts.concat([cup("2026-10-04", { coffee_id: "c2", score_10: 6, recipe: "R2" }), cup("2026-10-05", { coffee_id: "c2", score_10: 7, recipe: "R2" })]);
  const byCups = UI.strips(more, "coffee", "cups");
  check("by cups, the most brewed first, and its last three cups are named", byCups[0].key === "c2" && byCups[0].n === 4 && byCups[0].last.length === 3 &&
    byCups[0].last.join() === byCups[0].cups.slice(-3).map(e => e.id).join());
  check("by recipe, a row per recipe", UI.strips(more, "recipe", "mean").some(g => g.key === "R2" && g.n === 2 && g.mean === 6.5));
  const d = UI.stripDots([8, 8, 8, 8, 8.2, 6].map((n, i) => ({ id: "d" + i, score_10: n })));
  check("the cups of one score, to the half point, pile up three by three", d.rows === 2 && d.dots.filter(p => p.score === 8).length === 5 &&
    d.dots[3].row === 1 && d.dots[3].col === -1 && d.dots.find(p => p.score === 6).row === 0, JSON.stringify(d.dots.map(p => [p.score, p.col, p.row])));
  const anSrc = read("js/ui-analytics.js"), drawSrc = read("js/ui-drawings.js");
  const page = read("index.html"), analytics = page.slice(page.indexOf('<section id="screen-analytics"'), page.indexOf("<!-- ================= SCREEN 2: ENTRY"));
  check("the tile is in the page, wide, and follows the period; « Tes cafés » and « Tes recettes » left",
    /<section class="card an-tile" data-tile="strips" data-period-aware data-w="8"/.test(analytics) && analytics.includes('id="tile-strips"') &&
    !/data-tile="coffees"|data-tile="recipes"|tile-podium|an-ranks/.test(analytics) && !/an-rank|renderCoffees\(|rankCoffees/.test(anSrc + read("css/home.css")));
  check("the podium is gone, from the tiles and from the drawings, and the grinder map is drawn once",
    !/podium/i.test(analytics + drawSrc + anSrc) && !/data-drawing="grinder"/.test(analytics) && !/dw-stair/.test(read("css/dialogs.css")) &&
    (analytics.match(/data-drawing="/g) || []).length === 5);
  check("a dot is its coffee's colour, opens its cup, and the last three are ringed",
    anSrc.includes("'<circle class=\"cs-dot c' + col + (g.last.includes(e.id) ? \" last\" : \"\") + '\" data-cup=\"'") && /\.cs-dot\.last \{ stroke: var\(--ink\);/.test(read("css/home.css")));
  check("the row names its coffee with its badges and opens its sheet; a recipe opens in the Guide",
    anSrc.includes('class="cs-name" data-sheet="') && anSrc.includes("UI.coffeeBadgesHtml(c, 3)") && anSrc.includes("' data-guide-recipe=\"' + titleAttr(r.id)"));
  check("two options, kept on this device: per coffee or per recipe, by score or by cups",
    anSrc.includes('const OPTIONS = { strips_by: ["coffee", "recipe"], strips_sort: ["mean", "cups"], month_height:') && anSrc.includes('localStorage.setItem(OPTIONS_KEY, JSON.stringify(options))') &&
    /role="radiogroup" aria-label="' \+ titleAttr\(I18N\.t\("an_opt_" \+ k\)\)/.test(anSrc));
  check("the tile answers to its own width, and keeps the home's coffee colours",
    /\.an-strips \{ container: strips \/ inline-size; --coffee-0: var\(--muted\); --coffee-1: #e3b341;/.test(read("css/home.css")) &&
    /@container strips \(max-width: 520px\) \{\s*\.cs-row \{ grid-template-columns: minmax\(0, 1fr\) auto;/.test(read("css/home.css")));

  const all = [cup("2026-08-10", { descriptors: "caramel|rond" }), cup("2026-10-01", { descriptors: "caramel|jacquier" }), cup("2026-10-02", { descriptors: "caramel" })];
  const start = new Date(2026, 8, 5);
  const t = UI.tasteCounts(UI.inPeriod(all, start), all, start);
  check("tastes by how often they are ticked", t[0].tag === "caramel" && t[0].n === 2 && t.length === 2);
  check("new: ticked for the very first time inside the period", t.find(x => x.tag === "jacquier").isNew && !t.find(x => x.tag === "caramel").isNew);
  check("over everything, nothing is new", UI.tasteCounts(all, all, null).every(x => !x.isNew));
  const young = all.slice(1), early = new Date(2026, 8, 1);
  check("nor when the logbook itself starts inside the period", UI.tasteCounts(young, young, early).every(x => !x.isNew));

  const now = new Date(2026, 9, 4, 12);
  const f = UI.keyFigures(exts, exts, UI.periodStart("7", now), now);
  check("the figures of the period: cups, days, span", f.cups === 6 && f.days === 3 && f.span === 7, JSON.stringify(f));
  check("the average and the best cup", Math.abs(f.mean - 8.5) < 1e-9 && f.best && f.best.score === 9);
  check("the caffeine is per day of the period, the grams add up", Math.round(f.caffeine) === Math.round(6 * 150 / 7) && f.grams === 90 && f.coffees === 3);
  const g = UI.keyFigures(exts, exts, null, now);
  check("« Tout » counts its days from the first cup", g.span === 4, String(g.span));
  check("no cup, no average", UI.keyFigures([], [], null, now).mean === null && UI.keyFigures([], [], null, now).cups === 0);
}

/* ---------- O6: the month in coffee ---------- */
{
  check("the story tells the month before", UI.storyMonth(new Date(2026, 9, 2)) === "2026-09" && UI.storyMonth(new Date(2027, 0, 1)) === "2026-12");
  check("the first three days of a month, once", UI.storyDue(new Date(2026, 9, 1), null) && UI.storyDue(new Date(2026, 9, 3), "2026-08") &&
    !UI.storyDue(new Date(2026, 9, 3), "2026-09") && !UI.storyDue(new Date(2026, 9, 4), null));
  DATA.state.coffees = [{ id: "c1", name: "Bana" }, { id: "c2", name: "Mít" }];
  const exts = [
    cup("2026-08-20", { coffee_id: "c1", descriptors: "caramel", score_10: 7 }),
    cup("2026-09-02", { coffee_id: "c1", descriptors: "caramel|jacquier", score_10: 8, method: "Brikka" }),
    cup("2026-09-03", { coffee_id: "c2", descriptors: "jacquier", score_10: 9 }),
    cup("2026-09-03", { coffee_id: "c1", descriptors: "caramel", time: "15:00" }),
    cup("2026-09-21", { coffee_id: "c1", score_10: 9, time: "07:00" }),
  ];
  const s = UI.monthStory(exts, exts, "2026-09");
  check("the month in figures", s.cups === 4 && s.days === 3 && s.brikka === 1 && s.switch === 3 && s.rated === 3, JSON.stringify(s));
  check("the coffee of the month is the most brewed", s.coffee.id === "c1" && s.coffee.n === 3);
  check("the discovery: a taste first ticked that month", s.discovery.tag === "jacquier" && s.discovery.isNew && s.discovery.first === "2026-09-02");
  check("the best cup, the latest on a tie", s.best.score === 9 && s.best.date_time === "2026-09-21T07:00");
  const old = UI.monthStory(exts.filter(e => e.descriptors !== "caramel|jacquier" && e.descriptors !== "jacquier"), exts, "2026-09");
  check("without a new taste, the taste of the month", old.discovery && old.discovery.tag === "caramel" && !old.discovery.isNew);
  check("a month without a cup has no story", UI.monthStory(exts, exts, "2026-07") === null);
}

/* ---------- N1: the map of the app ---------- */
{
  const html = read("index.html");
  const rail = html.slice(html.indexOf('<nav class="rail"'), html.indexOf("</nav>"));
  const bar = html.slice(html.indexOf('<nav class="bottom-bar"'), html.indexOf("</nav>", html.indexOf('<nav class="bottom-bar"')));
  const order = [...rail.matchAll(/data-screen="(\w+)"><svg[\s\S]*?<span>([^<]+)<\/span>/g)].map(m => m[1] + ":" + m[2]);
  check("the rail: Accueil, Journal, Analyses, Mes cafés, Cafés à acheter, Réglages gagnants, Guide, Paramètres",
    order.join() === "dashboard:Accueil,history:Journal,analytics:Analyses,coffees:Mes cafés,market:Cafés à acheter,tuning:Réglages gagnants,guide:Guide,settings:Paramètres", order.join());
  check("« Saisie » left the rail, « Nouvelle tasse » leads to the entry", !/rail-entry" data-screen="entry"/.test(rail) && /rail-new" data-go="entry"/.test(rail));
  check("Mes cafés (the stock group's page) stands right after Analyses, where N1 put it",
    /data-screen="analytics">[\s\S]*?<\/button>\s*(?:<!--[^>]*-->\s*)?<button class="nav-btn rail-entry" data-screen="coffees"/.test(rail));
  const barOrder = [...bar.matchAll(/data-screen="(\w+)"/g)].map(m => m[1]);
  check("the bar: Accueil, Journal, the « + », Analyses, then Plus", barOrder.join() === "dashboard,history,entry,analytics" && bar.includes('id="btn-plus"'));
  check("the rail footer tools are untouched", rail.includes('<div class="rail-footer">') && rail.includes('<div class="rail-tools">') && rail.includes('id="btn-data"'));
  check("both new-cup buttons carry the draft dot, and its words exist once",
    /rail-new[^>]*>[\s\S]*?<span class="draft-dot"/.test(rail) && /id="bar-new"[\s\S]*?<span class="draft-dot">/.test(bar) &&
    (html.match(/id="draft-note"/g) || []).length === 1);
  const core = read("js/ui-core.js"), nav = read("js/ui-nav.js");
  check("the screen exists for the core, under its hash", core.includes('"analytics"') && core.includes('UI.renderAnalytics(force)'));
  check("the Guide lights up Plus, Analyses has its tab", /guide: "plus"/.test(nav) && /analytics: "analytics"/.test(nav));
  check("the dot reads the form through a helper of ui-draft.js, never a rewrite", read("js/ui-draft.js").includes("function draftInForm()") && nav.includes("UI.draftInForm()"));
  check("the old names are gone from the navigation", !rail.includes("Tableau de bord") && !rail.includes("Historique") && !rail.includes("Mes réglages") && !bar.includes("Tableau"));
  check("and the screen titles follow", html.includes('<h2 class="title-page">Accueil</h2>') && html.includes('<h2 class="title-page">Journal</h2>') &&
    html.includes('<h2 class="title-page">Réglages gagnants</h2>') && html.includes('<h2 class="title-page">Analyses</h2>'));
  const palette = read("js/ui-palette.js");
  check("Ctrl K can go to Analyses", palette.includes('["analytics", "G N"'));
}

/* ---------- v9.43: Analyses on a narrow page ---------- */
{
  const html = read("index.html"), css = read("css/home.css"), an = read("js/ui-analytics.js");
  const narrow = css.slice(css.indexOf("@container analytics (max-width: 600px) {\n  /* 1."));
  check("the page has the findings' « more » button, hidden until needed",
    /id="insights-more"[^>]* hidden>/.test(html) && /\.an-findings-more \{ display: none;/.test(css));
  check("a narrow page folds the tiles that keep their own window and the drawings, without display: none (the chart is born at its size)",
    /\.an-tile:is\(\[data-tile="chart30"\], \[data-tile="milestones"\], \[data-tile="calendar"\], \.an-drawing\):not\(\.open\) \.an-tile-body \{\s*max-height: 0; overflow: hidden; visibility: hidden;/.test(narrow) &&
    !/an-tile-body \{[^}]*display: none/.test(narrow));
  check("a folded tile opens on a tap, even one that does not open on a wide page",
    an.includes('getComputedStyle(body).visibility === "hidden"') && an.includes('if (tile.hasAttribute("data-static") && !folded) return;'));
  check("it shows three findings until asked for all", narrow.includes(".an-findings:not(.all) .insights > li:nth-child(n+4) { display: none; }") && /const FINDINGS_SHOWN = 3;/.test(an));
  check("the tabs of « En détail » stay on one line and the card takes the height of the tab shown",
    /\.card-analyses \.card-head > \.tabs-analyses \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/.test(narrow) &&
    narrow.includes(".analyses-stack > .analysis:not(.current) { position: absolute; top: 0; left: 0; right: 0; }"));
  check("a wide page is left alone: every rule of the fold lives in the container query",
    !/^\.analyses-stack > \.analysis:not\(\.current\)/m.test(css));
  check("the drawings' own card, its « Arranger » panel and its pager left with the bento (v9.69)",
    !/card-drawings|drawings-grid|drawings-pager|drawings-panel|drawings-arrange/.test(html + css + an + read("js/ui-drawings.js") + read("css/dialogs.css")));
}

/* ---------- v9.69: the bento, one grid for the whole page ---------- */
{
  const html = read("index.html"), css = read("css/home.css"), bento = read("js/ui-bento.js");
  const show = (items, cols) => UI.bentoPlace(items, cols).tiles.map(t => t.id + "@" + t.x + "," + t.y + " " + t.w + "x" + t.h).join(" | ");
  check("a width in twelfths: as it is on twelve columns, a half or the whole on six, the whole on one",
    [UI.bentoWidth(8, 12), UI.bentoWidth(8, 6), UI.bentoWidth(6, 6), UI.bentoWidth(4, 6), UI.bentoWidth(4, 1), UI.bentoWidth(2, 12), UI.bentoWidth(20, 12)].join() === "8,6,3,3,1,3,12");
  check("a tile spans its height plus the gap, in rows of 4 px, never less than one", UI.bentoSpan(227, 18) === Math.ceil(245 / 4) && UI.bentoSpan(0, 18) === 5 && UI.bentoSpan(-5, 0) === 1);
  const a = show([{ id: "a", w: 8, h: 60 }, { id: "b", w: 4, h: 90 }, { id: "c", w: 8, h: 50 }, { id: "d", w: 4, h: 40 }], 12);
  check("each tile goes to the lowest spot it fits, and a column that ends a little short runs down to the foot",
    a === "a@0,0 8x60 | b@8,0 4x90 | c@0,60 8x70 | d@8,90 4x40", a);
  const b = show([{ id: "m", w: 6, h: 66 }, { id: "f", w: 3, h: 85 }, { id: "s", w: 6, h: 130 }, { id: "t", w: 3, h: 80 }], 6);
  check("a wide tile would leave a hole: a later tile that fits comes first, and the two end level",
    b === "m@0,0 6x66 | f@0,66 3x85 | t@3,66 3x85 | s@0,151 6x130", b);
  const c = show([{ id: "s", w: 6, h: 130 }, { id: "g", w: 3, h: 66 }, { id: "c", w: 6, h: 88 }], 6);
  check("nothing fits in the hole: the tile beside it widens over it", c === "s@0,0 6x130 | g@0,130 6x66 | c@0,196 6x88", c);
  const d = show([{ id: "a", w: 4, h: 70 }, { id: "b", w: 4, h: 70 }, { id: "c", w: 4, h: 80 }, { id: "d", w: 12, h: 20 }], 12);
  check("the tiles of a row end level", d === "a@0,0 4x80 | b@4,0 4x80 | c@8,0 4x80 | d@0,80 12x20", d);
  const e = show([{ id: "a", w: 6, h: 70 }, { id: "b", w: 6, h: 70 }, { id: "c", w: 4, h: 50 }], 12);
  check("the last tile, alone on its row, takes the row", e === "a@0,0 6x70 | b@6,0 6x70 | c@0,70 12x50", e);
  const f = show([{ id: "a", w: 8, h: 70, fixed: true }, { id: "b", w: 4, h: 40, fixed: true }, { id: "c", w: 12, h: 70 }], 12);
  check("a tile whose size was chosen keeps it", f === "a@0,0 8x70 | b@8,0 4x40 | c@0,70 12x70", f);
  check("one column: a stack", show([{ id: "a", w: 1, h: 70 }, { id: "b", w: 1, h: 30 }], 1) === "a@0,0 1x70 | b@0,70 1x30");
  // 400 layouts drawn from a fixed seed: whatever the tiles, the grid stays a grid.
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const broken = [];
  for (let k = 0; k < 400 && !broken.length; k++) {
    const cols = [12, 6, 1][rnd(3)], n = 2 + rnd(14);
    const items = Array.from({ length: n }, (_, i) => ({ id: i, w: UI.bentoWidth([3, 4, 6, 8, 12][rnd(5)], cols), h: 20 + rnd(130), fixed: rnd(6) === 0 }));
    const out = UI.bentoPlace(items, cols).tiles;
    const cells = new Set();
    out.forEach(t => {
      const it = items[t.id];
      if (t.x < 0 || t.x + t.w > cols || t.w < it.w || t.h < it.h || (it.fixed && (t.w !== it.w || t.h !== it.h))) broken.push("size " + k);
      for (let x = t.x; x < t.x + t.w; x++) for (let y = t.y; y < t.y + t.h; y++) { if (cells.has(x + ":" + y)) broken.push("overlap " + k); cells.add(x + ":" + y); }
    });
    if (out.length !== n) broken.push("count " + k);
  }
  check("400 random layouts: every tile placed, none overlaps, none smaller than asked, a chosen size untouched", broken.length === 0, broken.slice(0, 3).join());
  check("the grid has twelve columns, six on a medium page, one on a phone, and thin rows once packed",
    /\.an-tiles \{ --cols: 12; display: grid; grid-template-columns: repeat\(var\(--cols\), minmax\(0, 1fr\)\);/.test(css) &&
    css.includes("@container analytics (max-width: 940px) { .an-tiles { --cols: 6; } }") && css.includes("@container analytics (max-width: 600px) { .an-tiles { --cols: 1; } }") &&
    css.includes(".an-tiles.packed { grid-auto-rows: 4px; grid-auto-flow: row dense; }"));
  check("before the first pack, the tiles are a plain stack (never a broken grid)", css.includes(".an-tiles:not(.packed) > .an-tile { grid-column: 1 / -1; margin-bottom: var(--gap-cards); }"));
  check("the grid itself draws the placement: explicit lines, and the area's height as a minimum",
    bento.includes('t.style.gridColumn = (p.x + 1) + " / span " + p.w;') && bento.includes('t.style.gridRow = (p.y + 1) + " / span " + p.h;') &&
    bento.includes('t.style.minHeight = (p.h * ROW - gap) + "px";'));
  check("an open tile takes every column", bento.includes('const w = open ? cols : bentoWidth(askedWidth(t), cols);'));
  const widths = [...html.matchAll(/<section class="card[^"]*\ban-tile[^"]*" data-tile="(\w+)"[^>]* data-w="(\d+)"/g)].map(m => m[1] + ":" + m[2]).join(" ");
  check("every block of the page is a tile with its width in twelfths",
    widths === "month:8 figures:4 strips:8 tastes:4 grinder:4 chart30:8 findings:12 calendar:8 milestones:4 detail:12 shelf:4 ribbon:4 clock:4 progress:6 spectrum:6", widths);
  check("a tile is a column: its body takes the height the grid gives it", /\.an-tile \{[^}]*container: tile \/ inline-size;[^}]*display: flex; flex-direction: column;/.test(css) &&
    css.includes(".an-tile-body { flex: 1 1 auto; min-width: 0; }"));
  const an = read("js/ui-analytics.js");
  check("« Le mois » draws cups or score, « Tes goûts » sorts by ticks or by score",
    an.includes('month_height: ["cups", "score"], tastes_sort: ["count", "mean"] };') && an.includes('optionHtml("month_height")') && an.includes('optionHtml("tastes_sort")'));
  const hist = [cup("2026-10-01", { score_10: 9, descriptors: "Chocolat|Noisette" }), cup("2026-10-02", { score_10: 5, descriptors: "Chocolat" }), cup("2026-10-03", { score_10: 8, descriptors: "Noisette" })];
  const tc = UI.tasteCounts(hist, hist, null, hist);
  const choc = tc.find(t => t.tag === "Chocolat");
  check("a taste knows the average of the cups it was ticked on", !!choc && choc.n === 2 && choc.mean === 7, JSON.stringify(tc).slice(0, 200));
}

/* ---------- v9.70: arranging the bento, pinning its tiles to the home ---------- */
{
  const html = read("index.html"), css = read("css/home.css"), arr = read("js/ui-arrange.js"), bento = read("js/ui-bento.js"), an = read("js/ui-analytics.js");
  const ids = ["month", "figures", "strips", "tastes"];
  check("the saved order holds; a tile it does not know lands after the one it follows in the page; a stranger is dropped",
    UI.arrangeOrder(["strips", "month", "gone", "strips"], ids).join() === "strips,tastes,month,figures" && UI.arrangeOrder(null, ids).join() === ids.join(),
    UI.arrangeOrder(["strips", "month", "gone", "strips"], ids).join());
  const lay = UI.arrangeLayout({ order: ["tastes"], hidden: ["figures", "nope"], pinned: ["strips", "strips"],
    size: { month: { w: 6, h: 300 }, figures: { w: 2, h: 5000 }, nope: { w: 6 } } }, ids);
  check("whatever was stored becomes a layout this version can use: known tiles, sizes within bounds",
    JSON.stringify(lay) === '{"order":["month","figures","strips","tastes"],"hidden":["figures"],"pinned":["strips"],"size":{"month":{"w":6,"h":300}},"homeSize":{}}', JSON.stringify(lay));
  check("nothing stored: the page as it is designed", JSON.stringify(UI.arrangeLayout(null, ids)) === '{"order":["month","figures","strips","tastes"],"hidden":[],"pinned":[],"size":{},"homeSize":{}}');
  check("a width snaps to the twelve columns, three at least", UI.arrangeSnapWidth(540, 1100, 18) === 6 && UI.arrangeSnapWidth(100, 1100, 18) === 3 && UI.arrangeSnapWidth(2000, 1100, 18) === 12);
  check("a height snaps to steps of 20 px, between 120 and 900", UI.arrangeSnapHeight(133) === 140 && UI.arrangeSnapHeight(50) === 120 && UI.arrangeSnapHeight(5000) === 900);
  check("with the keyboard, the widths a bento likes: 3, 4, 6, 8, 12",
    [UI.arrangeStepWidth(4, 1), UI.arrangeStepWidth(8, 1), UI.arrangeStepWidth(12, 1), UI.arrangeStepWidth(4, -1), UI.arrangeStepWidth(3, -1), UI.arrangeStepWidth(5, 1), UI.arrangeStepWidth(5, -1)].join() === "6,12,12,3,3,6,4");
  const list = ["a", "b", "c", "d"];
  check("one place later jumps over a hidden tile; nowhere to go: the same list",
    UI.arrangeMove(list, "a", 1, ["b"]).join() === "b,c,a,d" && UI.arrangeMove(list, "c", -1, []).join() === "a,c,b,d" &&
    UI.arrangeMove(list, "a", -1, []) === list && UI.arrangeMove(list, "d", 1, []) === list && UI.arrangeMove(list, "c", 1, ["d"]) === list);
  const show = (items, cols) => UI.bentoPlace(items, cols).tiles.map(t => t.id + "@" + t.x + "," + t.y + " " + t.w + "x" + t.h).join(" | ");
  const a = show([{ id: "m", w: 6, h: 95, fixed: true }, { id: "f", w: 4, h: 89 }, { id: "s", w: 8, h: 130 }, { id: "t", w: 4, h: 80 }], 12);
  check("a tile resized to six beside one of four: the second takes the two columns no tile could fill", a === "m@0,0 6x95 | f@6,0 6x95 | s@0,95 8x130 | t@8,95 4x130", a);
  const b = show([{ id: "r", w: 4, h: 91 }, { id: "c", w: 4, h: 91 }, { id: "p", w: 6, h: 113 }, { id: "s", w: 6, h: 113 }], 12);
  check("a hidden tile leaves its place: the tile beside takes it when none to come fits", b === "r@0,0 4x91 | c@4,0 8x91 | p@0,91 6x113 | s@6,91 6x113", b);
  const c = show([{ id: "s", w: 8, h: 135 }, { id: "c", w: 8, h: 101 }, { id: "t", w: 4, h: 115 }], 12);
  check("the tile that takes the last row leaves no gap under the one above", c === "s@0,0 8x135 | c@0,135 12x101 | t@8,0 4x135", c);
  check("a tile the placement widened is measured again at its real width, and says the width it has",
    /const widened = placed\.tiles\.filter\(p => p\.w !== items\[p\.id\]\.w\);/.test(bento) && bento.includes("placed = bentoPlace(items, cols);") && bento.includes("t.dataset.placedW = p.w;"));
  check("a chosen size is read on the tile, and a chosen height holds on twelve columns only",
    bento.includes("const askedWidth = tile => Number(tile.dataset.chosenW) || Number(tile.dataset.w) || 4;") &&
    bento.includes("const h = !open && cols >= COLS ? askedHeight(t) : 0;") && bento.includes('t.classList.toggle("sized", !!h);') &&
    /\.an-tile\.sized > :is\(\.an-tile-body, \.analyses-stack\) \{ min-height: 0; overflow: auto; \}/.test(css));
  check("one observer for every grid: the grid a tile stands in is the one packed", bento.includes('const el = en.target, g = el.classList.contains("an-tiles") ? el : el.parentElement;'));
  check("the layout is kept on this device", arr.includes('const KEY = "analytics-bento";') && arr.includes("localStorage.setItem(KEY, JSON.stringify(layout))"));
  check("the page has its « Arranger » button, the tray of the hidden tiles, and the home its grid of pins",
    /<button type="button" class="btn btn-small an-arrange" id="an-arrange" aria-pressed="false">Arranger<\/button>/.test(html) &&
    html.includes('<div class="an-arr-tray" id="an-arr-tray" hidden></div>') && html.includes('<div class="an-tiles" id="home-pin-tiles"></div>') &&
    /<section class="home-pins" id="home-pins"[^>]* hidden>/.test(html));
  const dash = html.slice(html.indexOf('<div id="dashboard-content"'), html.indexOf('id="home-pins"'));
  check("the pins stand after the home's own content, outside its colours",
    html.indexOf('id="home-pins"') > html.indexOf('id="home-stock"') && html.indexOf('id="home-pins"') < html.indexOf('id="screen-analytics"') &&
    (dash.match(/<div\b/g) || []).length === (dash.match(/<\/div>/g) || []).length);
  check("the pins' grid answers to its own width like the Analyses page", css.includes(".home-pins { container: analytics / inline-size; margin-top: var(--gap-cards); }"));
  check("nothing pinned: nothing is moved and nothing of Analyses is computed on the home",
    /if \(!pins\.length\) \{[^}]*return; \}\s*applyBento\(\);\s*UI\.renderTiles\(pins\);/.test(arr) && read("js/ui-dashboard.js").includes("UI.renderHomePins(false);"));
  check("a pinned tile is the same node: it moves to the home when the home is drawn, back when Analyses is",
    arr.includes('const pins = home && UI.nav.screenName === "dashboard" ? layout.pinned : [];') && an.includes("UI.applyBento();") &&
    arr.includes("if (parent.children[i] !== t) parent.insertBefore(t, parent.children[i] || null);"));
  check("any tile can be drawn alone", /const OWN_TILES = \{\s*chart30: [^\n]*\n\s*calendar: [^\n]*\n\s*findings: [^\n]*\n\s*milestones: [^\n]*\n\s*detail: /.test(an) &&
    an.includes("if (draw) draw(c); else UI.renderDrawing(id);") && read("js/ui-drawings.js").includes("const renderDrawing = key => { if (DRAWINGS[key]) DRAWINGS[key](); };"));
  check("the home's pins answer like the tiles of Analyses, and a tile being arranged does not",
    an.includes('[$("#an-tiles"), $("#home-pin-tiles")].filter(Boolean).forEach(g => {') && an.includes('if (!tile || g.classList.contains("arranging")) return;') &&
    css.includes(".an-tiles.arranging > .an-tile > :not(.an-arr-el) { pointer-events: none; }"));
  check("each tile's tools: move, one place either way, pin, hide (not on the home), its own size, and a corner",
    arr.includes('b("grip", "arr_grip") + b("prev", "arr_prev") + b("next", "arr_next") + b("pin", "arr_pin") +') &&
    arr.includes('(isHome(grid) ? "" : b("hide", "arr_hide")) + b("reset", "arr_reset")') && arr.includes('class="an-arr-size an-arr-el" data-arr="size"'));
  check("the handles answer the keyboard: arrows move a tile, arrows size it",
    arr.includes('const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[k];') && arr.includes('if (k === "ArrowRight") s.w = stepWidth(s.w, 1);') &&
    arr.includes('else if (k === "ArrowDown") s.h = snapHeight((s.h || tile.offsetHeight) + H_STEP);'));
  check("the handle and the corner are dragged without scrolling the page",
    /\.an-arr-b\[data-arr="grip"\] \{ cursor: grab; touch-action: none; \}/.test(css) && /\.an-arr-size \{[^}]*touch-action: none; \}/.test(css));
  check("a size is chosen on twelve columns only: no corner on a narrower page",
    css.includes('.an-tiles:not([data-cols="12"]) :is(.an-arr-size, .an-arr-badge, [data-arr="reset"]) { display: none; }') && bento.includes("grid.dataset.cols = cols;"));
  check("widening a tile does not freeze its height: a direction counts after 12 px",
    arr.includes("wide = wide || Math.abs(e.clientX - x0) >= 12;") && arr.includes("if (tall) s.h = snapHeight(e.clientY - r.top);"));
  check("Escape leaves the arranging mode, and so does leaving the screen",
    /if \(ev\.key !== "Escape" \|\| !arranging \|\| document\.querySelector\("dialog\[open\]"\)\) return;\s*setArranging\(arranging, false\);/.test(arr) &&
    arr.includes('if (arranging && !arranging.closest(".screen.on")) setArranging(arranging, false);'));
  check("a drawing hidden with the old « Arranger » stays hidden until a layout is chosen here",
    arr.includes("if (!raw) layout.hidden = UI.drawingOrder().filter(d => !d.visible && ids.includes(d.key)).map(d => d.key);"));
  /* v9.71, Chris: « chiffres clés, les 18 dernières semaines et l'horloge du
     café peuvent passer sur l'accueil mais sous tout ce qui est déjà là ». */
  const page = ["month", "figures", "calendar", "clock", "strips"];
  check("a device starts with the calendar, the clock and the key figures pinned, after what it already pinned",
    UI.arrangeSeed([], page).join() === "calendar,clock,figures" && UI.arrangeSeed(["strips", "clock"], page).join() === "strips,clock,calendar,figures" &&
    UI.arrangeSeed([], ["month", "clock"]).join() === "clock");
  check("given once: a layout already seeded keeps the pins it has, unpinned ones included",
    arr.includes("if (!(raw && raw.seeded)) {") && arr.includes("layout.seeded = 1;") && (arr.match(/layout\.seeded = 1;/g) || []).length === 2);
  check("the home has its own sizes: the key figures are one strip there, and a third of the grid in Analyses",
    arr.includes("const HOME_DEFAULT_SIZE = { figures: { w: 12 } };") && arr.includes("const sizesOf = grid => (isHome(grid) ? layout.homeSize : layout.size);") &&
    arr.includes("const s = (pins.includes(id) ? layout.homeSize : layout.size)[id] || {};") &&
    JSON.stringify(UI.arrangeLayout({ homeSize: { figures: { w: 12 }, month: { w: 99 } } }, page).homeSize) === '{"figures":{"w":12}}');
  check("the pins stand under everything the home already shows", html.indexOf('id="home-pins"') > html.indexOf('id="home-stock"') &&
    html.indexOf('id="home-pins"') > html.indexOf('id="home-matrix"') && html.indexOf('id="home-pins"') > html.indexOf('id="home-days"'));
  check("the calendar recounts its weeks wherever it is shown", read("js/ui-dashboard.js").includes('if ($(".screen.on #g-heatmap") && visibleWeeks() !== weeks) renderCalendar(exts, analyzable);'));
}

/* ---------- L1 and O1: the page, the laziness, the hooks ---------- */
{
  const html = read("index.html");
  const home = html.slice(html.indexOf('<section id="screen-dashboard"'), html.indexOf('<section id="screen-analytics"'));
  const analytics = html.slice(html.indexOf('<section id="screen-analytics"'), html.indexOf("<!-- ================= SCREEN 2: ENTRY"));
  check("the home keeps the open coffees, the last cup and the latest cups", ['id="home-open"', 'id="card-last"', 'id="latest-list"', 'id="home-band"'].every(s => home.includes(s)));
  check("v9.46: the 30 days right under the open coffees, then the last cup, the latest cups, the matrix, the bags", ['id="home-days"', 'id="home-matrix"', 'id="home-stock"'].every(s => home.includes(s)) &&
    home.indexOf('id="home-open"') < home.indexOf('id="home-days"') && home.indexOf('id="home-days"') < home.indexOf('id="card-last"') &&
    home.indexOf('id="card-last"') < home.indexOf('id="latest-list"') && home.indexOf('id="latest-list"') < home.indexOf('id="home-matrix"') &&
    home.indexOf('id="home-matrix"') < home.indexOf('id="home-stock"'));
  const lastSrc = read("js/ui-last-cup.js");
  const cardSrc = lastSrc.slice(lastSrc.indexOf("function renderLastCup"), lastSrc.indexOf("// « 12 septembre »"));
  check("v9.46: the last cup is a small card: one line for its rank, no chart, no footer of figures", cardSrc.includes("rankLine(e) +") &&
    !cardSrc.includes("rankAmongSiblings(e)") && !lastSrc.includes("lastCupFooter") && lastSrc.includes('<p class="last-rank">'));
  check("the chart of the coffee's cups stays in the cup's side panel", lastSrc.includes("function rankAmongSiblings(e)") &&
    read("js/ui-panel-edit.js").includes("UI.rankAmongSiblings(e)"));
  check("v9.45: the week, the temperature and the spread of the scores left the home", ['id="home-week"', 'id="home-week-line"', 'id="home-temp"', 'id="home-spread"'].every(s => !home.includes(s)) &&
    !/home-week|\.hw-bars|\.hs-|hc-band/.test(read("css/home.css")) && !/weekSummary|bestDegree|scoreSpread/.test(read("js/ui-home.js") + read("js/ui-home-charts.js")));
  check("the 30 days span the page under the open coffees, the bags at the foot, and the days slide on a narrow card from their last ones",
    /\.home-layout > \.home-days \{ grid-column: 1 \/ -1; grid-row: 3; \}/.test(read("css/home.css")) && /\.home-layout > \.home-stock \{ grid-column: 1 \/ -1; grid-row: 5; \}/.test(read("css/home.css")) &&
    /\.hc-scroll \{[^}]*overflow-x: auto;[^}]*direction: rtl; \}/.test(read("css/home.css")) && /\.hc-wide \{[^}]*min-width: var\(--w, 660px\);[^}]*direction: ltr; \}/.test(read("css/home.css")));
  check("the side column no longer sticks (it slid over the 30 days)", !/\.home-side \{[^}]*position: sticky/.test(read("css/home.css")) && !read("js/ui-home.js").includes("placeSide"));
  const dashSrc = read("js/ui-dashboard.js");
  check("the latest cups: its day on the line, no day subheading, six of them", dashSrc.includes('<td class="d-when"><b>\' + dayShort(e.date_time)') &&
    !dashSrc.includes('class="d-day"') && !dashSrc.includes("lastComment") && /const LATEST_SHOWN = 6;/.test(read("js/ui-last-cup.js")) &&
    read("css/home.css").includes('grid-template-areas: "when coffee grind score"'));
  /* v9.87: Chris wants the grind in plain sight: a column of its own, the
     setting (one figure since v9.91, the printed dial), "moulu" for a pre-ground
     bag; and the figures, the tastes and the comment back on each cup. */
  check("v9.87: each latest cup shows its grind, its figures and its tastes", dashSrc.includes("latestGrind(e) +") && dashSrc.includes("latestNotes(e) +") &&
    dashSrc.includes("latestFigures(e) +") && !dashSrc.includes("grind_face") && dashSrc.includes('I18N.t("latest_ground")') &&
    /\.home \.table-latest tr\.last-clickable td\.d-grind \{/.test(read("css/home.css")));
  /* v9.92: Chris saw a hole beside the bags at their end; on a wide screen
     the last cup comes up into it, the phone keeps its pill and its order. */
  {
    const css = read("css/home.css");
    const wide = css.slice(css.indexOf("@container home (min-width: 860px)"));
    check("v9.92: the last cup sits beside the bags at their end on a wide screen",
      wide.includes(".home-layout:has(.ho-ends):has(#card-last:not([hidden])) > :is(.home-open, .home-main) { display: contents; }") &&
      wide.includes("grid-auto-flow: row dense") && wide.includes(".ho-ends { grid-column: 1;") && wide.includes("#card-last { grid-column: 2 / -1;") &&
      css.indexOf(".ho-ends { display: none; }") < css.indexOf("@container home (min-width: 860px)"));
  }
  /* v9.95: the cup open in the side panel marks its WHOLE row on the home
     (the cells have no background there, the mark was a bar beside the date
     alone); each latest cup says more: its diagnosis, its 4:6 options, its
     water, and how far the grind moved since the cup before. */
  {
    const panel = read("js/ui-panel.js");
    check("v9.95: the home row is marked whole, not its first cell", panel.includes('"tr.last-clickable[data-ext" + q + " { background: var(--accent-bg); box-shadow: inset 3px 0 0 var(--accent); }"') &&
      !panel.includes('tr.last-clickable[data-ext" + q + " > td'));
    check("a latest cup shows its diagnosis and its options", dashSrc.includes('<span class="last-tag d-diag') && dashSrc.includes('<span class="d-variant">'));
    /* v9.97: Chris did not understand « −10 crans » under the setting (the
       move since the cup before): the grind column shows the setting alone. */
    check("v9.97: no grind move on the latest cups", !dashSrc.includes("d-grind-move") && !read("css/home.css").includes("d-grind-move") &&
      !read("js/i18n.fr2.js").includes("latest_move_"));
  }
  /* v9.96: no water on the latest cups (always the same one), the comment
     on a line of its own, the row's full width, two lines at most; « à
     noter » fits the score's column instead of pushing against the grind. */
  {
    const css = read("css/home.css");
    check("v9.96: the latest cups name no water", !dashSrc.includes("d-water") && !dashSrc.includes("water_name"));
    check("the comment is a cell of its own, on its own grid line", dashSrc.includes('\'<td class="d-comment">\' + titleAttr(comment) + "</td>"') &&
      dashSrc.includes("'<td class=\"d-notes\">' + pills + \"</td>\" + said") &&
      css.includes('"when notes grind score" "when comment comment comment"') && css.includes('"notes notes notes" "comment comment comment"') &&
      /td\.d-comment \{[^}]*-webkit-line-clamp: 2/.test(css));
    check("« à noter » keeps to the score's 44 px", /\.d-rating \.rate-mark \{[^}]*width: min-content; min-width: 44px/.test(css) &&
      css.includes("grid-template-columns: minmax(0, 1fr) 76px 44px;"));
  }
  check("the streak sits beside the date", read("js/ui-celebrate.js").includes('const host = $("#dashboard-highlight");') && read("css/moments.css").includes(".highlight .hw-streak"));
  check("the sentence « À retenir » and the wheel of the month left the home", !home.includes('id="home-finding"') && !html.includes("ui-home-widgets.js") &&
    !/home-finding|home-widget|hwg-|\.hf-/.test(read("css/home.css") + read("css/panel.css")));
  const charts = read("js/ui-home-charts.js");
  check("the charts are home-made (no Chart.js, there with the first paint), their marks open their cup", !/CHARTS\.\w|new Chart/.test(charts) && charts.includes('data-spot-cup="'));
  check("a mark is placed by percentages, in a nested svg", /class="hc-pt c' \+ codes\.colour\(e\.coffee_id\)/.test(charts) && charts.includes('width="1" height="1" overflow="visible"'));
  check("five coffee colours, none of them the brewers' blue or orange, and a light theme of their own",
    /--coffee-1: #e3b341; --coffee-2: #a98bea; --coffee-3: #e884ae; --coffee-4: #56c4d8; --coffee-5: #db6a55;/.test(read("css/home.css")) &&
    /:root\[data-theme="light"\] \.home \{\s*--coffee-1:/.test(read("css/home.css")));
  check("the charts' marks have their calm path", /prefers-reduced-motion[\s\S]*\.home-enter \.hc-pt > \*, \.home-enter \.hc-mean/.test(read("css/home.css")));
  check("the open coffees come right under the title, before the last cup", home.indexOf('class="title-page"') < home.indexOf('id="home-open"') && home.indexOf('id="home-open"') < home.indexOf('id="card-last"'));
  check("what v9.41 took out of the home is gone: the corner, the bags column, the month, the suggestion",
    ['id="stock-corner"', 'id="home-bags"', 'id="home-month"', 'id="home-brew"'].every(s => !home.includes(s)));
  const openSrc = read("js/ui-home-open.js");
  check("a card states the grams, opens the coffee sheet and brews", openSrc.includes('Math.round(s.leftover) + " g"') && openSrc.includes('class="ho-main" data-sheet="') && openSrc.includes("data-open-brew"));
  check("a dot of its chart opens its cup", openSrc.includes('data-spot-cup="') && read("js/ui-last-cup.js").includes('closest("[data-spot-cup]")'));
  check("the analyses, the calendar, the chart and the drawings moved to Analyses",
    ['id="kpis"', 'id="g-heatmap"', 'id="g-30days"', 'id="insights"', 'data-drawing="shelf"', 'class="tabs-analyses"', 'id="card-recap"'].every(s => analytics.includes(s) && !home.includes(s)));
  check("the band lives outside the container box (fixed to the window)", home.indexOf('id="home-band"') < home.indexOf('id="dashboard-content"'));
  const sources = ["js/ui-core.js", "js/app.js", "js/ui-dashboard.js", "js/ui-home.js", "js/ui-nav.js"].map(read).join("\n");
  check("nothing draws Analyses at boot: only the shown screen does", !/renderAnalytics\(/.test(sources.replace('UI.renderAnalytics(force)', "")));
  const dash = read("js/ui-dashboard.js");
  check("every latest cup row keeps its cup id (the journal group's hook)", dash.includes('\'" data-ext="\' + e.id + \'"') && dash.includes("last-clickable"));
  const tiles = [...analytics.matchAll(/<section class="card[^"]*\ban-tile[^"]*" data-tile="(\w+)"( data-period-aware)?/g)];
  const fixed = tiles.filter(t => !t[2]).map(t => t[1]);
  // The calendar, the 30 days chart, the streaks and milestones (v9.23), and since v9.69 the findings and the five drawings.
  check("the tiles that keep their own window say so, each in its own head", tiles.length === 15 && fixed.length === 9 &&
    fixed.every(name => { const i = analytics.indexOf('data-tile="' + name + '"'); return analytics.slice(i, analytics.indexOf("</section>", i)).includes("an-fixed"); }), fixed.join());
  check("the period is a radio group of four", (analytics.match(/role="radio"/g) || []).length === 4 && analytics.includes('role="radiogroup"'));
  check("the story is a dialog: the focus stays inside, Escape is native", /<dialog id="modal-story"/.test(html) && read("js/ui-story.js").includes('addEventListener("cancel"'));
}

/* ---------- The styles: the calm path, the type floor, no green ---------- */
{
  const css = read("css/home.css");
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let depth = 0, negative = false;
  for (const ch of noComments) { if (ch === "{") depth++; if (ch === "}") { depth--; if (depth < 0) negative = true; } }
  check("home.css closes what it opens", depth === 0 && !negative, String(depth));
  const tiny = [...noComments.matchAll(/font-size:\s*([\d.]+)rem/g)].filter(m => Number(m[1]) < 0.75);
  check("no text under 0.75rem", tiny.length === 0, tiny.map(m => m[0]).join());
  const animated = [...noComments.matchAll(/([.#][\w-]+)[^{};]*\{[^}]*animation:\s*[a-z]/g)].length;
  const calm = (noComments.match(/@media \(prefers-reduced-motion: reduce\)/g) || []).length;
  check("every block of movement has its calm path", animated > 5 && calm >= 3, animated + " animations, " + calm + " calm blocks");
  const hue = hex => {
    const v = hex.length === 4 ? hex.slice(1).split("").map(c => parseInt(c + c, 16)) : [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const [r, g, b] = v.map(x => x / 255), max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 0.08) return null;
    const h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    return (h * 60 + 360) % 360;
  };
  const green = [...noComments.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)].map(m => m[0]).filter(c => { const h = hue(c); return h !== null && h > 70 && h < 170; });
  check("no green anywhere", green.length === 0 && !/\bgreen\b/i.test(noComments), green.join());
  check("the sheet is loaded last, right after journal.css, and precached", /journal\.css\?v=[\d.]+">\n<link rel="stylesheet" href="css\/home\.css\?v=/.test(read("index.html")) &&
    read("sw.js").includes('"./css/home.css"'));
}

/* ---------- Both languages ---------- */
{
  const fr = read("js/i18n.fr.js") + read("js/i18n.fr2.js"), en = read("js/i18n.en.js");
  const used = new Set();
  for (const f of ["js/ui-home.js", "js/ui-home-open.js", "js/ui-home-charts.js", "js/ui-analytics.js", "js/ui-story.js", "js/ui-nav.js"]) {
    for (const m of read(f).matchAll(/I18N\.t\("([a-z0-9_]+)"/g)) if (!m[1].endsWith("_")) used.add(m[1]);
  }
  ["an_month_title_7", "an_month_title_30", "an_month_title_90", "an_month_title_all", "an_bar", "an_bar_rated", "an_month_meta_unrated",
    "an_month_best_day", "an_month_best_week", "an_month_best_month", "an_period_7", "an_period_30", "an_period_90",
    "ho_trend_up", "ho_trend_down", "ho_title", "ho_title_ends", "ho_all", "ho_more", "story_all_switch", "story_all_brikka", "story_discovery_over"].forEach(k => used.add(k));
  const missing = [...used].filter(k => !new RegExp("^\\s*" + k + ": \\{ fr:", "m").test(fr) || !new RegExp("^\\s*" + k + ": ", "m").test(en));
  check("every text of the new screens exists in French and in English", missing.length === 0, missing.join(", "));
  const enObj = new Function(en + "\nreturn I18N_EN;")();
  const html = read("index.html");
  const fresh = ["Accueil", "Journal", "Analyses", "Réglages gagnants", "brouillon en cours", "Tes dernières tasses", "Tout le journal", "7 jours", "30 jours",
    "3 mois", "Tout", "Tes cafés", "Tes recettes", "Tes goûts", "Le moulin", "sa propre fenêtre, sans la période", "toujours 30 jours", "sur tout ton carnet",
    "En détail", "suit la période", "Ton mois en café", "Pas encore d'analyses"];
  const untranslated = fresh.filter(t => !enObj.UI[t] || !html.includes(t));
  check("the static words of the page have their English", untranslated.length === 0, untranslated.join(" | "));
  check("the screens keep their names in English: Home, Journal, Analytics, Winning settings",
    enObj.UI["Accueil"] === "Home" && enObj.UI["Analyses"] === "Analytics" && enObj.UI["Réglages gagnants"] === "Winning settings");
  check("and the zones drawn in JS are left to the code that draws them", read("js/i18n.js").includes("#home-open,#home-days,#home-matrix,#home-stock,#home-band"));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
