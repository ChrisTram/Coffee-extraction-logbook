/* THE SWITCH RECIPES SIDE BY SIDE (v9.98), first card of the Guide's recipes.
 *
 * Chris asked to compare six recipes, « pour quels cafés, quels résultats »,
 * and found the table that answered him « très clair ». The map of the
 * recipes (v9.78) says which roasts a recipe brews; this says what it DOES:
 * its course drawn on one time scale for all (valve open, valve closed, each
 * pour), what lands in the cup, which coffees, the trap to watch, and what it
 * gave him.
 *
 * The rows are read in each recipe's steps and source (recipes.js); the three
 * levels are landmarks between these recipes, not measures. The figures (ratio,
 * temperature, grind) come from his recipe as stored, the results from his
 * cups. The words are in the dictionaries (rc_*). */
"use strict";

(() => {

  const { $, titleAttr, analyzableExts, fmtDecimal, fmtDuration, average, liveRecipes } = UI;
  const esc = TOOLS.escapeHtml;

  /* In this order on screen, from clarity to body. `k`: the recipe's key in
     the dictionaries; `course`: [valve, from, to] in seconds, p open, i closed;
     `pours`: an instant, or [from, to] for a long one; `levels`: clarity,
     sweetness, body, out of 5; `span`: the time aimed at, null when it does not
     hold on his grinder (the Emi drains faster there, its note says so). */
  const COMPARED = [
    { id: "one-and-done", k: "oad", course: [["p", 0, 140]], pours: [0, 30, 60], levels: [5, 2, 1], span: [120, 150] },
    { id: "hoffmann-1cup", k: "hoff", course: [["p", 0, 180]], pours: [0, 45, 70, 90, 110], levels: [5, 2, 2], span: [165, 195] },
    { id: "emi-fukahori", k: "emi", course: [["i", 0, 30], ["p", 30, 140]], pours: [0, [30, 70]], levels: [4, 3, 2], span: null },
    { id: "neo-brew", k: "neo", course: [["p", 0, 150]], pours: [0, 15, 30, 45, 60, 75, 90, 105], levels: [3, 4, 3], span: [140, 165] },
    { id: "sherrycipe", k: "sherry", course: [["p", 0, 60], ["i", 60, 90], ["p", 90, 115]], pours: [0, 30, 60], levels: [3, 3, 2], span: [105, 125] },
    { id: "tetsu-devil", k: "tetsu", course: [["p", 0, 180]], pours: [0, 40, 75, 110, 145], levels: [3, 4, 4], span: [150, 210] },
    { id: "chronicler", k: "chron", course: [["p", 0, 45], ["i", 45, 120], ["p", 120, 180]], pours: [0, 45], levels: [3, 4, 3], span: [165, 195] },
    { id: "sweet", k: "sweet", course: [["p", 0, 25], ["i", 25, 120], ["p", 120, 180]], pours: [0, 45], levels: [2, 5, 3], span: [165, 195] },
    { id: "devil-switch", k: "devil", course: [["p", 0, 75], ["i", 75, 105], ["p", 105, 180]], pours: [0, 30, 75], levels: [2, 4, 3], span: [165, 195] },
    { id: "boen-switch", k: "boen", course: [["i", 0, 40], ["p", 40, 90], ["i", 90, 130], ["p", 130, 190]], pours: [0, 40, 90], levels: [3, 5, 4], span: [180, 210] },
    { id: "costaud-immersion", k: "imm", course: [["i", 0, 120], ["p", 120, 165]], pours: [0], levels: [1, 4, 4], span: [150, 180] },
    { id: "costaud-bloom", k: "bloom", course: [["i", 0, 150], ["p", 150, 210]], pours: [0, 45], levels: [1, 4, 5], span: [195, 225] },
  ];
  const SCALE = 240; // seconds across the drawing, the same for every row
  const LEVELS = ["clarity", "sugar", "body"];
  const ROAST_INDEX = { light: 0, medium_light: 1, medium: 2, medium_dark: 3, dark: 4 };

  /* THE COURSE: a bar per phase, full when the valve is closed (the map's
     code), a dot above at each pour, a line for a long one. */
  const x = t => Math.round((4 + t / SCALE * 232) * 10) / 10;
  function courseSvg(row, label) {
    const bars = row.course.map(([v, a, b]) => '<rect class="rc-' + v + '" x="' + (x(a) + 0.75) + '" y="11" width="' + Math.round((x(b) - x(a) - 1.5) * 10) / 10 + '" height="11" rx="2"/>').join("");
    const pours = row.pours.map(p => (Array.isArray(p)
      ? '<line class="rc-pour" x1="' + (x(p[0]) + 2) + '" x2="' + x(p[1]) + '" y1="5" y2="5"/>'
      : '<circle class="rc-drop" cx="' + (x(p) + 2) + '" cy="5" r="2.4"/>')).join("");
    const ticks = [60, 120, 180].map(t => '<line class="rc-tick" x1="' + x(t) + '" x2="' + x(t) + '" y1="24" y2="28"/>').join("");
    const words = row.course.map(([v, a, b]) => I18N.t(v === "p" ? "rm_mode_perc" : "rm_mode_imm") + " " + fmtDuration(a) + " > " + fmtDuration(b)).join(", ");
    return '<svg class="rc-course" viewBox="0 0 240 29" role="img" aria-label="' + titleAttr(label + " : " + words) + '"><title>' + esc(words) + "</title>" + bars + pours + ticks + "</svg>";
  }

  const levelsHtml = levels => '<dl class="rc-levels">' + levels.map((n, i) =>
    "<div><dt>" + esc(I18N.t("rc_lv_" + LEVELS[i])) + '</dt><dd role="img" aria-label="' + n + ' / 5">' +
    [1, 2, 3, 4, 5].map(k => '<i class="' + (k <= n ? "on" : "") + '"></i>').join("") + "</dd></div>").join("") + "</dl>";

  const median = list => { const s = [...list].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

  /* WHAT IT GAVE HIM: average, best cup and its coffee, the usual time set
     against the time aimed at. A time under 30 s is a slip of the stopwatch. */
  function results(r, row, exts) {
    const cups = exts.filter(e => e.recipe === r.name);
    const rated = cups.filter(e => e.score_10 !== "" && Number.isFinite(Number(e.score_10)));
    const times = cups.map(e => Number(e.total_time_s)).filter(t => t > 30);
    const best = rated.reduce((m, e) => (!m || Number(e.score_10) > Number(m.score_10) ||
      (Number(e.score_10) === Number(m.score_10) && e.date_time > m.date_time) ? e : m), null);
    const time = times.length >= 2 ? median(times) : null;
    return { n: rated.length, avg: rated.length ? average(rated.map(e => Number(e.score_10))) : null, best, time,
      drift: time === null || !row.span ? "" : time > row.span[1] + 5 ? "long" : time < row.span[0] - 5 ? "short" : "" };
  }
  function resultsHtml(s) {
    if (!s.n) return '<span class="rc-none">' + esc(I18N.t("rm_never")) + "</span>";
    const coffee = s.best && s.best._c ? s.best._c.coffee_name : "";
    return '<b class="rc-avg">' + fmtDecimal(s.avg, 1) + '</b> <span class="rc-n">' + esc(I18N.t("rc_cups", { n: s.n, s: s.n > 1 ? "s" : "" })) + "</span>" +
      (s.n > 1 && coffee ? '<small>' + esc(I18N.t("rc_best", { m: fmtDecimal(Number(s.best.score_10), 1), c: I18N.tr(coffee) })) + "</small>" : "") +
      (s.time !== null ? '<small class="' + (s.drift ? "rc-drift" : "") + '">' + esc(I18N.t("rc_time" + (s.drift ? "_" + s.drift : ""), { t: fmtDuration(s.time) })) + "</small>" : "");
  }

  /* The open coffees a recipe suits: one it names, or a roast where it
     shines and one of its processes (RECIPE_MAP, as the map under it). */
  function suited(r, open) {
    const m = RECIPE_MAP[r.id], paired = r.pairedCoffees || [];
    const made = p => Boolean(m) && m.process.includes(p === "anaerobic" ? "fermented" : p);
    return open.filter(o => paired.includes(o.c.name) ||
      (m && o.roast >= m.core[0] && o.roast <= m.core[1] && o.processes.some(made))).map(o => o.c);
  }

  // Which rows: the ones he brews, or all. His choice for the visit; three brewed at least to start on his.
  let mode = "";
  let html = "";
  function renderRecipeCompare() {
    const zone = $("#recipe-compare-zone");
    if (!zone) return;
    const live = liveRecipes(), exts = analyzableExts();
    const rows = COMPARED.map(row => ({ row, r: live.find(x => x.id === row.id) })).filter(o => o.r)
      .map(o => ({ ...o, s: results(o.r, o.row, exts) }));
    if (!rows.length) { zone.innerHTML = html = ""; return; }
    const brewed = rows.filter(o => o.s.n);
    const shown = (mode || (brewed.length >= 3 ? "mine" : "all")) === "mine" && brewed.length ? brewed : rows;
    const open = DATA.state.coffees.filter(c => c.active !== 0).map(c => {
      const st = DATA.bagStock(c.id, UI.fallbacks.dose), t = TOOLS.coffeeTraits(c);
      return st && st.remaining > 0 && ROAST_INDEX[t.roast] !== undefined ? { c, roast: ROAST_INDEX[t.roast], processes: t.processes } : null;
    }).filter(Boolean);
    const pill = (id, n) => '<button type="button" class="pill' + ((shown === brewed) === (id === "mine") ? " on" : "") + '" data-rc-mode="' + id +
      '" aria-pressed="' + ((shown === brewed) === (id === "mine")) + '">' + esc(I18N.t("rc_mode_" + id, { n })) + "</button>";
    const cell = (key, cls, body) => '<td class="' + cls + '" data-label="' + titleAttr(I18N.t(key)) + '">' + body + "</td>";
    const body = shown.map(({ row, r, s }) => {
      const name = UI.recipeChoiceText(r), mine = suited(r, open);
      const figures = [Number(r.dose) > 0 && Number(r.water) > 0 ? "1:" + fmtDecimal(Number(r.water) / Number(r.dose), 1) : "", r.temp ? r.temp + " °C" : "", I18N.t("rc_dial", { d: r.dial })].filter(Boolean).join(" · ");
      return '<tr><th scope="row"><button type="button" class="rc-name" data-rc-recipe="' + titleAttr(r.id) + '">' + esc(name) + "</button>" +
        courseSvg(row, name) + "<p>" + esc(I18N.t("rc_" + row.k + "_how")) + '</p><small class="rc-figures">' + esc(figures) + "</small></th>" +
        cell("rc_col_cup", "rc-cup", "<p>" + esc(I18N.t("rc_" + row.k + "_cup")) + "</p>" + levelsHtml(row.levels)) +
        cell("rm_for", "rc-for", "<p>" + esc(I18N.t("rc_" + row.k + "_for")) + "</p>" + (mine.length ? '<div class="rc-mine">' + mine.map(c =>
          '<button type="button" class="rm-coffee" data-sheet="' + titleAttr(c.id) + '">' + esc(I18N.tr(c.name)) + "</button>").join("") + "</div>" : "")) +
        cell("rc_col_watch", "rc-watch", "<p>" + esc(I18N.t("rc_" + row.k + "_watch")) + "</p>") +
        cell("rc_col_you", "rc-you", resultsHtml(s)) + "</tr>";
    }).join("");
    const next = '<details class="card map-card rc-card" id="recipe-compare" open><summary>' + esc(I18N.t("rc_title")) + "</summary>" +
      '<p class="card-note">' + esc(I18N.t("rc_note")) + "</p>" +
      (brewed.length && brewed.length < rows.length ? '<div class="rc-modes" role="group" aria-label="' + titleAttr(I18N.t("rc_modes")) + '">' + pill("mine", brewed.length) + pill("all", rows.length) + "</div>" : "") +
      '<table class="rc-table"><thead><tr><th scope="col">' + esc(I18N.t("rc_col_recipe")) + '</th><th scope="col">' + esc(I18N.t("rc_col_cup")) + '</th><th scope="col">' + esc(I18N.t("rm_for")) +
      '</th><th scope="col">' + esc(I18N.t("rc_col_watch")) + '</th><th scope="col">' + esc(I18N.t("rc_col_you")) + "</th></tr></thead><tbody>" + body + "</tbody></table>" +
      '<p class="rm-legend rc-legend"><span><i class="rc-key rc-key-p"></i>' + esc(I18N.t("rm_mode_perc")) + '</span><span><i class="rc-key rc-key-i"></i>' + esc(I18N.t("rm_mode_imm")) +
      '</span><span><i class="rc-key-drop"></i>' + esc(I18N.t("rc_legend_pour")) + "</span></p></details>";
    if (next === html && zone.firstChild) return; // nothing changed: the card keeps its state
    const was = zone.querySelector("details");
    const wasOpen = was ? was.open : true;
    zone.innerHTML = html = next;
    zone.querySelector("details").open = wasOpen;
    if (zone.dataset.wired) return;
    zone.dataset.wired = "1";
    zone.addEventListener("click", ev => {
      const m = ev.target.closest("[data-rc-mode]"), b = ev.target.closest("[data-rc-recipe]");
      if (m) {
        mode = m.dataset.rcMode;
        renderRecipeCompare();
        const again = zone.querySelector('[data-rc-mode="' + mode + '"]');
        if (again) again.focus();
      } else if (b) UI.showRecipe(b.dataset.rcRecipe);
    });
  }

  Object.assign(UI, { renderRecipeCompare, recipeCompareMath: { COMPARED, results, suited } });
})();
