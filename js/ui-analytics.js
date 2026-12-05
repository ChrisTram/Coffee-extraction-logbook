/* O1 (v9.21): THE ANALYSES PAGE.
 *
 * The analyses lived at the bottom of the dashboard, seven tabs and seven
 * drawings 2,900 px down. They now have a page of their own, with the period
 * at the top (7 jours, 30 jours, 3 mois, Tout) and a grid of tiles that open
 * large in place. Since v9.69 EVERY block of the page is a tile of that one
 * grid, a bento that js/ui-bento.js places without a hole:
 *
 *   - the period in bars, a bar per day (per week over three months, per
 *     month over everything), the height counting the cups, the tint saying
 *     their score;
 *   - every cup on its score, a row per coffee or per recipe (v9.68), the
 *     grinder map, your tastes (a taste opens its cups in the journal), the
 *     key figures: these follow the period;
 *   - the calendar and the 30 days chart keep their own window, and say so;
 *   - then every finding (the home shows one), the analyses in tabs (they
 *     follow the period too) and the drawings.
 *
 * NOTHING HERE RUNS AT BOOT. renderCurrentScreen calls renderAnalytics only
 * while the page is shown: the first opening builds it, Chart.js arrives on
 * demand (charts.js), and a data change while elsewhere costs nothing.
 *
 * The pure parts (the period, the bars, the strips, the tastes, the figures)
 * take their data as arguments: tools/home.test.mjs runs them. */
"use strict";

(() => {

  const { $, $$, titleAttr, localDateKey, fmtDecimal, average, nav, extsWithCalcs, analyzableExts, animateCounter } = UI;
  const escapeHtml = TOOLS.escapeHtml;
  const fmtRating = n => fmtDecimal(n, 1);
  const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hidden = () => typeof document.visibilityState === "string" && document.visibilityState === "hidden";
  const dayOf = dt => String(dt).slice(0, 10);
  const plural = n => (n > 1 ? "s" : "");

  // ---------- The period (pure) ----------

  const PERIODS = ["7", "30", "90", "all"];
  const PERIOD_KEY = "analytics-period";

  // The first day of the period, at midnight, or null for « Tout ».
  function periodStart(period, now) {
    const p = String(period);
    if (!PERIODS.includes(p) || p === "all") return null;
    const d = new Date(now || new Date());
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (Number(p) - 1));
    return d;
  }
  function inPeriod(list, start) {
    if (!start) return list.slice();
    const from = localDateKey(start);
    return list.filter(e => dayOf(e.date_time) >= from);
  }

  // ---------- The bars over time (pure) ----------

  /* One bucket per day over 7 and 30 days, per week (Monday) over three
     months, per month over everything. Each: its first and last day (to open
     it in the journal), its cups and the average of its rated ones. */
  function timeBars(exts, analyzable, period, now) {
    const p = String(period);
    const today = new Date(now || new Date()); today.setHours(0, 0, 0, 0);
    const unit = p === "all" ? "month" : p === "90" ? "week" : "day";
    const buckets = [];
    if (unit === "day") {
      const n = p === "7" ? 7 : 30;
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(today); d.setDate(d.getDate() - i);
        const k = localDateKey(d);
        buckets.push({ from: k, to: k, date: d });
      }
    } else if (unit === "week") {
      const monday = new Date(today); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      for (let i = 12; i >= 0; i--) {
        const a = new Date(monday); a.setDate(a.getDate() - i * 7);
        const b = new Date(a); b.setDate(b.getDate() + 6);
        buckets.push({ from: localDateKey(a), to: localDateKey(b), date: a });
      }
    } else {
      const first = exts.reduce((m, e) => (dayOf(e.date_time) < m ? dayOf(e.date_time) : m), localDateKey(today));
      const cursor = new Date(first.slice(0, 7) + "-01T12:00");
      const end = new Date(today.getFullYear(), today.getMonth(), 1, 12);
      // Never more than three years of bars: beyond that, a bar is a hair.
      const floor = new Date(end); floor.setMonth(floor.getMonth() - 35);
      if (cursor < floor) cursor.setTime(floor.getTime());
      while (cursor <= end) {
        const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12);
        buckets.push({ from: localDateKey(cursor), to: localDateKey(last), date: new Date(cursor) });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }
    const find = k => buckets.find(b => k >= b.from && k <= b.to);
    buckets.forEach(b => { b.n = 0; b.notes = []; });
    exts.forEach(e => { const b = find(dayOf(e.date_time)); if (b) b.n += 1; });
    analyzable.forEach(e => {
      if (e.score_10 === "" || e.score_10 === undefined) return;
      const b = find(dayOf(e.date_time));
      if (b) b.notes.push(Number(e.score_10));
    });
    buckets.forEach(b => { b.mean = b.notes.length ? average(b.notes) : null; delete b.notes; });
    // A day bar of a trip without a cup (v9.37) says so.
    const away = UI.awayPeriods ? UI.awayPeriods() : [];
    if (unit === "day") buckets.forEach(b => { b.away = !b.n && TOOLS.isAway(away, b.from); });
    return { unit: unit, bars: buckets };
  }

  // ---------- Coffees, tastes, figures (pure) ----------

  /* EVERY CUP ON ITS SCORE (v9.68). One group per coffee, or per recipe:
     its rated cups in the order they were drunk, their average, the worst
     and the best, and its last three (ringed on the drawing). Sorted by
     average, or by the number of cups. */
  const STRIP_LAST = 3, STRIP_STEP = 7.4, STRIP_PER_ROW = 3;
  function strips(cups, by, sort) {
    const groups = new Map();
    cups.forEach(e => {
      if (e.score_10 === "" || e.score_10 === undefined || e.score_10 === null) return;
      const key = by === "recipe" ? e.recipe : e.coffee_id;
      if (!key) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });
    return [...groups.entries()].map(([key, list]) => {
      const sorted = list.slice().sort((a, b) => String(a.date_time).localeCompare(String(b.date_time)));
      const scores = sorted.map(e => Number(e.score_10));
      return { key: key, cups: sorted, n: sorted.length, mean: average(scores), best: Math.max(...scores), worst: Math.min(...scores),
        last: sorted.slice(-STRIP_LAST).map(e => e.id) };
    }).sort((a, b) => (sort === "cups" ? b.n - a.n || b.mean - a.mean : b.mean - a.mean || b.n - a.n) || String(a.key).localeCompare(String(b.key)));
  }
  /* Where each cup of a group sits: the cups of one score (to the half
     point) pile up three by three over it. `rows` is the tallest pile. */
  function stripDots(cups) {
    const bins = new Map();
    cups.forEach(e => {
      const s = Math.round(Number(e.score_10) * 2) / 2;
      if (!bins.has(s)) bins.set(s, []);
      bins.get(s).push(e);
    });
    const dots = [];
    let rows = 1;
    bins.forEach((list, score) => {
      rows = Math.max(rows, Math.ceil(list.length / STRIP_PER_ROW));
      list.forEach((e, i) => dots.push({ cup: e, score: score, col: i % STRIP_PER_ROW - 1, row: Math.floor(i / STRIP_PER_ROW) }));
    });
    return { rows: rows, dots: dots };
  }

  /* The tastes ticked in the period, the most ticked first. NEW: a taste
     ticked for the very first time inside the period (there is no « new »
     over everything, nor in a logbook younger than the period). */
  function tasteCounts(periodExts, allExts, start, analyzable) {
    const count = new Map(), notes = new Map();
    // v9.69: each taste also says the average of its rated cups (the analysable ones, when given).
    const ok = analyzable ? new Set(analyzable.map(e => e.id)) : null;
    periodExts.forEach(e => String(e.descriptors || "").split("|").filter(Boolean).forEach(t => {
      count.set(t, (count.get(t) || 0) + 1);
      if (e.score_10 === "" || e.score_10 === undefined || (ok && !ok.has(e.id))) return;
      if (!notes.has(t)) notes.set(t, []);
      notes.get(t).push(Number(e.score_10));
    }));
    const firstSeen = new Map();
    allExts.forEach(e => String(e.descriptors || "").split("|").filter(Boolean).forEach(t => {
      const d = dayOf(e.date_time);
      if (!firstSeen.has(t) || d < firstSeen.get(t)) firstSeen.set(t, d);
    }));
    /* Nothing is new when the logbook itself starts inside the period: every
       taste would be, and the word would say nothing. */
    const firstCup = allExts.reduce((m, e) => (dayOf(e.date_time) < m ? dayOf(e.date_time) : m), "9999");
    const from = start && firstCup < localDateKey(start) ? localDateKey(start) : null;
    return [...count.entries()].map(([tag, n]) => ({ tag, n, isNew: !!from && firstSeen.get(tag) >= from, mean: notes.has(tag) ? average(notes.get(tag)) : null }))
      .sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
  }

  /* The key figures of the period. The days count from the period's start,
     or from the first cup for « Tout », so a daily average is a real one. */
  function keyFigures(exts, analyzable, start, now) {
    const today = new Date(now || new Date()); today.setHours(12, 0, 0, 0);
    const firstDay = start ? new Date(localDateKey(start) + "T12:00")
      : exts.length ? new Date(exts.reduce((m, e) => (dayOf(e.date_time) < m ? dayOf(e.date_time) : m), "9999") + "T12:00") : today;
    // The trips (v9.37) are not days without coffee: they leave the count.
    const awayN = TOOLS.awayDaysBetween(UI.awayPeriods ? UI.awayPeriods() : [], localDateKey(firstDay), localDateKey(today));
    const span = Math.max(1, Math.round((today - firstDay) / 86400000) + 1 - awayN);
    const rated = analyzable.filter(e => e.score_10 !== "" && e.score_10 !== undefined);
    const best = rated.slice().sort((a, b) => Number(b.score_10) - Number(a.score_10) || String(b.date_time).localeCompare(String(a.date_time)))[0];
    return {
      cups: exts.length,
      days: new Set(exts.map(e => dayOf(e.date_time))).size,
      span: span,
      mean: rated.length ? average(rated.map(e => Number(e.score_10))) : null,
      rated: rated.length,
      consistency: rated.length >= 2 ? TUNING.gapAtSameCoffee(analyzable) || 0 : null,
      caffeine: exts.reduce((s, e) => s + UI.caffeineOf(e), 0) / span,
      grams: exts.reduce((s, e) => s + (Number(e.dose_g) || 0), 0),
      coffees: new Set(exts.map(e => e.coffee_id).filter(Boolean)).size,
      best: best ? { id: best.id, score: Number(best.score_10) } : null,
    };
  }

  // ---------- State ----------

  const state = { period: "30", built: false, open: null, figures: {}, cups: null };
  function readPeriod() {
    try { const p = localStorage.getItem(PERIOD_KEY); if (PERIODS.includes(p)) return p; } catch (e) { /* default */ }
    return "30";
  }

  // ---------- The tiles, drawn ----------

  /* A tile is rewritten only when what it says changed: a sync answering
     twice must not replay its bars and its chips. */
  const written = new WeakMap();
  function put(el, html) {
    if (!el || written.get(el) === html) return false;
    written.set(el, html);
    el.innerHTML = html;
    return true;
  }

  const MONTH_TITLES = { 7: "an_month_title_7", 30: "an_month_title_30", 90: "an_month_title_90", all: "an_month_title_all" };
  const tint = m => (m === null ? 0.4 : Math.max(0.24, Math.min(1, (m - 4) / 5)));
  function bucketLabel(b, unit) {
    if (unit === "month") return b.date.toLocaleDateString(I18N.locale(), { month: "long", year: "numeric" });
    if (unit === "week") return I18N.t("an_week_of", { d: b.date.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" }) });
    return b.date.toLocaleDateString(I18N.locale(), { weekday: "long", day: "numeric", month: "long" });
  }
  function axisLabel(b, unit, count) {
    if (unit === "month") return b.date.toLocaleDateString(I18N.locale(), { month: "narrow" });
    if (unit === "week") return String(b.date.getDate());
    return count <= 7 ? b.date.toLocaleDateString(I18N.locale(), { weekday: "narrow" }) : String(b.date.getDate());
  }

  // `mean`: the period's average over its rated cups, the figure the key figures say too.
  function renderMonth(t, mean) {
    const body = $("#tile-month");
    if (!body) return;
    $("#tile-month-title").textContent = I18N.t(MONTH_TITLES[state.period]);
    const cups = t.bars.reduce((s, b) => s + b.n, 0);
    const notes = mean === undefined ? null : mean;
    $("#tile-month-meta").textContent = cups
      ? I18N.t(notes !== null ? "an_month_meta" : "an_month_meta_unrated", { n: cups, s: plural(cups), m: notes !== null ? fmtRating(notes) : "" })
      : I18N.t("an_empty_period");
    const max = Math.max(1, ...t.bars.map(b => b.n));
    /* v9.69: the height counts the cups and the tint says their score, or
       the other way round (the option of the tile). By score, the scale runs
       from 3 to 10. */
    const byScore = option("month_height") === "score";
    const tall = b => (!b.n ? 0.03 : byScore ? (b.mean === null ? 0.06 : Math.max(0.08, (Math.min(10, b.mean) - 3) / 7)) : Math.max(0.08, b.n / max));
    const full = b => (byScore ? 0.4 + 0.6 * b.n / max : tint(b.mean));
    const every = t.bars.length > 16 ? Math.ceil(t.bars.length / 10) : 1;
    const bars = t.bars.map((b, i) => {
      const title = b.n ? I18N.t(b.mean !== null ? "an_bar_rated" : "an_bar", { d: bucketLabel(b, t.unit), n: b.n, s: plural(b.n), m: b.mean !== null ? fmtRating(b.mean) : "" })
        : bucketLabel(b, t.unit) + " : " + (b.away ? I18N.t("away_day") : "0");
      return '<span class="an-bar' + (b.n ? "" : " zero") + (b.away ? " away" : "") + '" title="' + titleAttr(title) + '" style="--h:' +
        tall(b).toFixed(3) + ";--o:" + full(b).toFixed(2) + ";--i:" + i + '">' +
        '<i></i><small' + (i % every === 0 || i === t.bars.length - 1 ? "" : ' class="quiet"') + ">" +
        escapeHtml(axisLabel(b, t.unit, t.bars.length)) + "</small></span>";
    }).join("");
    const best = t.bars.filter(b => b.n).sort((a, b) => (b.mean === null ? -1 : b.mean) - (a.mean === null ? -1 : a.mean) || b.n - a.n)[0];
    const bestLine = best && best.mean !== null
      ? '<p class="an-more an-best-line">' + escapeHtml(I18N.t("an_month_best_" + t.unit, { d: bucketLabel(best, t.unit), n: best.n, s: plural(best.n), m: fmtRating(best.mean) })) +
        ' <button type="button" class="link-card" data-journal-from="' + best.from + '" data-journal-to="' + best.to + '">' + escapeHtml(I18N.t("an_month_open_journal")) + " ›</button></p>"
      : "";
    put(body, '<div class="an-opts">' + optionHtml("month_height") + '</div><div class="an-bars" data-unit="' + t.unit + '" style="--count:' + t.bars.length + '" role="img" aria-label="' +
      titleAttr($("#tile-month-title").textContent + ". " + $("#tile-month-meta").textContent) + '">' + bars + "</div>" +
      '<p class="an-more an-legend">' + escapeHtml(I18N.t(byScore ? "an_month_legend_score" : "an_month_legend")) + "</p>" + bestLine);
  }

  // ---------- The options of a tile (v9.68) ----------

  /* What a tile lets you choose, kept on this device: a small segmented
     control at the top of its body. The first value is the default. */
  const OPTIONS = { strips_by: ["coffee", "recipe"], strips_sort: ["mean", "cups"], month_height: ["cups", "score"], tastes_sort: ["count", "mean"] };
  const OPTIONS_KEY = "analytics-options";
  let options = null;
  function readOptions() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) || "{}") || {}; } catch (e) { saved = {}; }
    const o = {};
    Object.keys(OPTIONS).forEach(k => { o[k] = OPTIONS[k].includes(saved[k]) ? saved[k] : OPTIONS[k][0]; });
    return o;
  }
  function option(k) {
    if (!options) options = readOptions();
    return options[k];
  }
  function setOption(k, v) {
    if (!OPTIONS[k] || !OPTIONS[k].includes(v) || option(k) === v) return false;
    options[k] = v;
    try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(options)); } catch (e) { /* for this visit only */ }
    return true;
  }
  function optionHtml(k) {
    return '<div class="an-opt" role="radiogroup" aria-label="' + titleAttr(I18N.t("an_opt_" + k)) + '">' + OPTIONS[k].map(v =>
      '<button type="button" role="radio" aria-checked="' + (option(k) === v) + '" data-opt="' + k + '" data-value="' + v + '">' +
      escapeHtml(I18N.t("an_opt_" + k + "_" + v)) + "</button>").join("") + "</div>";
  }

  // ---------- Every cup on its score ----------

  /* A row per coffee (its colour, its badges, its sheet on a tap) or per
     recipe (the Guide on a tap): its cups as dots on the score axis, in
     their coffee's colour, the last three ringed, a line at the average,
     then the average in figures. A dot opens its cup. */
  const STRIP_SHOWN = 6;
  function renderStrips(analyzable, all) {
    const body = $("#tile-strips");
    if (!body) return;
    const by = option("strips_by");
    const title = $("#tile-strips-title");
    if (title) title.textContent = I18N.t("an_strips_title_" + by);
    const opts = '<div class="an-opts">' + optionHtml("strips_by") + optionHtml("strips_sort") + "</div>";
    const rows = strips(analyzable, by, option("strips_sort"));
    if (!rows.length) { put(body, opts + '<p class="an-none">' + escapeHtml(I18N.t("an_coffees_none")) + "</p>"); return; }
    const open = typeof UI.stockData === "function" ? UI.stockData().filter(s => s.leftover > 0).map(s => s.coffee.id) : [];
    const codes = UI.homeCodes(all, open, new Date());
    const coffeeOf = id => DATA.state.coffees.find(c => c.id === id);
    const nameOf = e => { const c = coffeeOf(e.coffee_id); return c ? c.name : (e._c ? e._c.coffee_name : ""); };
    const lo = Math.min(4, Math.floor(Math.min(...rows.map(g => g.worst))));
    const X = s => 14 + (Math.max(lo, Math.min(10, s)) - lo) / (10 - lo) * 300;
    const ticks = [];
    for (let v = lo; v <= 10; v++) ticks.push(v);
    const day = e => new Date(e.date_time).toLocaleDateString(I18N.locale(), { day: "numeric", month: "short" });
    const seen = new Set();
    const html = rows.map((g, i) => {
      const d = stripDots(g.cups), H = Math.max(26, d.rows * STRIP_STEP + 10);
      const dots = d.dots.map(p => {
        const e = p.cup, col = codes.colour(e.coffee_id);
        seen.add(col ? e.coffee_id : "");
        return '<circle class="cs-dot c' + col + (g.last.includes(e.id) ? " last" : "") + '" data-cup="' + titleAttr(e.id) + '" cx="' + (X(p.score) + p.col * STRIP_STEP).toFixed(1) +
          '" cy="' + (H - 6 - p.row * STRIP_STEP).toFixed(1) + '" r="3.1"><title>' +
          escapeHtml(I18N.t("an_strip_dot", { d: day(e), c: I18N.tr(nameOf(e)), r: e.recipe ? I18N.tr(e.recipe) : "", m: fmtRating(Number(e.score_10)) })) + "</title></circle>";
      }).join("");
      const grid = ticks.slice(1).map(v => '<line class="cs-grid" x1="' + X(v) + '" x2="' + X(v) + '" y1="0" y2="' + H + '"></line>').join("");
      let who;
      if (by === "recipe") {
        const r = UI.findRecipe(g.key);
        who = '<button type="button" class="cs-name"' + (r ? ' data-guide-recipe="' + titleAttr(r.id) + '"' : " disabled") + "><span>" + escapeHtml(I18N.tr(g.key)) + "</span></button>";
      } else {
        const c = coffeeOf(g.key), name = c ? c.name : nameOf(g.cups[0]);
        who = '<button type="button" class="cs-name" data-sheet="' + titleAttr(g.key) + '" title="' + titleAttr(I18N.t("bubble_open_sheet")) + '"><i class="hc-dot c' + codes.colour(g.key) +
          '"></i><span>' + escapeHtml(I18N.tr(name)) + "</span></button>" + (c ? UI.coffeeBadgesHtml(c, 3) : "");
      }
      return '<div class="cs-row' + (i >= STRIP_SHOWN ? " an-more-row" : "") + '"><div class="cs-who">' + who + '</div><svg class="cs-plot" viewBox="0 0 328 ' + H.toFixed(1) + '" role="img" aria-label="' +
        titleAttr(I18N.t("an_strip_aria", { n: g.n, s: plural(g.n), a: fmtRating(g.worst), b: fmtRating(g.best), m: fmtRating(g.mean) })) + '">' + grid + dots +
        '<line class="cs-mean" x1="' + X(g.mean).toFixed(1) + '" x2="' + X(g.mean).toFixed(1) + '" y1="0" y2="' + H + '"></line></svg>' +
        '<div class="cs-fig"><b>' + fmtRating(g.mean) + "</b><small>" + escapeHtml(I18N.t("an_cups", { n: g.n, s: plural(g.n) })) + "</small></div></div>";
    }).join("");
    const axis = '<div class="cs-row cs-axis" aria-hidden="true"><div></div><svg class="cs-plot" viewBox="0 0 328 16">' +
      ticks.map(v => '<text x="' + X(v) + '" y="12" text-anchor="middle">' + v + "</text>").join("") + "</svg><div></div></div>";
    // By recipe, the dots keep their coffee's colour: the legend names them.
    const named = by === "recipe" ? codes.coffees.filter(id => codes.colour(id) && seen.has(id)).map(id =>
      '<span><i class="hc-dot c' + codes.colour(id) + '"></i>' + escapeHtml(I18N.tr((coffeeOf(id) || {}).name || "")) + "</span>").join("") +
      (seen.has("") ? '<span><i class="hc-dot c0"></i>' + escapeHtml(I18N.t("an_strip_others")) + "</span>" : "") : "";
    const legend = '<p class="cs-legend">' + named + '<span><i class="cs-key-last"></i>' + escapeHtml(I18N.t("an_strip_last")) + '</span><span><i class="cs-key-mean"></i>' +
      escapeHtml(I18N.t("an_strip_mean")) + "</span></p>";
    put(body, opts + '<div class="cs-rows">' + html + axis + "</div>" + legend +
      (rows.length > STRIP_SHOWN ? '<p class="an-less an-hint">' + escapeHtml(I18N.t("an_more_rows", { n: rows.length - STRIP_SHOWN })) + "</p>" : ""));
  }

  /* The tastes (v9.69): a row each, where chips were. Its bar counts the
     cups (the fuller, the better rated), then the count and the average of
     its rated cups. The most ticked first, or the best rated: by score, a
     taste ticked once says little and goes last. A row opens its cups. */
  const TASTES_SHOWN = 8;
  function renderTastes(list, rated) {
    const body = $("#tile-tastes");
    if (!body) return;
    const rank = t => (t.mean === null ? -2 : t.n < 2 ? -1 : t.mean);
    const rows = option("tastes_sort") === "mean" ? list.slice().sort((a, b) => rank(b) - rank(a) || b.n - a.n) : list;
    const max = Math.max(1, ...list.map(t => t.n));
    put(body, list.length ? '<div class="an-opts">' + optionHtml("tastes_sort") + '</div><div class="tg-rows">' + rows.map((t, i) =>
      '<button type="button" class="tg-row' + (i >= TASTES_SHOWN ? " an-more-row" : "") + '" data-taste="' + titleAttr(t.tag) + '" style="--w:' + (t.n / max * 100).toFixed(1) +
        "%;--o:" + tint(t.mean).toFixed(2) + ";--i:" + i + '" aria-label="' +
        titleAttr(I18N.t(t.mean === null ? "an_taste_aria" : "an_taste_mean_aria", { t: I18N.tag(t.tag), n: t.n, m: t.mean === null ? "" : fmtRating(t.mean) })) + '">' +
        '<span class="tg-name">' + escapeHtml(I18N.tag(t.tag)) + (t.isNew ? "<em>" + escapeHtml(I18N.t("an_new")) + "</em>" : "") + "</span>" +
        '<span class="tg-bar" aria-hidden="true"><i></i></span><small class="tg-n">' + t.n + '</small><b class="tg-mean">' + (t.mean === null ? "·" : fmtRating(t.mean)) + "</b></button>").join("") + "</div>" +
        (rows.length > TASTES_SHOWN ? '<p class="an-less an-hint">' + escapeHtml(I18N.t("an_more_rows", { n: rows.length - TASTES_SHOWN })) + "</p>" : "")
      : '<p class="an-none">' + escapeHtml(I18N.t("an_tastes_none")) + "</p>");
    const box = $("#tile-wheel-box");
    if (box) box.hidden = !CHARTS.aromaWheel(rated, { svg: "tile-wheel", detail: "tile-wheel-detail", reading: "tile-wheel-reading" });
  }

  /* The key figures. When the period changes, each one ROLLS from what it
     showed to its new value (js/ui-roll.js); the first time, they count up. */
  function renderFigures(f) {
    const kpis = $("#kpis"), more = $("#kpis-secondary");
    if (!kpis || !more) return;
    const tiles = [
      { k: "cups", v: f.cups, dec: 0, label: I18N.t("an_kpi_cups") },
      { k: "mean", v: f.mean, dec: 1, unit: " / 10", label: I18N.t("an_kpi_mean") },
      { k: "consistency", v: f.consistency, dec: 1, prefix: "± ", unit: " pt", label: I18N.t("kpi_consistency") },
      { k: "caffeine", v: f.cups ? f.caffeine : null, dec: 0, prefix: "≈ ", unit: " mg", label: I18N.t("an_kpi_caffeine") },
    ];
    if (!kpis.querySelector(".kpi")) {
      kpis.innerHTML = tiles.map(t => '<div class="kpi" data-kpi="' + t.k + '"><div class="kpi-value"><span class="kpi-number"></span><small class="kpi-unit"></small></div>' +
        '<div class="kpi-label"></div></div>').join("");
    }
    tiles.forEach(t => {
      const box = kpis.querySelector('[data-kpi="' + t.k + '"]');
      if (!box) return;
      const num = box.querySelector(".kpi-number"), unit = box.querySelector(".kpi-unit");
      box.querySelector(".kpi-label").textContent = t.label;
      const empty = t.v === null || t.v === undefined;
      unit.textContent = empty ? "" : t.unit || "";
      const text = empty ? "-" : (t.prefix || "") + Number(t.v).toLocaleString(I18N.locale(), { minimumFractionDigits: t.dec, maximumFractionDigits: t.dec });
      const before = state.figures[t.k];
      if (before !== undefined && before !== text) UI.rollText(num, text, before);
      else {
        // The final figure first: a page that gets no frame still shows it.
        num.textContent = text;
        // The first time, they count up; not off screen, nor with reduced motion.
        if (before === undefined && !empty && !calm() && typeof num.getClientRects === "function" && num.getClientRects().length) {
          animateCounter(num, Number(t.v), t.dec, "", t.prefix || "");
        }
      }
      state.figures[t.k] = text;
    });
    const row = (caption, value) => "<li><span>" + escapeHtml(caption) + "</span><b>" + escapeHtml(value) + "</b></li>";
    put(more,
      row(I18N.t("an_kpi_days"), I18N.t("an_days_of", { n: f.days, t: f.span })) +
      row(I18N.t("an_kpi_grams"), Math.round(f.grams).toLocaleString(I18N.locale()) + " g") +
      row(I18N.t("an_kpi_coffees"), String(f.coffees)) +
      (f.best ? '<li><span>' + escapeHtml(I18N.t("an_kpi_best")) + '</span><button type="button" class="link-card an-best-cup" data-cup="' + titleAttr(f.best.id) + '">' +
        fmtRating(f.best.score) + "</button></li>" : ""));
  }

  function renderHighlight(f) {
    const el = $("#an-highlight");
    if (!el) return;
    if (state.period === "all") {
      const first = extsWithCalcs().reduce((m, e) => (dayOf(e.date_time) < m ? dayOf(e.date_time) : m), "9999");
      el.textContent = I18N.t("an_highlight_all", { n: f.cups, s: plural(f.cups),
        d: first === "9999" ? "" : new Date(first + "T12:00").toLocaleDateString(I18N.locale(), { day: "numeric", month: "long", year: "numeric" }) });
    } else {
      el.textContent = I18N.t("an_highlight_period", { n: f.cups, s: plural(f.cups), p: I18N.t("an_period_" + state.period) });
    }
  }

  // ---------- The period selector ----------

  function placePeriodMark(instant) {
    const group = $("#an-period"), mark = group ? group.querySelector(".an-period-mark") : null;
    if (!group || !mark || typeof group.querySelector !== "function") return;
    const b = group.querySelector('[data-period="' + state.period + '"]');
    if (!b || !b.offsetWidth) return;
    if (instant) mark.classList.remove("ready");
    mark.style.transform = "translateX(" + b.offsetLeft + "px)";
    mark.style.width = b.offsetWidth + "px";
    if (!mark.classList.contains("ready")) { void mark.offsetWidth; mark.classList.add("ready"); }
  }
  function paintPeriod() {
    $$("#an-period [data-period]").forEach(b => {
      const on = b.dataset.period === state.period;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    placePeriodMark(false);
  }
  /* Choosing a period: the tiles that follow it are redrawn, and say so with
     a short lift; the calendar and the chart, which keep their window, stay. */
  function setPeriod(p, focus) {
    if (!PERIODS.includes(String(p))) return;
    state.period = String(p);
    try { localStorage.setItem(PERIOD_KEY, state.period); } catch (e) { /* remembered for this visit only */ }
    paintPeriod();
    if (focus) { const b = $('#an-period [data-period="' + state.period + '"]'); if (b) b.focus(); }
    if (nav.screenName !== "analytics") return;
    renderPeriodTiles();
    if (!calm()) $$(".an-tiles .an-tile[data-period-aware]").forEach(t => {
      t.classList.remove("an-refresh"); void t.offsetWidth; t.classList.add("an-refresh");
      setTimeout(() => t.classList.remove("an-refresh"), 600);
    });
  }

  // ---------- v9.69: the bento ----------

  /* Every block of the page is a tile of one grid: js/ui-bento.js measures
     each one at its width and places them without a hole. */
  const packTiles = grid => UI.packBento(grid || $("#an-tiles"));
  // On a phone, some tiles wait under their title (css/home.css): the body is there, not shown.
  function isFolded(tile) {
    const body = tile.querySelector(".an-tile-body");
    return !!body && typeof getComputedStyle === "function" && getComputedStyle(body).visibility === "hidden";
  }

  // ---------- Opening a tile in place (FLIP) ----------

  /* The tile grows to the grid's full width where it stands, the others
     move out of its way: First the positions, Last after the change, then
     each tile is played back from where it was (Invert, Play). The content
     is counter-scaled meanwhile, so the text does not stretch. */
  function flipTiles(change, inGrid) {
    const grid = inGrid || $("#an-tiles");
    if (!grid || typeof grid.querySelectorAll !== "function") { change(); return; }
    const tiles = [...grid.querySelectorAll(".an-tile")];
    const still = calm() || hidden() || typeof grid.animate !== "function";
    const first = still ? null : new Map(tiles.map(t => [t, t.getBoundingClientRect()]));
    /* While they fly, the tiles clip what they hold: the counter-scaled
       content of a growing tile is revealed by it, and never widens the page.
       Set before the change (v9.25): a chart that grows by a transition would
       be measured at its start, the tiles are packed at its end. */
    if (!still) grid.classList.add("flipping");
    change();
    // The spans follow the new heights before the Last positions are read.
    packTiles(grid);
    if (still) return;
    // R15 (v9.26): the timing of every morph (js/ui-morph.js), so the tiles move like the rest.
    const motion = UI.MOTION || { ease: "cubic-bezier(0.2, 0.8, 0.2, 1)", duration: 440 };
    const easing = motion.ease, duration = motion.duration;
    clearTimeout(flipTiles.timer);
    flipTiles.timer = setTimeout(() => grid.classList.remove("flipping"), duration + 40);
    tiles.forEach(t => {
      const a = first.get(t), b = t.getBoundingClientRect();
      if (!a || !b.width || !b.height || !a.width || !a.height) return;
      const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
      t.animate([{ transformOrigin: "0 0", transform: "translate(" + dx + "px, " + dy + "px) scale(" + sx + ", " + sy + ")" },
        { transformOrigin: "0 0", transform: "none" }], { duration: duration, easing: easing });
      if (Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
      [...t.children].forEach(c => c.animate([{ transformOrigin: "0 0", transform: "scale(" + (1 / sx) + ", " + (1 / sy) + ")" },
        { transformOrigin: "0 0", transform: "none" }], { duration: duration, easing: easing }));
    });
  }

  function toggleTile(tile, force) {
    if (!tile) return;
    const open = force === undefined ? !tile.classList.contains("open") : !!force;
    flipTiles(() => {
      $$(".an-tiles .an-tile.open").forEach(t => {
        if (t === tile) return;
        t.classList.remove("open");
        const b = t.querySelector(".an-tile-toggle");
        if (b) b.setAttribute("aria-expanded", "false");
      });
      tile.classList.toggle("open", open);
      const b = tile.querySelector(".an-tile-toggle");
      if (b) b.setAttribute("aria-expanded", String(open));
      state.open = open ? tile.dataset.tile : null;
      // What depends on the width is redrawn at its new size.
      if (tile.dataset.tile === "calendar") UI.renderCalendar(extsWithCalcs(), analyzableExts());
    }, tile.parentElement);
    if (open && typeof tile.scrollIntoView === "function") {
      setTimeout(() => {
        const r = tile.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) tile.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "nearest" });
      }, 480);
    }
  }

  // ---------- v9.43: a shorter page on a phone ----------

  /* On a narrow page (css/home.css, the analytics container under 600 px)
     Analyses ran over nine screens. Four things shorten it, none changes a
     wide page: the tiles that keep their own window (30 days chart,
     milestones, calendar) show their title alone until touched, the open
     state every tile already has; « Ce que tes données disent » shows three
     findings, the others on request; the drawings wait under their title too
     (v9.69, they slid side by side before); the tabs of « En détail » stay on
     one line and its card takes the height of the tab shown. All of it is
     CSS over classes this file sets; the « more » button is written here. */
  const FINDINGS_SHOWN = 3;
  function renderFindingsMore() {
    const card = $(".an-findings"), b = $("#insights-more");
    if (!card || !b) return;
    const n = $$("#insights > li").length - FINDINGS_SHOWN;
    const all = card.classList.contains("all");
    b.hidden = !(n > 0);
    b.textContent = n > 0 ? I18N.t(all ? "an_findings_less" : "an_findings_more", { n: n, s: plural(n) }) : "";
    b.setAttribute("aria-expanded", String(all));
  }

  // ---------- Render ----------

  /* What follows the period: the bars, every cup on its score, the tastes,
     the grinder, the figures, and the analyses in tabs. Each tile has its
     own entry: an option redraws its tile alone. */
  function periodCups() {
    const all = extsWithCalcs(), allAnalyzable = analyzableExts(), now = new Date();
    const start = periodStart(state.period, now);
    const exts = inPeriod(all, start), analyzable = inPeriod(allAnalyzable, start);
    return { all: all, allAnalyzable: allAnalyzable, now: now, start: start, exts: exts, analyzable: analyzable,
      rated: analyzable.filter(e => e.score_10 !== ""), figures: keyFigures(exts, analyzable, start, now) };
  }
  const PERIOD_TILES = {
    month: c => renderMonth(timeBars(c.exts, c.analyzable, state.period, c.now), c.figures.mean),
    strips: c => renderStrips(c.analyzable, c.all),
    tastes: c => renderTastes(tasteCounts(c.exts, c.all, c.start, c.analyzable), c.rated),
    grinder: c => UI.drawGrinder("tile-grinder", null, c.analyzable),
    figures: c => renderFigures(c.figures),
  };
  function renderPeriodTiles() {
    const c = state.cups = periodCups();
    Object.keys(PERIOD_TILES).forEach(k => PERIOD_TILES[k](c));
    renderHighlight(c.figures);
    UI.renderAnalysesCharts({ all: c.all, allAnalyzable: c.allAnalyzable, exts: c.exts, analyzable: c.analyzable });
  }

  /* v9.70: ANY TILE ALONE. The home draws the tiles pinned to it, and a
     tile shown again after being hidden is drawn at that moment: each one by
     its own entry, with the cups of the page's period. A drawing is drawn
     by js/ui-drawings.js. */
  const OWN_TILES = {
    chart30: c => UI.renderChart30(c.all, c.allAnalyzable),
    calendar: c => UI.renderCalendar(c.all, c.allAnalyzable),
    findings: c => { UI.renderInsights(c.allAnalyzable); renderFindingsMore(); },
    milestones: () => UI.renderMilestoneTile(),
    detail: c => UI.renderAnalysesTabs(c.exts, c.analyzable),
  };
  function renderTiles(ids) {
    if (!state.built) { state.built = true; state.period = readPeriod(); }
    const c = state.cups = periodCups();
    ids.forEach(id => {
      const draw = PERIOD_TILES[id] || OWN_TILES[id];
      if (draw) draw(c); else UI.renderDrawing(id);
    });
  }
  // The period in force, for the home's pins.
  const analyticsPeriod = () => (state.built ? state.period : readPeriod());

  function renderAnalytics() {
    const empty = DATA.state.extractions.length === 0;
    $("#an-empty").hidden = !empty;
    $("#an-content").hidden = empty;
    if (empty) return;
    if (!state.built) { state.built = true; state.period = readPeriod(); }
    // v9.70: the tiles come back from the home, in the order, the sizes and the choice of this device.
    UI.applyBento();
    paintPeriod();
    renderPeriodTiles();
    UI.renderInsights(analyzableExts());
    // R9 (v9.23): the streaks and the milestones, over the whole logbook (js/ui-celebrate.js).
    UI.renderMilestoneTile();
    UI.renderDrawings();
    // v9.43: what a narrow page folds (the count of findings).
    renderFindingsMore();
    UI.renderStoryBanner();
    UI.maybeOpenStory();
    packTiles();
    requestAnimationFrame(() => placePeriodMark(true));
  }

  // From the home's week line: the page opens on this period.
  function showAnalyticsPeriod(p) {
    if (!PERIODS.includes(String(p))) return;
    state.built = true;
    state.period = String(p);
    try { localStorage.setItem(PERIOD_KEY, state.period); } catch (e) { /* this visit */ }
  }

  // ---------- Wiring ----------

  function wireAnalytics() {
    const group = $("#an-period");
    if (group) {
      group.addEventListener("click", ev => {
        const b = ev.target.closest("[data-period]");
        if (b) setPeriod(b.dataset.period);
      });
      // A real radio group: the arrows move the choice, Home and End go to the ends.
      group.addEventListener("keydown", ev => {
        const i = PERIODS.indexOf(state.period);
        const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: PERIODS.length - 1 }[ev.key];
        if (to === undefined) return;
        ev.preventDefault();
        setPeriod(PERIODS[(to + PERIODS.length) % PERIODS.length], true);
      });
    }
    // v9.70: the home's pins are the same tiles, so they answer the same way.
    [$("#an-tiles"), $("#home-pin-tiles")].filter(Boolean).forEach(g => {
      // A cup of the grinder map or the best cup: its bubble, before anything else.
      g.addEventListener("click", UI.onPointClick, true);
      g.addEventListener("click", ev => {
        const tile = ev.target.closest(".an-tile");
        // While the tiles are being arranged, a touch arranges (js/ui-arrange.js).
        if (!tile || g.classList.contains("arranging")) return;
        if (ev.target.closest(".an-tile-toggle")) { toggleTile(tile); return; }
        // v9.68: an option of the tile redraws it alone, the pressed one keeps the focus.
        const opt = ev.target.closest("[data-opt]");
        if (opt) {
          if (setOption(opt.dataset.opt, opt.dataset.value) && state.cups) {
            if (PERIOD_TILES[tile.dataset.tile]) PERIOD_TILES[tile.dataset.tile](state.cups);
            const again = tile.querySelector('[data-opt="' + opt.dataset.opt + '"][data-value="' + opt.dataset.value + '"]');
            if (again) again.focus();
            packTiles(g);
          }
          return;
        }
        const taste = ev.target.closest("[data-taste]");
        if (taste) { UI.openHistoryOn({ "h-search": taste.dataset.taste }); return; }
        const recipe = ev.target.closest("[data-guide-recipe]");
        if (recipe) { UI.openRecipe(recipe.getAttribute("data-guide-recipe"), recipe); return; }
        const journal = ev.target.closest("[data-journal-from]");
        if (journal) { UI.openHistoryOn({ "h-from": journal.dataset.journalFrom, "h-to": journal.dataset.journalTo }); return; }
        /* v9.69: a drawing leads to the page it sums up, by its link or by
           its whole surface; folded under its title on a phone, a touch
           first unfolds it. */
        const link = ev.target.closest(".drawing-link");
        if (link) { UI.drawingShortcut(link.dataset.shortcut); return; }
        const folded = !tile.classList.contains("open") && isFolded(tile);
        if (tile.dataset.drawing && !folded) {
          if (!ev.target.closest("[data-sheet], [data-cup], a")) UI.drawingShortcut(tile.dataset.shortcut);
          return;
        }
        // Anything else that acts (a coffee, a legend pill, the wheel) acts; the rest of a closed tile opens it.
        if (ev.target.closest("button, a, [data-sheet], [data-cup], [role=button], canvas, .wheel, .heatmap-container")) return;
        if (tile.hasAttribute("data-static") && !folded) return;
        if (!tile.classList.contains("open")) toggleTile(tile, true);
      });
      g.addEventListener("keydown", ev => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        const step = ev.target.closest("[data-guide-recipe]");
        if (step && step.tagName !== "BUTTON") { ev.preventDefault(); UI.openRecipe(step.getAttribute("data-guide-recipe"), step); }
      });
      // v9.69: the tiles are placed again whenever one changes size (js/ui-bento.js).
      UI.watchBento(g);
    });
    // v9.43: three findings, then all of them, on a narrow page.
    const more = $("#insights-more");
    if (more) more.addEventListener("click", () => {
      const card = $(".an-findings");
      if (!card) return;
      card.classList.toggle("all");
      renderFindingsMore();
    });
    // Escape folds the open tile back, when nothing else is open over it.
    document.addEventListener("keydown", ev => {
      if (ev.key !== "Escape" || !state.open) return;
      if (document.querySelector("dialog[open]") || document.querySelector(".info-expanded")) return;
      const tile = $('.screen.on .an-tile.open[data-tile="' + state.open + '"]');
      if (tile) toggleTile(tile, false);
    });
    // The calendar counts its weeks on its width, and the selector's mark follows the buttons.
    window.addEventListener("resize", UI.debounce(() => {
      if (!$(".screen.on #g-heatmap")) return;
      UI.renderCalendar(extsWithCalcs(), analyzableExts());
      if (nav.screenName === "analytics") placePeriodMark(true);
    }, 200));
    I18N.subscribe(() => { placePeriodMark(true); if (state.built) renderFindingsMore(); });
  }

  Object.assign(UI, {
    periodStart, inPeriod, timeBars, strips, stripDots, tasteCounts, keyFigures, packTiles,
    renderAnalytics, wireAnalytics, showAnalyticsPeriod, setAnalyticsPeriod: setPeriod, toggleTile,
    renderTiles, flipTiles, analyticsPeriod,
  });
})();
