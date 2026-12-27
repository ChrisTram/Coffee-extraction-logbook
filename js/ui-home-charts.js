/* THE HOME'S CHARTS (v9.44, reworked in v9.45).
 *
 * Chris wants charts on the home, not sentences, and a page that is full.
 * Three of them, all home-made SVG and HTML (no Chart.js: they are there with
 * the first paint), with one code, so one legend reads them all:
 *
 *   A COLOUR IS A COFFEE, A SHAPE IS A RECIPE.
 *
 *   - QUELLE RECETTE POUR QUEL CAFÉ (#home-matrix): a recipe per row, a
 *     coffee per column, the average in each cell, tinted by the score, the
 *     best of each coffee ringed. A cell opens its cups in the journal.
 *     Since v9.57 it reads the whole logbook (every coffee, every recipe),
 *     with the average of each recipe and of each coffee in its margins.
 *     Since v9.64 a « Filtrer » button in its head opens chips to hide or
 *     show a coffee or a recipe; the choice stays on this device. Since
 *     v9.65 the same chips choose ONE water: the matrix reads the cups of
 *     that water only, Aquafina at each opening.
 *   - TES 30 DERNIERS JOURS (#home-days, right under the open coffees and
 *     across the page since v9.46; 15 days in v9.44): one mark per cup, its
 *     day along, its score up, the day's average as a line. A cup not rated
 *     yet waits on a row at the foot. Since v10.02 its legend is its filter
 *     (a chip per coffee and per recipe) and a switch chooses the period.
 *   - TES SACHETS, JUSQU'À QUAND (#home-stock, v9.45, across the page at the
 *     foot): the grams of each open bag, cup after cup since it was opened,
 *     then the dashed line of its pace down to the day it will be empty.
 *
 * v9.45 took out two charts of v9.44 Chris did not want: the temperature on
 * the Switch (« pas assez précis »: four cups per degree say little) and the
 * scores of 30 days (the 30 days chart shows the same cups).
 *
 * A mark opens its cup (data-spot-cup, the document handler of
 * js/ui-last-cup.js). Every coordinate is a percentage, as in
 * js/ui-home-open.js: the drawings take the card's width and the marks keep
 * their shape; a mark is a nested <svg>, the one SVG element that takes a
 * percentage for its place.
 *
 * The pure parts (the codes, the days, the matrix, a bag's line) take their
 * data as arguments: tools/home.test.mjs runs them. */
"use strict";

(() => {

  const { $, titleAttr, fmtDecimal, average, localDateKey } = UI;
  const escapeHtml = TOOLS.escapeHtml;
  const fmtRating = n => fmtDecimal(n, 1);
  const plural = n => (n > 1 ? "s" : "");
  const dayOf = dt => String(dt).slice(0, 10);
  const rated = e => e.score_10 !== "" && e.score_10 !== undefined && e.score_10 !== null && Number.isFinite(Number(e.score_10));
  /* v9.76: a cup counts under its recipe's FAMILY, the Costaud's Bloom and
     Immersion one row, one mark; variantRows splits the row back. */
  const recipeOf = e => (e.recipe && UI.recipeGroupOf ? UI.recipeGroupOf(e.recipe) : e.recipe) || e.method || "";

  // ---------- The two codes (pure) ----------

  const COLOURS = 5;
  /* The marks, drawn around 0,0 in a box of about 12, shapes that stay
     apart at 10 px: circle, square, triangle up, diamond, triangle down,
     cross, hexagon, star. */
  const SHAPES = [
    '<circle r="5"></circle>',
    '<rect x="-4.5" y="-4.5" width="9" height="9" rx="1"></rect>',
    '<path d="M0 -6 5.7 4.3-5.7 4.3Z"></path>',
    '<path d="M0 -6.3 6.3 0 0 6.3-6.3 0Z"></path>',
    '<path d="M0 6 5.7 -4.3-5.7 -4.3Z"></path>',
    '<path d="M-2 -6h4v4h4v4h-4v4h-4v-4h-4v-4h4Z"></path>',
    '<path d="M-5.4 -3.1 0 -6.2 5.4 -3.1 5.4 3.1 0 6.2-5.4 3.1Z"></path>',
    '<path d="M0 -6.6 1.9 -2.1 6.3 -2.1 2.9 0.9 4.1 5.6 0 3-4.1 5.6-2.9 0.9-6.3 -2.1-1.9 -2.1Z"></path>',
  ];
  const ENCODE_DAYS = 60;
  /* v9.94: three recipes keep their shape whatever their rank (Chris: « Tetsu
     4:6 mets le carré et One and Done le rond, Emi une étoile »): a mark
     reads the same from one month to the next. The first recipe of the list
     that matches takes the shape; the others share the free ones, the most
     brewed first. */
  const PINNED = [[/^tetsu\b/i, 1], [/^one and done\b/i, 0], [/^emi\b/i, 7]];
  const FREE_SHAPES = SHAPES.map((_, i) => i).filter(i => !PINNED.some(p => p[1] === i));

  /* Which coffee gets which colour, which recipe which shape: decided once
     for the whole home, from the last 60 days. The coffees, the one drunk
     last first, then the open ones not brewed yet; five colours, the others
     grey. The recipes, the most brewed first; eight shapes, the others a
     small dot. `open` is the list of open coffee ids. */
  function homeCodes(exts, open, now) {
    const from = new Date(now || new Date()); from.setDate(from.getDate() - ENCODE_DAYS + 1);
    const since = localDateKey(from);
    const recent = exts.filter(e => dayOf(e.date_time) >= since);
    const last = {};
    // A cup saved without a coffee takes no colour, and no nameless key.
    recent.forEach(e => { if (!e.coffee_id) return; if (!last[e.coffee_id] || String(e.date_time) > last[e.coffee_id]) last[e.coffee_id] = String(e.date_time); });
    const coffees = Object.keys(last).sort((a, b) => last[b].localeCompare(last[a]) || a.localeCompare(b));
    (open || []).forEach(id => { if (!coffees.includes(id)) coffees.push(id); });
    const count = {};
    recent.forEach(e => { const r = recipeOf(e); if (r) count[r] = (count[r] || 0) + 1; });
    const recipes = Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b));
    const shapeOf = new Map(), taken = new Set();
    recipes.forEach(r => {
      const pin = PINNED.find(([re, i]) => re.test(r) && !taken.has(i));
      if (pin) { shapeOf.set(r, pin[1]); taken.add(pin[1]); }
    });
    let next = 0;
    recipes.forEach(r => { if (!shapeOf.has(r) && next < FREE_SHAPES.length) shapeOf.set(r, FREE_SHAPES[next++]); });
    return {
      coffees: coffees, recipes: recipes,
      colour: id => { const i = coffees.indexOf(id); return i >= 0 && i < COLOURS ? i + 1 : 0; },
      shape: r => (shapeOf.has(r) ? shapeOf.get(r) : -1),
    };
  }

  // ---------- The 30 days (pure) ----------

  const DAYS = 30;
  /* THE PERIOD (v10.02, Chris: « afficher que les cafés ou recettes que je
     veux sur une période »): the last 7, 30 or 90 days, the whole logbook, or
     two dates. Past LONG_DAYS the columns narrow and only the Mondays and the
     months are written. */
  const PERIODS = ["7", "30", "90", "all", "dates"], PERIOD_DEFAULT = "30", LONG_DAYS = 45;
  /* The days a period covers: { from, to } as keys, `end` its last day at
     noon, `n` how many. Never past today, nor before the first cup; two
     dates given the wrong way round are put back in order. */
  function daysRange(period, dates, exts, now) {
    const today = localDateKey(now || new Date());
    const first = exts.reduce((m, e) => { const d = dayOf(e.date_time); return /^\d{4}-/.test(d) && d < m ? d : m; }, today);
    const noon = key => new Date(key + "T12:00");
    let from = first, to = today;
    if (period === "dates" && dates) {
      from = dates.from <= dates.to ? dates.from : dates.to;
      to = dates.from <= dates.to ? dates.to : dates.from;
      if (to > today) to = today;
      if (from < first) from = first;
      if (from > to) from = to;
    } else if (period !== "all") {
      const d = noon(today); d.setDate(d.getDate() - (Number(period) || DAYS) + 1);
      from = localDateKey(d);
    }
    return { from: from, to: to, end: noon(to), n: Math.round((noon(to) - noon(from)) / 86400000) + 1 };
  }

  /* A PICK: everything but `ids`, or, once « Aucun » was pressed, only
     `ids`. So a choice of two coffees stays those two when the period grows
     or a new bag is opened. */
  const picked = (pick, id) => (pick.only ? pick.ids.includes(id) : !pick.ids.includes(id));
  const flipPick = (pick, id) => ({ only: pick.only, ids: pick.ids.includes(id) ? pick.ids.filter(x => x !== id) : pick.ids.concat(id) });

  /* The coffees and the recipes of a list of cups, with how many cups: those
     of the home's codes first, in their order, then the coffees drunk last
     and the recipes most brewed. */
  function daysOptions(cups, codes) {
    const coffees = {}, recipes = {}, last = {};
    cups.forEach(e => {
      const c = e.coffee_id, r = recipeOf(e);
      if (c) { coffees[c] = (coffees[c] || 0) + 1; if (!last[c] || String(e.date_time) > last[c]) last[c] = String(e.date_time); }
      if (r) recipes[r] = (recipes[r] || 0) + 1;
    });
    const order = (counts, head, by) => head.filter(id => counts[id]).concat(Object.keys(counts).filter(id => !head.includes(id)).sort(by)).map(id => ({ id: id, n: counts[id] }));
    return {
      coffees: order(coffees, codes.coffees, (a, b) => last[b].localeCompare(last[a]) || a.localeCompare(b)),
      recipes: order(recipes, codes.recipes, (a, b) => recipes[b] - recipes[a] || a.localeCompare(b)),
    };
  }

  /* An old coffee is grey, an old recipe a small dot: two of them chosen
     together could not be told apart. In a chosen view they borrow the
     colours and the shapes nobody shown wears; the others keep theirs. */
  function lentCodes(codes, coffees, recipes) {
    const lend = (ids, of, all, own) => {
      const used = new Set(ids.map(of).filter(own)), free = all.filter(v => !used.has(v)), lent = new Map();
      ids.forEach(id => { if (!own(of(id)) && free.length) lent.set(id, free.shift()); });
      return id => (lent.has(id) ? lent.get(id) : of(id));
    };
    return {
      coffees: codes.coffees, recipes: codes.recipes,
      colour: lend(coffees, codes.colour, Array.from({ length: COLOURS }, (_, i) => i + 1), v => v > 0),
      shape: lend(recipes, codes.shape, SHAPES.map((_, i) => i), v => v >= 0),
    };
  }

  /* What is written under each day: "month" (its number and its month),
     "week" (its weekday), "day" (its number alone) or "". Over months, the
     Mondays, unless a month starts right beside; the first one written says
     its month. */
  function axisLabels(days) {
    if (days.length <= LONG_DAYS) return days.map(d => (d.date.getDate() === 1 ? "month" : "week"));
    const starts = days.map((d, i) => (d.date.getDate() === 1 ? i : -1)).filter(i => i >= 0);
    let said = false;
    return days.map((d, i) => {
      const month = starts.includes(i);
      if (!month && (d.date.getDay() !== 1 || starts.some(s => Math.abs(s - i) < 5))) return "";
      const kind = month || !said ? "month" : "day";
      said = true;
      return kind;
    });
  }

  /* The last `n` days, today last: for each, its cups in the order they were
     drunk and the average of the rated analysable ones. */
  function lastDays(exts, analyzable, now, n) {
    const count = n || DAYS;
    const ok = new Set(analyzable.map(e => e.id));
    const today = new Date(now || new Date()); today.setHours(12, 0, 0, 0);
    const by = {};
    exts.forEach(e => { const k = dayOf(e.date_time); (by[k] = by[k] || []).push(e); });
    return Array.from({ length: count }, (_, i) => {
      const d = new Date(today); d.setDate(d.getDate() - (count - 1 - i));
      const key = localDateKey(d);
      const cups = (by[key] || []).slice().sort((a, b) => String(a.date_time).localeCompare(String(b.date_time)));
      const notes = cups.filter(e => rated(e) && ok.has(e.id)).map(e => Number(e.score_10));
      return { key: key, date: d, cups: cups, mean: notes.length ? average(notes) : null, rated: notes.length };
    });
  }

  /* Where a cup stands across its day's column, 0 to 1 of the whole chart:
     alone in the middle, several side by side, never past the column. */
  function cupX(day, j, n, days) {
    const step = n <= 1 ? 0 : Math.min(0.26, 0.8 / n);
    return ((day + 0.5) + (j - (n - 1) / 2) * step) / days;
  }

  /* The score scale shared by the home's charts: from a point under the
     lowest score to 10, four points tall at least. */
  function scoreScale(scores) {
    const list = scores.filter(Number.isFinite);
    const low = list.length ? Math.min(Math.floor(Math.min(...list)) - 1, 6) : 5;
    return { low: Math.max(0, low), high: 10 };
  }

  // ---------- The matrix (pure) ----------

  /* THE MEASURE (v9.66): what a cell says of its cups. "avg", their average
     (the default); "best", the best cup; "last", the average of the three
     latest (fewer when the cell has fewer). An unknown measure reads as the
     average. The figure keeps the name `avg` in a cell whatever the measure,
     and `n` stays the number of cups the cell holds (what a click opens). */
  const MEASURES = ["avg", "best", "last"], LAST_CUPS = 3;
  function measured(cups, measure) {
    const scores = cups.map(e => Number(e.score_10));
    if (measure === "best") return Math.max(...scores);
    if (measure === "last") {
      return average(cups.slice().sort((a, b) => String(b.date_time || "").localeCompare(String(a.date_time || ""))).slice(0, LAST_CUPS).map(e => Number(e.score_10)));
    }
    return average(scores);
  }

  /* The figure of each recipe on each coffee (its average, unless another
     measure is asked), over the rated analysable cups. Rows are recipes (the
     most brewed first), columns coffees. A cell: { avg, n } or null. The best
     cell of each column is flagged. */
  function recipeMatrix(cups, coffees, recipes, measure) {
    const cell = {};
    cups.filter(rated).forEach(e => {
      const k = recipeOf(e) + "\u0000" + e.coffee_id;
      (cell[k] = cell[k] || []).push(e);
    });
    const rows = recipes.map(r => ({ recipe: r, cells: coffees.map(c => {
      const list = cell[r + "\u0000" + c];
      return list ? { avg: measured(list, measure), n: list.length, best: false } : null;
    }) })).filter(row => row.cells.some(Boolean));
    coffees.forEach((c, i) => {
      const col = rows.map(row => row.cells[i]).filter(Boolean);
      if (col.length < 2) return;
      const top = Math.max(...col.map(x => x.avg));
      col.filter(x => x.avg === top).forEach(x => { x.best = true; });
    });
    return rows;
  }

  /* THE WHOLE LOGBOOK (v9.57): which coffees and which recipes the matrix
     shows, and in which order. The coffees and recipes of the last 60 days
     come first, in the order of the home's codes (so the colours and the
     shapes stay at the head); then every other coffee that has a rated cup,
     the one drunk last first, and every other recipe, the most brewed first.
     `cups`: the analysable cups. */
  function matrixAxes(cups, codes) {
    const last = {}, count = {};
    cups.filter(rated).forEach(e => {
      if (e.coffee_id && (!last[e.coffee_id] || String(e.date_time) > last[e.coffee_id])) last[e.coffee_id] = String(e.date_time);
      const r = recipeOf(e);
      if (r) count[r] = (count[r] || 0) + 1;
    });
    const coffees = codes.coffees.slice();
    Object.keys(last).filter(id => !coffees.includes(id))
      .sort((a, b) => last[b].localeCompare(last[a]) || a.localeCompare(b)).forEach(id => coffees.push(id));
    const recipes = codes.recipes.slice();
    Object.keys(count).filter(r => !recipes.includes(r))
      .sort((a, b) => count[b] - count[a] || a.localeCompare(b)).forEach(r => recipes.push(r));
    return { coffees: coffees, recipes: recipes, recent: codes.coffees.length };
  }

  /* THE CHOICE (v9.64): the coffees and the recipes left once those Chris
     unticked are out, in the same order. `hidden`: { coffees, recipes },
     two lists of what he hid; a name that is no longer in the logbook hides
     nothing. Says too how many of each are hidden. */
  function matrixShown(axes, hidden) {
    const hc = new Set((hidden && hidden.coffees) || []), hr = new Set((hidden && hidden.recipes) || []);
    const coffees = axes.coffees.filter(id => !hc.has(id)), recipes = axes.recipes.filter(r => !hr.has(r));
    return { coffees: coffees, recipes: recipes, hiddenCoffees: axes.coffees.length - coffees.length, hiddenRecipes: axes.recipes.length - recipes.length };
  }

  /* THE WATER (v9.65, Chris: « juste un seul choix d'eau, par défaut
     toujours Aquafina, comme ça ça exclut l'eau que j'achète pas souvent »):
     the cups brewed with one water. A cup that names no water counts with
     the first one (TOOLS.WATERS), as every cup did before the water had a
     name: no cup leaves the matrix for a field left empty. */
  function cupsOfWater(cups, water) {
    const first = TOOLS.WATERS[0];
    return cups.filter(e => (e.water_name || first) === water);
  }

  /* THE MARGINS (v9.57): the average of each recipe over the coffees shown,
     of each coffee over the recipes shown, and of them all. { avg, n } or
     null, like a cell. `rows` is what recipeMatrix returned. */
  function matrixTotals(cups, coffees, rows, measure) {
    const shown = new Set(rows.map(r => r.recipe));
    const list = cups.filter(e => rated(e) && coffees.includes(e.coffee_id) && shown.has(recipeOf(e)));
    const mean = l => (l.length ? { avg: measured(l, measure), n: l.length } : null);
    return {
      rows: rows.map(r => mean(list.filter(e => recipeOf(e) === r.recipe))),
      cols: coffees.map(c => mean(list.filter(e => e.coffee_id === c))),
      all: mean(list),
    };
  }

  /* THE OPTIONS OF A RECIPE THAT HAS SOME (v9.55): the Tetsu 4:6 split by
     the options its cups were brewed with ("sweet-heavy", recipe_variant),
     only those already used, the most brewed first. Same cells as the matrix,
     the best option of each coffee flagged when it has two to compare. A cup
     saved without options counts as the default, as the entry would have
     brewed it.
     `family` (v9.76): the row of a family of recipes, split by the recipe
     each cup was brewed with; its code is that recipe's name. */
  /* THE SUB-VARIANT OF A CUP (v9.88), the key the filter hides it by: the
     recipe of a family ("f:" and the cup's own recipe, The Coffee
     Chronicler's Recipe (Sweet)), or the option of a recipe that has some
     ("v:", the recipe, its code: the Tetsu 4:6). "" for a plain recipe.
     `families`: the recipes whose cups split by their own recipe, the
     family's head included (its plain cups are its « Classique »). */
  function familiesOf(cups) {
    return new Set(cups.filter(e => e.recipe && recipeOf(e) && e.recipe !== recipeOf(e)).map(recipeOf));
  }
  function variantKey(e, families) {
    const r = recipeOf(e);
    if (!r) return "";
    if (families.has(r)) return "f:" + e.recipe;
    return ((UI.findRecipe && UI.findRecipe(r)) || {}).has_variants ? "v:" + r + "|" + (TETSU.clean(e.recipe_variant) || TETSU.DEFAULT) : "";
  }
  /* The sub-variants the filter offers: those of a recipe brewed in two of
     them at least, with their rated cups; a single one is the recipe itself. */
  function variantChoices(cups, recipes, families) {
    const by = {};
    cups.filter(rated).forEach(e => {
      const k = variantKey(e, families);
      if (!k) return;
      const r = recipeOf(e), m = (by[r] = by[r] || {});
      m[k] = m[k] || { key: k, recipe: r, family: k[0] === "f", code: k[0] === "f" ? e.recipe : k.slice(k.indexOf("|") + 1), water: Number(e.water_g) || 0, n: 0 };
      m[k].n++;
    });
    const out = {};
    recipes.forEach(r => {
      const list = Object.values(by[r] || {}).sort((p, q) => q.n - p.n || p.key.localeCompare(q.key));
      if (list.length > 1) out[r] = list;
    });
    return out;
  }

  function variantRows(cups, coffees, recipe, measure, family) {
    const codeOf = family ? e => e.recipe : e => TETSU.clean(e.recipe_variant) || TETSU.DEFAULT;
    const mine = cups.filter(e => rated(e) && recipeOf(e) === recipe && coffees.includes(e.coffee_id));
    const count = {};
    mine.forEach(e => { const k = codeOf(e); count[k] = (count[k] || 0) + 1; });
    const codes = Object.keys(count).sort((p, q) => count[q] - count[p] || p.localeCompare(q));
    const rows = codes.map(code => ({ code, family: !!family, n: count[code], water: (mine.find(e => codeOf(e) === code && Number(e.water_g) > 0) || {}).water_g || 0,
      cells: coffees.map(c => {
        const list = mine.filter(e => codeOf(e) === code && e.coffee_id === c);
        return list.length ? { avg: measured(list, measure), n: list.length, best: false } : null;
      }) }));
    coffees.forEach((c, i) => {
      const col = rows.map(row => row.cells[i]).filter(Boolean);
      if (col.length < 2) return;
      const top = Math.max(...col.map(x => x.avg));
      col.filter(x => x.avg === top).forEach(x => { x.best = true; });
    });
    return rows;
  }

  // ---------- A bag's line (pure) ----------

  const DAY_MS = 86400000;
  /* The grams of a bag over time, from what is left now back to its opening.
     `cups`: { date_time, grams } of this bag; `since`: the day it was opened
     (or counted by hand); `left`: the grams left now. Times are days from
     `since`, as numbers. Returns the steps (a point before and after each
     cup, the bag never above its own start), today's time, and where the
     dashed line ends when the bag has a pace (`perDay` grams). */
  function bagLine(left, cups, since, now, perDay) {
    const t0 = new Date(String(since).slice(0, 10) + "T00:00").getTime();
    const at = dt => (new Date(String(dt).slice(0, 16)).getTime() - t0) / DAY_MS;
    const list = (cups || []).filter(c => Number(c.grams) > 0).map(c => ({ t: Math.max(0, at(c.date_time)), g: Number(c.grams) })).sort((a, b) => a.t - b.t);
    const today = Math.max(0, (new Date(now).getTime() - t0) / DAY_MS);
    let g = Math.max(0, Number(left) || 0) + list.reduce((s, c) => s + c.g, 0);
    const steps = [{ t: 0, g: g }];
    list.forEach(c => { steps.push({ t: c.t, g: g }); g = Math.max(0, g - c.g); steps.push({ t: c.t, g: g }); });
    steps.push({ t: Math.max(today, list.length ? list[list.length - 1].t : 0), g: g });
    const end = perDay > 0 && g > 0 ? today + g / perDay : null;
    return { steps: steps, start: steps[0].g, left: g, today: today, end: end };
  }

  // ---------- Drawing ----------

  const pc = v => (v * 100).toFixed(2) + "%";
  const coffeeName = id => { const c = DATA.state.coffees.find(x => x.id === id); return c ? I18N.tr(c.name) : ""; };
  const shortDay = dt => new Date(String(dt).slice(0, 10) + "T12:00").toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" });

  // A mark at a place of the plot: a nested svg (it takes percentages), its shape inside.
  function mark(codes, e, x, y, extra) {
    const s = codes.shape(recipeOf(e));
    const tip = [shortDay(e.date_time) + " " + String(e.date_time).slice(11, 16), coffeeName(e.coffee_id), I18N.tr(recipeOf(e)),
      rated(e) ? fmtRating(Number(e.score_10)) : I18N.t("not_rated_yet"), Number(e.failed) ? I18N.t("botched_badge") : "", UI.blendWords(e)].filter(Boolean).join(" · ");
    return '<svg class="hc-pt c' + codes.colour(e.coffee_id) + (rated(e) ? "" : " open") + '" x="' + pc(x) + '" y="' + pc(y) + '" width="1" height="1" overflow="visible" data-spot-cup="' +
      titleAttr(e.id) + '"' + (extra || "") + "><title>" + escapeHtml(tip) + '</title><circle class="hc-hit" r="11"></circle>' +
      (s >= 0 ? SHAPES[s] : '<circle r="3"></circle>') + "</svg>";
  }
  const glyph = s => '<svg class="hc-glyph" viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
    (s >= 0 ? SHAPES[s] : '<circle r="3"></circle>') + "</svg>";

  // The horizontal lines of a score scale, and their figures beside the plot.
  function scoreLines(scale, y) {
    let lines = "", labels = "";
    const step = scale.high - scale.low > 6 ? 2 : 1;
    for (let v = Math.ceil(scale.low) + (step === 2 && Math.ceil(scale.low) % 2 ? 1 : 0); v <= scale.high; v += step) {
      lines += '<line class="hc-grid" x1="0" x2="100%" y1="' + pc(y(v)) + '" y2="' + pc(y(v)) + '"></line>';
      labels += '<span style="top:' + pc(y(v)) + '">' + v + "</span>";
    }
    return { lines: lines, labels: '<div class="hc-yaxis" aria-hidden="true">' + labels + "</div>" };
  }

  // ---------- The days (30 by default) ----------

  /* WHAT CHRIS CHOSE (v10.02), kept on this device: for the coffees and for
     the recipes, a pick (see `picked`), and the period. Dates typed by hand
     are for this visit only: the home must not open weeks later on a month
     long gone. */
  const DAYS_KEY = "home-days-view";
  let daysView = null, datesView = null, daysDemo = false;
  function readDaysView() {
    // The demo has coffees of its own: it starts with everything on, and its choice is not kept.
    const demo = !!DATA.state.demoActive;
    if (daysView && demo === daysDemo) return daysView;
    daysDemo = demo; datesView = null;
    let v = null;
    try { v = demo ? null : JSON.parse(localStorage.getItem(DAYS_KEY) || "null"); } catch (e) { v = null; }
    const pick = p => ({ only: !!(p && p.only), ids: p && Array.isArray(p.ids) ? p.ids.filter(x => typeof x === "string") : [] });
    daysView = { period: v && PERIODS.includes(v.period) && v.period !== "dates" ? v.period : PERIOD_DEFAULT, coffees: pick(v && v.coffees), recipes: pick(v && v.recipes) };
    return daysView;
  }
  function writeDaysView() {
    if (daysDemo) return;
    try { localStorage.setItem(DAYS_KEY, JSON.stringify({ period: daysView.period, coffees: daysView.coffees, recipes: daysView.recipes })); } catch (e) { /* this visit only */ }
  }

  // The switch of the period and, on « Dates », its two fields.
  function daysPeriodHtml(view, range) {
    const field = (which, key) => "<label>" + escapeHtml(I18N.t(key)) + ' <input type="date" data-days-date="' + which + '" value="' + titleAttr(range[which]) + '"></label>';
    return '<div class="hd-period"><div class="hm-measure" role="radiogroup" aria-label="' + titleAttr(I18N.t("hc_days_period")) + '">' +
      PERIODS.map(p => '<button type="button" role="radio" aria-checked="' + (p === view.period ? "true" : "false") + '" data-days-period="' + p + '">' +
        escapeHtml(/^\d+$/.test(p) ? I18N.t("hc_days_short", { n: p }) : I18N.t("hc_days_" + p)) + "</button>").join("") + "</div>" +
      (view.period === "dates" ? '<span class="hd-dates">' + field("from", "hc_days_from") + field("to", "hc_days_to") + "</span>" : "") + "</div>";
  }

  /* The legend is the filter: a chip per coffee (its colour) and per recipe
     (its shape) brewed over the period, pressed when shown, with its cups;
     and in front, all of them or none, to keep only one or two. */
  function daysPickHtml(options, view, codes, shown) {
    const row = (kind, label, ids, pick, glyphOf, nameOf) => {
      const named = ids.filter(o => nameOf(o.id));
      if (!named.length) return "";
      const on = named.filter(o => picked(pick, o.id)).length;
      const every = (attr, word, off) => '<button type="button" class="hd-every" ' + attr + '="' + kind + '"' + (off ? " disabled" : "") + ">" + escapeHtml(I18N.t(word)) + "</button>";
      return '<div class="hd-row" role="group" aria-label="' + titleAttr(label) + '"><span class="hc-legend-label">' + escapeHtml(label) + "</span>" +
        (named.length > 1 ? '<span class="hd-everys">' + every("data-days-all", "hc_days_all_" + kind, on === named.length) + every("data-days-none", "hc_days_none_" + kind, !on) + "</span>" : "") +
        named.map(o => '<button type="button" class="hm-chip" aria-pressed="' + (picked(pick, o.id) ? "true" : "false") + '" data-days-' + (kind === "coffees" ? "coffee" : "recipe") + '="' + titleAttr(o.id) + '" title="' +
          titleAttr(nameOf(o.id)) + '">' + glyphOf(o.id) + "<span>" + escapeHtml(nameOf(o.id)) + "</span><small>" + o.n + "</small></button>").join("") + "</div>";
    };
    const code = (id, pick) => (picked(pick, id) ? shown : codes);
    return '<div class="hd-legend">' +
      row("coffees", I18N.t("hc_legend_coffees"), options.coffees, view.coffees, id => '<i class="hc-dot c' + code(id, view.coffees).colour(id) + '" aria-hidden="true"></i>', coffeeName) +
      row("recipes", I18N.t("hc_legend_recipes"), options.recipes, view.recipes, r => glyph(code(r, view.recipes).shape(r)), r => I18N.tr(r)) + "</div>";
  }

  /* The card in three parts, each rewritten alone: typing a date must not
     replace the field under the fingers. */
  function daysParts(o, codes) {
    const kept = readDaysView();
    const view = { period: datesView ? "dates" : kept.period, coffees: kept.coffees, recipes: kept.recipes };
    const range = daysRange(view.period, datesView, o.exts, o.now);
    const every = lastDays(o.exts, o.analyzable, range.end, range.n).flatMap(d => d.cups);
    const options = daysOptions(every, codes);
    const cupsKept = o.exts.filter(e => picked(view.coffees, e.coffee_id || "") && picked(view.recipes, recipeOf(e)));
    const days = lastDays(cupsKept, o.analyzable, range.end, range.n);
    const cups = days.flatMap(d => d.cups);
    // The 30 days with everything on keep the home's codes; a choice may lend the free ones.
    const plain = view.period === PERIOD_DEFAULT && cups.length === every.length;
    const seen = plain ? codes : lentCodes(codes, options.coffees.map(c => c.id).filter(id => picked(view.coffees, id)), options.recipes.map(r => r.id).filter(r => picked(view.recipes, r)));
    const n = range.n, long = n > LONG_DAYS;
    const title = view.period === "all" ? I18N.t("hc_days_title_all") : view.period === "dates" ? I18N.t("hc_days_title_dates", { a: shortDay(range.from), z: shortDay(range.to) }) : I18N.t("hc_days_title", { n: view.period });
    const heading = "<h3>" + escapeHtml(title) + "</h3>";
    const period = daysPeriodHtml(view, { from: range.from, to: range.to });
    const none = key => '<p class="hc-none">' + escapeHtml(I18N.t(key)) + "</p>";
    if (!every.length) return { head: heading, period: period, body: none(view.period === PERIOD_DEFAULT ? "hc_days_none" : "hc_days_none_period") };
    const pick = daysPickHtml(options, view, codes, seen);
    if (!cups.length) return { head: heading, period: period, body: none("hc_pick_none") + pick };
    const scores = cups.filter(rated).map(e => Number(e.score_10));
    const waiting = cups.some(e => !rated(e));
    const scale = scoreScale(scores);
    const top = 0.07, bottom = waiting ? 0.8 : 0.93;
    const y = v => top + (1 - (v - scale.low) / (scale.high - scale.low)) * (bottom - top);
    const g = scoreLines(scale, y);
    const todayKey = localDateKey(o.now);
    let svg = g.lines;
    days.forEach((d, i) => {
      if (d.key === todayKey) svg += '<rect class="hc-today" x="' + pc(i / n) + '" y="0" width="' + pc(1 / n) + '" height="100%"></rect>';
      // Over months, a line where each month starts.
      else if (long && i && d.date.getDate() === 1) svg += '<line class="hc-split" x1="' + pc(i / n) + '" x2="' + pc(i / n) + '" y1="0" y2="100%"></line>';
    });
    if (waiting) svg += '<line class="hc-split" x1="0" x2="100%" y1="' + pc(0.86) + '" y2="' + pc(0.86) + '"></line>';
    // The day's average, a line through the days that have one.
    const means = days.map((d, i) => (d.mean === null ? null : { x: (i + 0.5) / n, y: y(d.mean) })).filter(Boolean);
    for (let i = 1; i < means.length; i++) {
      svg += '<line class="hc-mean" style="--i:' + i + '" x1="' + pc(means[i - 1].x) + '" y1="' + pc(means[i - 1].y) + '" x2="' + pc(means[i].x) + '" y2="' + pc(means[i].y) + '"></line>';
    }
    let k = 0;
    days.forEach((d, i) => d.cups.forEach((e, j) => {
      svg += mark(seen, e, cupX(i, j, d.cups.length, n), rated(e) ? y(Number(e.score_10)) : 0.93, ' style="--i:' + Math.min(k++, 60) + '"');
    }));
    /* A failed cup or a blend shows on the chart, but leaves the average, like
       the day's point and the coffee's card (v10.01). */
    const ok = new Set(o.analyzable.map(e => e.id));
    const counted = cups.filter(e => rated(e) && ok.has(e.id)).map(e => Number(e.score_10));
    const mean = counted.length ? average(counted) : null;
    const words = cups.length === every.length ? I18N.t("home_week_cups", { n: cups.length, s: plural(cups.length) }) : I18N.t("hc_days_of", { n: cups.length, s: plural(cups.length), t: every.length });
    const figures = '<span class="hc-figures"><b>' + escapeHtml(words) + "</b>" +
      (mean !== null ? '<span class="hw-sep" aria-hidden="true">·</span>' + escapeHtml(I18N.t("home_week_avg", { m: fmtRating(mean) })) : "") +
      (means.length > 1 ? '<span class="hc-meankey"><i aria-hidden="true"></i>' + escapeHtml(I18N.t("hc_days_mean")) + "</span>" : "") + "</span>";
    // Under each column its day; the first of a month says the month, the others their weekday. Over months, the Mondays only.
    const labels = axisLabels(days);
    const axis = '<div class="hc-xaxis" aria-hidden="true" style="--n:' + n + '">' + days.map((d, i) => '<span class="' + (d.key === todayKey ? "today" : "") +
      (labels[i] === "month" ? " first" : "") + '">' + (labels[i] ? "<b>" + d.date.getDate() + "</b><small>" +
      (labels[i] === "day" ? "" : escapeHtml(d.date.toLocaleDateString(I18N.locale(), labels[i] === "month" ? { month: "short" } : { weekday: "narrow" }))) + "</small>" : "") + "</span>").join("") + "</div>";
    const label = I18N.t("hc_days_aria", { p: title, n: cups.length, s: plural(cups.length), m: mean === null ? "·" : fmtRating(mean) });
    /* The plot and its days slide together on a narrow card (css/home.css opens
       them on the last days): a floor width per day, 30 columns do not fit a phone. */
    return {
      head: heading + figures, period: period,
      body: '<div class="hc-scroll"><div class="hc-wide' + (long ? " long" : "") + '" style="--w:' + Math.round(n * (long ? 7 : 22)) + 'px"><div class="hc-plot hc-plot-days">' + g.labels +
        (waiting ? '<span class="hc-wait" aria-hidden="true">' + escapeHtml(I18N.t("hc_days_wait")) + "</span>" : "") +
        '<svg class="hc-svg" role="img" aria-label="' + titleAttr(label) + '" width="100%" height="100%">' + svg + "</svg></div>" + axis + "</div></div>" + pick,
    };
  }

  // Writes what changed of the card; `typing`: the fields of the dates are left as they are.
  function drawDays(typing) {
    const card = $("#home-days");
    if (!drawn || !card) return;
    const p = daysParts(drawn.ctx, drawn.codes);
    put(card, '<div class="card-head" data-part="head"></div><div data-part="period"></div><div data-part="body"></div>');
    const part = name => card.querySelector('[data-part="' + name + '"]');
    const was = card.querySelector(".hc-scroll"), at = was ? was.scrollLeft : 0, width = was ? was.scrollWidth : 0;
    put(part("head"), p.head);
    if (typing) written.set(part("period"), p.period); else put(part("period"), p.period);
    if (!put(part("body"), p.body)) return;
    // A chip keeps the days where the finger had slid them; another period opens on its last days.
    const now = card.querySelector(".hc-scroll");
    if (now && at && now.scrollWidth === width) now.scrollLeft = at;
  }

  function daysClick(card, target) {
    const b = target.closest && target.closest("[data-days-period], [data-days-coffee], [data-days-recipe], [data-days-all], [data-days-none]");
    if (!b || !drawn) return;
    const attr = ["data-days-period", "data-days-coffee", "data-days-recipe", "data-days-all", "data-days-none"].find(a => b.hasAttribute(a));
    const id = b.getAttribute(attr), v = readDaysView();
    if (attr === "data-days-period") {
      if (id === "dates") {
        // The two fields start on the period in sight.
        if (!datesView) { const r = daysRange(v.period, null, drawn.ctx.exts, drawn.ctx.now); datesView = { from: r.from, to: r.to }; }
      } else { datesView = null; v.period = id; }
    } else if (attr === "data-days-all") v[id] = { only: false, ids: [] };
    else if (attr === "data-days-none") v[id] = { only: true, ids: [] };
    else {
      const kind = attr === "data-days-coffee" ? "coffees" : "recipes";
      v[kind] = flipPick(v[kind], id);
    }
    writeDaysView();
    drawDays();
    // The card was redrawn: the focus goes back where it was.
    const same = Array.from(card.querySelectorAll("[" + attr + "]")).find(el => el.getAttribute(attr) === id);
    const again = same && !same.disabled ? same : card.querySelector(attr === "data-days-all" ? '[data-days-none="' + id + '"]' : '[data-days-all="' + id + '"]');
    if (again && typeof again.focus === "function") again.focus({ preventScroll: true });
  }
  function daysTyped(card) {
    const read = which => { const el = card.querySelector('[data-days-date="' + which + '"]'); return el ? el.value : ""; };
    const from = read("from"), to = read("to");
    // A year being typed passes through 0002 and 0020: not a date yet.
    if (!datesView || ![from, to].every(d => /^[12]\d{3}-\d\d-\d\d$/.test(d) && d >= "2000")) return;
    datesView = { from: from, to: to };
    drawDays(true);
  }

  // ---------- The matrix ----------

  /* v9.57: the whole logbook, not the four coffees and six recipes of the
     last 60 days. The bounds are only there against a logbook gone wild; a
     card too narrow for its columns slides sideways (css/home.css). */
  const MATRIX_COFFEES = 14, MATRIX_RECIPES = 16;
  // From this many coffees on, the matrix takes half of a wide home instead of its third.
  const MATRIX_WIDE_FROM = 6;
  let matrixCols = 0;
  // The accent, stronger with the score: pale at 5 and under, full from 9.
  const tint = m => Math.round(Math.max(0.1, Math.min(1, (m - 5) / 4)) * 62);
  // "sucré · corps plein", and the pours as small bars, to scale (as the chip of js/ui-guide.js).
  const variantWords = (code, family) => (family ? (UI.familyOption ? UI.familyOption(UI.findRecipe(code)) || code : code) : UI.variantLabel ? UI.variantLabel(code) : code);
  function variantBars(v) {
    if (v.family) return "";
    const { v40, v60 } = TETSU.parse(v.code);
    return '<span class="vchip-bars" aria-hidden="true">' + TETSU.pours(Number(v.water) > 0 ? Number(v.water) : 225, v40, v60)
      .map((p, i) => '<i class="' + (i < 2 ? "a" : "b") + '" style="flex:' + p + ' 1 0"></i>').join("") + "</span>";
  }
  /* WHAT CHRIS HID (v9.64): two lists, kept on this device like the period
     of Analyses (a phone and a wide screen do not hold the same matrix). */
  const HIDDEN_KEY = "home-matrix-hidden";
  let hiddenMemo = null, pickOpen = false, pickAll = { coffees: [], recipes: [], variants: {} };
  /* The water chosen (v9.65): NOT kept, on purpose. A look at the rare water
     must not leave the home on it: each opening starts on the first water. */
  let pickWater = "";
  const DROP = '<svg class="hc-glyph" viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M0 -6.6C2.7 -3.2 4.7 -0.8 4.7 1.9a4.7 4.7 0 0 1-9.4 0C-4.7 -0.8-2.7 -3.2 0 -6.6Z"></path></svg>';
  function readHidden() {
    if (hiddenMemo) return hiddenMemo;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "null"); } catch (e) { v = null; }
    const list = l => (Array.isArray(l) ? l.filter(x => typeof x === "string") : []);
    hiddenMemo = { coffees: list(v && v.coffees), recipes: list(v && v.recipes), variants: list(v && v.variants) };
    return hiddenMemo;
  }
  function writeHidden(h) {
    hiddenMemo = { coffees: h.coffees.slice(), recipes: h.recipes.slice(), variants: (h.variants || []).slice() };
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenMemo)); } catch (e) { /* this visit only */ }
  }
  /* The measure chosen (v9.66): kept on this device, like the lists above.
     The switch that sets it is always in sight and says where it stands. */
  const MEASURE_KEY = "home-matrix-measure";
  let measureMemo = "";
  function readMeasure() {
    if (measureMemo) return measureMemo;
    let v = "";
    try { v = localStorage.getItem(MEASURE_KEY) || ""; } catch (e) { v = ""; }
    measureMemo = MEASURES.includes(v) ? v : MEASURES[0];
    return measureMemo;
  }
  function writeMeasure(m) {
    measureMemo = MEASURES.includes(m) ? m : MEASURES[0];
    try { localStorage.setItem(MEASURE_KEY, measureMemo); } catch (e) { /* this visit only */ }
  }
  // Three positions, one pressed: the average, the best cup, the three latest.
  function measureHtml(measure) {
    return '<div class="hm-measure" role="radiogroup" aria-label="' + titleAttr(I18N.t("hc_measure")) + '">' +
      MEASURES.map(m => '<button type="button" role="radio" aria-checked="' + (m === measure ? "true" : "false") + '" data-measure="' + m + '" title="' + titleAttr(I18N.t("hc_measure_" + m + "_title")) + '">' +
        escapeHtml(I18N.t("hc_measure_" + m)) + "</button>").join("") + "</div>";
  }
  const PICK_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M2 4h12M4.5 8h7M7 12h2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path></svg>';
  /* The chips: one per coffee (its colour) and per recipe (its shape),
     pressed when shown. Two shortcuts at the foot. Since v9.65, first, one
     chip per water with its rated cups, a single one checked; a water no cup
     was brewed with cannot be chosen. */
  function pickHtml(all, hidden, codes, open, forced, waters) {
    const hc = new Set(hidden.coffees), hr = new Set(hidden.recipes), hv = new Set(hidden.variants || []);
    const chip = (attr, id, on, mark, name) => '<button type="button" class="hm-chip" aria-pressed="' + (on ? "true" : "false") + '" ' + attr + '="' + titleAttr(id) + '" title="' + titleAttr(name) + '">' +
      mark + "<span>" + escapeHtml(name) + "</span></button>";
    /* v9.88: under a recipe shown, a smaller chip for each of its
       sub-variants, with its rated cups: unticked, its cups leave the matrix. */
    const subChips = r => (hr.has(r) || !all.variants[r] ? "" : all.variants[r].map(v => {
      const words = variantWords(v.code, v.family);
      return '<button type="button" class="hm-chip hm-vchip" aria-pressed="' + (hv.has(v.key) ? "false" : "true") + '" data-pick-variant="' + titleAttr(v.key) + '" title="' +
        titleAttr(I18N.t("hc_pick_variant_title", { r: I18N.tr(r), v: words, n: v.n, s: plural(v.n) })) + '">' + variantBars(v) + "<span>" + escapeHtml(words) + "</span><small>" + v.n + "</small></button>";
    }).join(""));
    const singles = Object.values(all.variants).flat().filter(v => v.n === 1 && !hv.has(v.key) && !hr.has(v.recipe));
    const group = (label, chips) => '<div class="hm-pick-group" role="group" aria-label="' + titleAttr(label) + '"><span class="hc-legend-label">' + escapeHtml(label) + "</span>" + chips + "</div>";
    // « Open coffees only » is offered when it would change something.
    const openOnly = all.coffees.some(id => open.includes(id)) && all.coffees.some(id => open.includes(id) === hc.has(id));
    const any = all.coffees.some(id => hc.has(id)) || all.recipes.some(r => hr.has(r)) || Object.values(all.variants).flat().some(v => hv.has(v.key));
    const water = '<div class="hm-pick-group" role="radiogroup" aria-label="' + titleAttr(I18N.t("hc_pick_water")) + '"><span class="hc-legend-label">' + escapeHtml(I18N.t("hc_pick_water")) + "</span>" +
      waters.list.map(w => '<button type="button" class="hm-chip hm-water" role="radio" aria-checked="' + (w.name === waters.chosen ? "true" : "false") + '" data-pick-water="' + titleAttr(w.name) + '"' +
        (!w.n && w.name !== waters.chosen ? " disabled" : "") + ' title="' + titleAttr(I18N.t("hc_pick_water_title", { w: w.name, n: w.n, s: plural(w.n) })) + '">' + DROP + "<span>" + escapeHtml(w.name) + "</span><small>" + w.n + "</small></button>").join("") + "</div>";
    return '<div class="hm-pick" id="hm-pick"' + (pickOpen || forced ? "" : " hidden") + ">" + water +
      (all.coffees.length ? group(I18N.t("hc_legend_coffees"), all.coffees.map(id => chip("data-pick-coffee", id, !hc.has(id), '<i class="hc-dot c' + codes.colour(id) + '" aria-hidden="true"></i>', coffeeName(id))).join("")) : "") +
      (all.recipes.length ? group(I18N.t("hc_legend_recipes"), all.recipes.map(r => chip("data-pick-recipe", r, !hr.has(r), glyph(codes.shape(r)), I18N.tr(r)) + subChips(r)).join("")) : "") +
      (openOnly || any || singles.length ? '<p class="hm-pick-foot">' + (openOnly ? '<button type="button" class="link-card" data-pick-open>' + escapeHtml(I18N.t("hc_pick_open_only")) + "</button>" : "") +
        (singles.length ? '<button type="button" class="link-card" data-pick-singles>' + escapeHtml(I18N.t("hc_pick_singles", { n: singles.length, s: plural(singles.length) })) + "</button>" : "") +
        (any ? '<button type="button" class="link-card" data-pick-all>' + escapeHtml(I18N.t("hc_pick_all")) + "</button>" : "") + "</p>" : "") + "</div>";
  }
  function matrixHtml(o, codes) {
    matrixCols = 0;
    // What a cell can count: a rated cup of a coffee that still has a name, brewed with a recipe.
    const countable = o.analyzable.filter(e => rated(e) && recipeOf(e) && coffeeName(e.coffee_id));
    if (!countable.length) return "";
    // One water at a time (v9.65): the first one, unless a chip chose another for this visit.
    const names = TOOLS.waterChoices(o.exts);
    const chosen = names.includes(pickWater) ? pickWater : TOOLS.WATERS[0];
    const waters = { chosen: chosen, list: names.map(n => ({ name: n, n: cupsOfWater(countable, n).length })) };
    const brewed = cupsOfWater(o.analyzable, chosen);
    const aside = countable.length - cupsOfWater(countable, chosen).length;
    const axes = matrixAxes(brewed, codes);
    /* A coffee deleted since has no name: no column for it. Nor for a coffee
       brewed with another water only (an open coffee not brewed yet keeps its
       empty column, as before). */
    const here = new Set(brewed.filter(rated).map(e => e.coffee_id)), known = new Set(countable.map(e => e.coffee_id));
    const named = axes.coffees.filter(id => coffeeName(id) && (here.has(id) || !known.has(id)));
    // Everything this water can show: what the chips offer.
    const ofNamed = brewed.filter(e => named.includes(e.coffee_id));
    const all = { coffees: named, recipes: recipeMatrix(ofNamed, named, axes.recipes).map(r => r.recipe) };
    const families = familiesOf(ofNamed);
    all.variants = variantChoices(ofNamed, all.recipes, families);
    pickAll = all;
    const hidden = readHidden();
    const shown = matrixShown(all, hidden);
    // v9.88: the cups of an unticked sub-variant leave the cells and the margins.
    const hv = new Set(Object.values(all.variants).flat().map(v => v.key).filter(k => hidden.variants.includes(k)));
    const kept = hv.size ? brewed.filter(e => !hv.has(variantKey(e, families))) : brewed;
    const hiddenVariants = Object.values(all.variants).flat().filter(v => hv.has(v.key) && shown.recipes.includes(v.recipe)).length;
    const nHidden = shown.hiddenCoffees + shown.hiddenRecipes + hiddenVariants;
    const coffees = shown.coffees.slice(0, MATRIX_COFFEES);
    const measure = readMeasure();
    const rows = recipeMatrix(kept.filter(e => coffees.includes(e.coffee_id)), coffees, shown.recipes, measure).slice(0, MATRIX_RECIPES);
    const empty = !rows.length || !coffees.length;
    matrixCols = coffees.length;
    const totals = matrixTotals(kept, coffees, rows, measure);
    // A tooltip says what its figure is: the key of the measure, the plain one for the average.
    const tipKey = k => (measure === MEASURES[0] ? k : k + "_" + measure);
    // Another water than the first one is a filter too, and the button shows it.
    const filtered = nHidden > 0 || chosen !== TOOLS.WATERS[0];
    const old = id => codes.colour(id) === 0;
    // The button says how many are hidden: a figure in a badge, the words in its title (the head is narrow).
    const pickTip = I18N.t("hc_pick_aria") + (nHidden ? " (" + I18N.t("hc_pick_hidden", { n: nHidden, s: plural(nHidden) }) + ")" : "") +
      // Cups of another water set aside: the button says which water, and how many (no subtitle since v9.66).
      (aside ? ". " + I18N.t("hc_matrix_sub_water", { w: chosen, n: aside, s: plural(aside) }) : "");
    const head = '<div class="card-head"><h3>' + escapeHtml(I18N.t("hc_matrix_title")) + '</h3><button type="button" class="hm-pick-btn' + (filtered ? " on" : "") + '" data-pick-toggle aria-expanded="' +
      (pickOpen || empty ? "true" : "false") + '" aria-controls="hm-pick" title="' + titleAttr(pickTip) + '" aria-label="' + titleAttr(pickTip) + '">' + PICK_ICON + "<span>" + escapeHtml(I18N.t("hc_pick_btn")) + "</span>" +
      (nHidden ? '<small aria-hidden="true">' + nHidden + "</small>" : "") + "</button></div>" +
      /* No subtitle (v9.66, Chris: « ça prend de la place pour rien »): the
         switch of the measure takes its line, and nothing when all is unticked. */
      (empty ? "" : measureHtml(measure)) + pickHtml(all, hidden, codes, o.open || [], empty, waters);
    // Everything unticked: the chips stay, to tick some back.
    if (empty) return head + '<p class="hc-none">' + escapeHtml(I18N.t("hc_pick_none")) + "</p>";
    const cols = coffees.map(id => '<span class="hm-col' + (old(id) ? " old" : "") + '" role="columnheader" title="' + titleAttr(coffeeName(id)) + '"><i class="hc-dot c' + codes.colour(id) +
      '" aria-hidden="true"></i><span>' + escapeHtml(coffeeName(id)) + "</span></span>").join("") +
      '<span class="hm-col hm-total-head" role="columnheader"><span>' + escapeHtml(I18N.t(shown.hiddenCoffees ? "hc_matrix_shown_coffees" : "hc_matrix_all_coffees")) + "</span></span>";
    // A margin's cell: the average of a whole row or column, which opens its cups too.
    const total = (t, attrs, tip) => (t
      ? '<button type="button" class="hm-cell hm-total" role="cell" style="--t:' + tint(t.avg) + '%"' + attrs + ' title="' + titleAttr(tip) + '" aria-label="' + titleAttr(tip) +
        '"><b>' + fmtRating(t.avg) + "</b><small>" + t.n + "</small></button>"
      : '<span class="hm-cell hm-total none" role="cell">·</span>');
    const totalTip = (what, t) => (t ? I18N.t(tipKey("hc_total_title"), { w: what, m: fmtRating(t.avg), n: t.n, s: plural(t.n) }) : "");
    const cups = kept.filter(e => coffees.includes(e.coffee_id));
    const body = rows.map((row, ri) => {
      const recipe = I18N.tr(row.recipe);
      /* v9.55: the Tetsu 4:6 says its options, discreetly. One option used:
         its bars and its words under the recipe's name. Several: a thin row
         for each, under the recipe's own, its cells smaller. */
      // v9.76: a family's row splits by the recipe of its cups, as the 4:6 by its options.
      const family = cups.some(e => e.recipe && e.recipe !== row.recipe && recipeOf(e) === row.recipe);
      const variants = family ? variantRows(cups, coffees, row.recipe, measure, true)
        : (UI.findRecipe(row.recipe) || {}).has_variants ? variantRows(cups, coffees, row.recipe, measure) : [];
      const only = variants.length === 1 ? variants[0] : null;
      const head = '<span class="hm-row" role="rowheader" title="' + titleAttr(recipe + (only ? " · " + variantWords(only.code, only.family) : "")) + '">' + glyph(codes.shape(row.recipe)) +
        (only ? '<span class="hm-name"><span>' + escapeHtml(recipe) + '</span><small class="hm-var">' + variantBars(only) +
          "<span>" + escapeHtml(variantWords(only.code, only.family)) + "</span></small></span>" : "<span>" + escapeHtml(recipe) + "</span>") + "</span>";
      const cells = (list, extra) => list.map((c, i) => {
        const name = coffeeName(coffees[i]), r = recipe + (extra ? ", " + variantWords(extra.code, extra.family) : "");
        if (!c) return '<span class="hm-cell none' + (extra ? " hm-mini" : "") + '" role="cell" title="' + titleAttr(I18N.t("hc_cell_none", { c: name, r })) + '">·</span>';
        const tip = I18N.t(tipKey("hc_cell_title"), { c: name, r, m: fmtRating(c.avg), n: c.n, s: plural(c.n) });
        return '<button type="button" class="hm-cell' + (c.best ? " best" : "") + (extra ? " hm-mini" : "") + '" role="cell" style="--t:' + tint(c.avg) + '%" data-matrix-coffee="' + titleAttr(coffees[i]) +
          '" data-matrix-recipe="' + titleAttr(row.recipe) + '" title="' + titleAttr(tip) + '" aria-label="' + titleAttr(tip) + '"><b>' + fmtRating(c.avg) + "</b><small>" + c.n + "</small></button>";
      }).join("");
      const subs = variants.length > 1 ? variants.map(v => '<span class="hm-row hm-sub" role="rowheader" title="' + titleAttr(recipe + " · " + variantWords(v.code, v.family) + (v.family ? "" : " (" + TETSU.signature(v.water || 225, v.code) + " g)")) + '">' +
        variantBars(v) + "<span>" + escapeHtml(variantWords(v.code, v.family)) + "</span></span>" + cells(v.cells, v) + '<span class="hm-gap" aria-hidden="true"></span>').join("") : "";
      const t = totals.rows[ri];
      return head + cells(row.cells, null) + total(t, ' data-matrix-recipe="' + titleAttr(row.recipe) + '"', totalTip(recipe, t)) + subs;
    }).join("");
    // The foot: each coffee over all its recipes, and the whole in the corner.
    const foot = '<span class="hm-row hm-total-row" role="rowheader"><span>' + escapeHtml(I18N.t(shown.hiddenRecipes ? "hc_matrix_shown_recipes" : "hc_matrix_all_recipes")) + "</span></span>" +
      coffees.map((id, i) => total(totals.cols[i], ' data-matrix-coffee="' + titleAttr(id) + '"', totalTip(coffeeName(id), totals.cols[i]))).join("") +
      (totals.all ? '<span class="hm-cell hm-total hm-all" role="cell" style="--t:' + tint(totals.all.avg) + '%" title="' + titleAttr(totalTip(I18N.t(nHidden || aside ? "hc_matrix_shown" : "hc_matrix_everything"), totals.all)) +
        '"><b>' + fmtRating(totals.all.avg) + "</b><small>" + totals.all.n + "</small></span>" : '<span class="hm-cell hm-total none" role="cell">·</span>');
    /* The grid slides sideways when the card is too narrow for its columns,
       the recipes' names staying in place (css/home.css). */
    return head + '<div class="hm-scroll"><div class="hm-grid" role="table" aria-label="' + titleAttr(I18N.t("hc_matrix_title")) + '" style="--cols:' + coffees.length + '">' +
      '<span class="hm-corner" aria-hidden="true"></span>' + cols + body + foot + "</div></div>";
  }

  // ---------- The bags, until when ----------

  const STOCK_BACK = 45, STOCK_AHEAD = 60;
  const dayMonth = d => d.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" });
  /* One line per open bag whose size is known. The days run from the oldest
     opening (45 days back at most) to the latest end (60 days ahead at
     most); the grams go up to the fullest bag. */
  function stockHtml(o, codes) {
    const rows = (typeof UI.stockData === "function" ? UI.stockData() : []).filter(s => s.leftover > 0);
    const todayKey = localDateKey(o.now);
    const bags = rows.map(s => {
      const id = s.coffee.id, stock = DATA.bagStock(id, UI.fallbacks.dose);
      if (!stock) return null;
      // Counted by hand: the line starts from the count (the cups before it belong to another story).
      const since = stock.corrected ? String(stock.corrected).slice(0, 10) : (stock.since || todayKey);
      // A blend (v9.56) counts on both its bags, each for its own grams.
      const cups = o.exts.filter(e => TOOLS.drawsFrom(e, id) && (stock.corrected ? String(e.date_time) > String(stock.corrected) : dayOf(e.date_time) >= since))
        .map(e => ({ date_time: e.date_time, grams: TOOLS.gramsFrom(e, id, UI.fallbacks.dose) }));
      /* The pace reads every cup of the bag, count or not (v10.27), as « Mes
         cafés » does (js/ui-shelf.js): the same bag ended on two different days. */
      const start = stock.since || todayKey;
      const all = o.exts.filter(e => TOOLS.drawsFrom(e, id) && dayOf(e.date_time) >= start)
        .map(e => ({ date_time: e.date_time, grams: TOOLS.gramsFrom(e, id, UI.fallbacks.dose) }));
      const pace = BAGS.pace(all, start, todayKey, undefined, UI.awayPeriods());
      // v9.80: the roast's window, when the bag says its roast date.
      const win = BAGS.roastWindow(stock.roastDate, s.coffee.roast);
      return { id: id, since: since, pace: pace, win: win, line: bagLine(s.leftover, cups, since, o.now, pace ? pace.perDay : 0) };
    }).filter(Boolean);
    if (!bags.length) return "";
    // One clock for all the bags: days from today (negative before).
    const t0 = b => new Date(b.since + "T00:00").getTime();
    const day0 = new Date(o.now).getTime();
    const rel = (b, t) => (t0(b) + t * DAY_MS - day0) / DAY_MS;
    const relKey = k => (new Date(k + "T00:00").getTime() - day0) / DAY_MS;
    // The roast and the end of the window widen the days too (v9.80), within the same bounds.
    const from = Math.max(-STOCK_BACK, Math.min(...bags.map(b => rel(b, 0)), ...bags.filter(b => b.win).map(b => relKey(b.win.roast)), -1));
    const to = Math.min(STOCK_AHEAD, Math.max(...bags.map(b => (b.line.end === null ? 3 : rel(b, b.line.end))), ...bags.filter(b => b.win).map(b => relKey(b.win.until)), 3) + 1);
    const top = Math.max(...bags.map(b => b.line.start), 1);
    const x = d => Math.max(0, Math.min(1, (d - from) / (to - from)));
    const y = g => 0.06 + (1 - g / top) * 0.88;
    let svg = "", labels = "";
    const step = top > 300 ? 100 : 50;
    for (let g = 0; g <= top; g += step) {
      svg += '<line class="hc-grid" x1="0" x2="100%" y1="' + pc(y(g)) + '" y2="' + pc(y(g)) + '"></line>';
      labels += '<span style="top:' + pc(y(g)) + '">' + g + "</span>";
    }
    svg += '<line class="hc-now" x1="' + pc(x(0)) + '" x2="' + pc(x(0)) + '" y1="0" y2="100%"></line>';
    bags.forEach(b => {
      const cls = "c" + codes.colour(b.id);
      const s = b.line.steps;
      for (let i = 1; i < s.length; i++) {
        svg += '<line class="hk-line ' + cls + '" x1="' + pc(x(rel(b, s[i - 1].t))) + '" y1="' + pc(y(s[i - 1].g)) + '" x2="' + pc(x(rel(b, s[i].t))) + '" y2="' + pc(y(s[i].g)) + '"></line>';
      }
      if (b.line.end !== null) {
        svg += '<line class="hk-ahead ' + cls + '" x1="' + pc(x(0)) + '" y1="' + pc(y(b.line.left)) + '" x2="' + pc(x(rel(b, b.line.end))) + '" y2="' + pc(y(0)) + '"></line>' +
          '<circle class="hk-end ' + cls + '" cx="' + pc(x(rel(b, b.line.end))) + '" cy="' + pc(y(0)) + '" r="4"></circle>';
      }
      svg += '<circle class="hk-now ' + cls + '" cx="' + pc(x(0)) + '" cy="' + pc(y(b.line.left)) + '" r="4.5"></circle>';
    });
    const date = d => { const t = new Date(o.now); t.setDate(t.getDate() + Math.round(d)); return t; };
    const axis = '<div class="hc-taxis" aria-hidden="true"><span class="start" style="left:0">' + escapeHtml(dayMonth(date(from))) + '</span><span class="now" style="left:' + pc(x(0)) + '">' +
      escapeHtml(I18N.t("date_today").toLowerCase()) + '</span><span class="end" style="left:100%">' + escapeHtml(dayMonth(date(to))) + "</span></div>";
    /* THE WINDOWS (v9.80): one thin lane per bag whose roast date is known,
       on the same days as the drawing. Grey while it rests, its colour
       when it is at its best, paler while still good; a dot on the roast. */
    const span = (a, z, cls) => { const l = x(relKey(a)), r = x(relKey(z)); return r > l ? '<i class="' + cls + '" style="left:' + pc(l) + ";width:" + pc(r - l) + '"></i>' : ""; };
    /* The roast's date UNDER its dot, like a tick on an axis (v9.86): beside
       it, it sat on the hatched rest and could not be read. Centred on the
       dot, flush with the side near either end. */
    const roastLabel = (l, text) => '<em class="roast-at' + (l < 0.04 ? " at-start" : l > 0.96 ? " at-end" : "") + '" style="left:' + pc(l) + '">' + escapeHtml(text) + "</em>";
    const lanes = bags.filter(b => b.win).map(b => {
      const w = b.win, inRange = relKey(w.roast) >= from;
      const tip = I18N.t("hc_win_tip", { c: coffeeName(b.id), r: dayMonth(new Date(w.roast + "T12:00")), a: dayMonth(new Date(w.from + "T12:00")),
        z: dayMonth(new Date(w.to + "T12:00")), u: dayMonth(new Date(w.until + "T12:00")) });
      return '<div class="hk-lane c' + codes.colour(b.id) + (inRange ? " has-roast" : "") + '" title="' + titleAttr(tip.replace(/\.\.$/, ".")) + '">' + span(w.roast, w.from, "rest") + span(w.from, w.to, "best") + span(w.to, w.until, "fade") +
        (inRange ? '<b class="roast" style="left:' + pc(x(relKey(w.roast))) + '"></b>' + roastLabel(x(relKey(w.roast)), dayMonth(new Date(w.roast + "T12:00"))) : "") + "</div>";
    }).join("");
    const lanesHtml = lanes ? '<div class="hk-lanes" aria-hidden="true"><span class="hk-lanes-key">' + escapeHtml(I18N.t("hc_win_key")) + "</span>" + lanes +
      '<i class="hk-lanes-now" style="left:' + pc(x(0)) + '"></i></div>' : "";
    const list = '<ul class="hk-list">' + bags.map(b => {
      // The same day as « Mes cafés » (js/ui-shelf.js), which rounds up.
      const end = b.line.end === null ? null : new Date(BAGS.finishDay(b.line.left, b.pace.perDay, todayKey) + "T12:00");
      const w = b.win, dm = k => dayMonth(new Date(k + "T12:00"));
      const winText = w ? I18N.t("hc_win_line", { r: dm(w.roast), a: dm(w.from), z: dm(w.to) }) : "";
      return '<li><button type="button" class="hk-bag" data-sheet="' + titleAttr(b.id) + '"><i class="hc-dot c' + codes.colour(b.id) + '" aria-hidden="true"></i>' +
        '<span class="hk-name">' + escapeHtml(coffeeName(b.id)) + "</span><b>" + Math.round(b.line.left) + " g</b>" +
        '<span class="hk-pace">' + escapeHtml(b.pace ? I18N.t("cf_fact_pace_v", { g: fmtDecimal(b.pace.perDay, 1) }) : I18N.t("hc_stock_no_pace")) + "</span>" +
        '<span class="hk-until">' + escapeHtml(end ? I18N.t("hc_stock_until", { d: dayMonth(end) }) : "") + "</span>" +
        (winText ? '<span class="hk-win">' + escapeHtml(winText) + "</span>" : "") + "</button></li>";
    }).join("") + "</ul>";
    // Two parts: the drawing, and the figures of each bag (side by side on a wide card).
    return '<div class="card-head"><h3>' + escapeHtml(I18N.t("hc_stock_title")) + '</h3></div><p class="hc-sub">' + escapeHtml(I18N.t("hc_stock_sub")) + "</p>" +
      '<div class="hk-parts"><div class="hk-draw"><div class="hc-plot hc-plot-small"><div class="hc-yaxis" aria-hidden="true">' + labels + '</div><svg class="hc-svg" role="img" aria-label="' +
      titleAttr(I18N.t("hc_stock_aria", { n: bags.length, s: plural(bags.length) })) + '" width="100%" height="100%">' + svg + "</svg></div>" + axis + lanesHtml + "</div>" + list + "</div>";
  }

  // ---------- Render and wiring ----------

  /* Rewritten only when what a card says changed: a sync answering twice
     must not restart the marks arriving. */
  const written = new WeakMap();
  function put(el, html) {
    if (!el) return false;
    el.hidden = !html;
    if (written.get(el) === html) return false;
    written.set(el, html);
    el.innerHTML = html;
    return true;
  }

  /* THE LATEST CUPS FILL THE GAP (v9.57). On two columns the matrix, now the
     whole logbook, is often taller than the last cup and the six latest cups
     beside it. The rows waiting behind the six (LATEST_MORE, js/ui-last-cup.js)
     show, as many as the gap holds; on one column, or with a short matrix,
     none does. Measured, so called after every render and when the home
     changes width. */
  function fitLatest() {
    const main = $(".home-main"), side = $("#home-side");
    const more = Array.from(document.querySelectorAll("#latest-list tr.more"));
    if (!main || !side || !more.length) return;
    more.forEach(tr => { tr.hidden = true; });
    const a = main.getBoundingClientRect(), b = side.getBoundingClientRect();
    const row = document.querySelector("#latest-list tr:not(.more)");
    const rowH = row ? row.getBoundingClientRect().height : 0;
    // Side by side only: stacked, the side starts under the main column.
    if (!(rowH > 0) || !(b.left > a.left + 40) || $("#home-matrix").hidden) return;
    const n = Math.floor((b.height - a.height) / rowH);
    more.slice(0, Math.max(0, n)).forEach(tr => { tr.hidden = false; });
  }

  // Called by renderHome with what the dashboard already computed.
  function renderHomeCharts(o) {
    const now = new Date();
    const open = typeof UI.stockData === "function" ? UI.stockData().filter(s => s.leftover > 0).map(s => s.coffee.id) : [];
    const codes = homeCodes(o.exts, open, now);
    const ctx = { exts: o.exts, analyzable: o.analyzable, now: now, open: open };
    drawn = { ctx: ctx, codes: codes };
    drawDays();
    drawMatrix();
    put($("#home-stock"), stockHtml(ctx, codes));
  }

  /* The matrix alone, again: after a render, and after each chip (v9.64).
     While the chips are open the card keeps its width, so a chip does not
     slide away under the finger; the width follows once they close. */
  let drawn = null;
  function drawMatrix() {
    if (!drawn) return;
    put($("#home-matrix"), matrixHtml(drawn.ctx, drawn.codes));
    // Many coffees: the matrix takes half of a wide home (css/home.css).
    const layout = $(".home-layout");
    if (layout && !pickOpen) layout.classList.toggle("matrix-wide", matrixCols >= MATRIX_WIDE_FROM);
    fitLatest();
  }

  /* A click on the filter: the button, a chip, a shortcut. Says whether it
     took the click. The focus goes back where it was: the card was redrawn. */
  const PICK_ATTRS = ["data-pick-toggle", "data-pick-water", "data-pick-coffee", "data-pick-recipe", "data-pick-variant", "data-pick-singles", "data-pick-open", "data-pick-all"];
  // The switch of the measure (v9.66): keeps the choice, redraws, gives the focus back.
  function measureClick(matrix, target) {
    const b = target.closest && target.closest("[data-measure]");
    if (!b) return false;
    const m = b.getAttribute("data-measure");
    if (m !== readMeasure()) { writeMeasure(m); drawMatrix(); }
    const again = matrix.querySelector('[data-measure="' + m + '"]');
    if (again && typeof again.focus === "function") again.focus({ preventScroll: true });
    return true;
  }
  function pickClick(matrix, target) {
    const b = target.closest && target.closest(PICK_ATTRS.map(a => "[" + a + "]").join(", "));
    if (!b) return false;
    const attr = PICK_ATTRS.find(a => b.hasAttribute(a));
    const id = b.getAttribute(attr);
    const h = readHidden(), next = { coffees: h.coffees.slice(), recipes: h.recipes.slice(), variants: h.variants.slice() };
    const flip = (list, v) => (list.includes(v) ? list.filter(x => x !== v) : list.concat(v));
    if (attr === "data-pick-toggle") pickOpen = !pickOpen;
    else if (attr === "data-pick-water") pickWater = id;
    else if (attr === "data-pick-coffee") next.coffees = flip(next.coffees, id);
    else if (attr === "data-pick-recipe") next.recipes = flip(next.recipes, id);
    else if (attr === "data-pick-variant") next.variants = flip(next.variants, id);
    // v9.88: every sub-variant brewed once leaves at once.
    else if (attr === "data-pick-singles") next.variants = next.variants.concat(Object.values(pickAll.variants || {}).flat().filter(v => v.n === 1 && !next.variants.includes(v.key)).map(v => v.key));
    else if (attr === "data-pick-open") next.coffees = pickAll.coffees.filter(c => !((drawn && drawn.ctx.open) || []).includes(c));
    else { next.coffees = []; next.recipes = []; next.variants = []; }
    if (attr !== "data-pick-toggle") pickOpen = true;
    if (attr !== "data-pick-toggle" && attr !== "data-pick-water") writeHidden(next);
    drawMatrix();
    const again = Array.from(matrix.querySelectorAll("[" + attr + "]")).find(el => el.getAttribute(attr) === id) || matrix.querySelector("[data-pick-toggle]");
    if (again && typeof again.focus === "function") again.focus({ preventScroll: true });
    return true;
  }

  function wireHomeCharts() {
    // The gap beside the matrix changes with the home's width.
    const layout = $(".home-layout");
    if (layout && typeof ResizeObserver === "function") {
      let frame = 0, width = 0;
      new ResizeObserver(entries => {
        const w = Math.round(entries[0].contentRect.width);
        if (w === width) return;
        width = w;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(fitLatest);
      }).observe(layout);
    }
    const card = $("#home-days");
    if (card) {
      card.addEventListener("click", ev => daysClick(card, ev.target));
      card.addEventListener("change", ev => { if (ev.target.closest && ev.target.closest("[data-days-date]")) daysTyped(card); });
    }
    const matrix = $("#home-matrix");
    if (matrix) matrix.addEventListener("click", ev => {
      if (measureClick(matrix, ev.target) || pickClick(matrix, ev.target)) return;
      const b = ev.target.closest && ev.target.closest("[data-matrix-coffee], [data-matrix-recipe]");
      if (!b) return;
      // The cups of that recipe on that coffee, in the journal; a margin's cell has only one of the two.
      const filters = {};
      if (b.getAttribute("data-matrix-coffee")) filters["h-coffee"] = b.getAttribute("data-matrix-coffee");
      if (b.getAttribute("data-matrix-recipe")) filters["h-search"] = b.getAttribute("data-matrix-recipe");
      UI.openHistoryOn(filters);
    });
  }

  Object.assign(UI, { homeCodes, lastDays, daysRange, picked, flipPick, daysOptions, lentCodes, axisLabels, cupX, scoreScale, measured, recipeMatrix, matrixAxes, matrixShown, cupsOfWater, matrixTotals, variantRows, familiesOf, variantKey, variantChoices, bagLine, fitLatest, renderHomeCharts, wireHomeCharts });
})();
