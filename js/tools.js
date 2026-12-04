/* PURE helpers, shared by every layer.
 *
 * First script on the page: nothing here depends on the DOM, the data or any
 * other file, and everything runs as is in Node for the tests.
 *
 * Why this file exists: average() lived in tuning.js AND in the interface
 * core, localDateKey() in charts.js AND in the core, and the same local date was
 * recomputed a third time in data.js. Three copies of a calculation function
 * drift apart one day, silently, and two screens then show two numbers for
 * the same thing. A single definition, here.
 *
 * Admission rule: a function comes in here if at least two layers (data,
 * charts, interface) need it AND it touches neither the DOM nor the state.
 * Otherwise it stays at home. */
"use strict";

const TOOLS = (() => {

  /* Arithmetic mean, or null on an empty list. Null and not NaN: NaN spreads
     silently all the way to the display and ends up as "NaN / 10" on screen,
     null is tested in one word where we decide what to show. */
  function average(list) {
    if (!list || !list.length) return null;
    return list.reduce((a, b) => a + b, 0) / list.length;
  }

  /* Day key in LOCAL time, "2026-09-06". Never toISOString: it works in UTC
     and, at UTC+7, an evening cup would land on the next day. */
  function localDateKey(d) {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  /* Site version, read ONCE from index.html's <meta name="app-version">.
     It is the only source: the footer shows it, and every file loaded on
     demand (Chart.js, the English pack, the demo) adds it as a URL parameter
     so the browser can keep it cached as long as the version does not
     change. Outside a browser (Node tests) there is no meta: "" and the URLs
     stay bare. */
  let cachedVersion = null;
  function versionSite() {
    if (cachedVersion !== null) return cachedVersion;
    let v = "";
    try {
      const meta = typeof document !== "undefined" && document.querySelector
        ? document.querySelector('meta[name="app-version"]') : null;
      v = meta && typeof meta.content === "string" ? meta.content.trim() : "";
    } catch (e) { v = ""; }
    cachedVersion = v;
    return v;
  }

  function versionedUrl(path) {
    const v = versionSite();
    return v ? path + "?v=" + encodeURIComponent(v) : path;
  }

  /* A SINGLE ESCAPE (v8.73). There were six uneven copies of it (the Brew
     mode one did not escape quotes). For any text going into HTML, as
     content or as an attribute. */
  function escapeHtml(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* AWAY (v9.37): the periods Chris is away (a trip), days with no cup on
     purpose. Stored as one settings text, "2026-10-14/2026-10-28;...", each
     period from and to included. The streak jumps over them, the calendar and
     the day bars draw them apart, the daily averages and a bag's pace leave
     them out. Pure, like everything here. */
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  function awayParse(text) {
    return String(text || "").split(";").map(p => p.trim().split("/").map(x => x.trim()))
      .filter(([a, b]) => DAY_RE.test(a || "") && DAY_RE.test(b || "") && a <= b)
      .map(([from, to]) => ({ from, to }))
      .sort((x, y) => x.from.localeCompare(y.from)).slice(0, 60);
  }
  function awaySerialize(list) {
    return (list || []).map(r => r.from + "/" + r.to).join(";");
  }
  function isAway(list, key) {
    return !!key && (list || []).some(r => key >= r.from && key <= r.to);
  }
  // How many away days between two day keys, both included.
  function awayDaysBetween(list, fromKey, toKey) {
    let n = 0;
    (list || []).forEach(r => {
      const a = r.from > fromKey ? r.from : fromKey, b = r.to < toKey ? r.to : toKey;
      if (a <= b) n += Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 86400000) + 1;
    });
    return n;
  }

  /* THE BLEND (v9.56, a third coffee in v9.60): a cup made of two or three
     coffees, the end of a bag topped up with another one, or the ends of two
     bags with a third. The cup keeps ONE dose (dose_g, the total, the one the
     ratio reads) and says how many of those grams came from each other
     coffee: blend_coffee_id and blend_g, then blend2_coffee_id and blend2_g.
     Two rules follow, and every layer reads them here:
       - the stock: each bag gives its own grams (gramsFrom);
       - the analyses: the score describes none of the coffees, so a blend is
         left out of everything that advises, like a botched cup, and it is no
         record either (isBlend).
     A coffee is in the cup once: an added coffee equal to the cup's own or to
     the one before, or without grams, is no part of the blend. The added
     grams never pass the dose: the first added coffee is served first. */
  const BLEND_COLS = [["blend_coffee_id", "blend_g"], ["blend2_coffee_id", "blend2_g"]];
  const tenth = n => Math.round(n * 10) / 10;
  // The coffees added to the cup's own: [{ id, g }], none for a plain cup.
  function blendParts(e) {
    if (!e) return [];
    const dose = Number(e.dose_g);
    let room = dose > 0 ? dose : Infinity;
    const seen = [String(e.coffee_id || "")], parts = [];
    BLEND_COLS.forEach(cols => {
      const id = e[cols[0]], g = Number(e[cols[1]]);
      if (!id || seen.includes(String(id)) || !Number.isFinite(g) || !(g > 0)) return;
      const take = tenth(Math.min(g, room));
      if (!(take > 0)) return;
      seen.push(String(id));
      room = tenth(room - take);
      parts.push({ id: id, g: take });
    });
    return parts;
  }
  // The grams that did not come from the cup's own coffee.
  function blendGrams(e) { return tenth(blendParts(e).reduce((s, p) => s + p.g, 0)); }
  function isBlend(e) { return blendParts(e).length > 0; }
  // Whether the cup took grams from this coffee, as its own or as an added one.
  function drawsFrom(e, coffeeId) {
    return !!e && !!coffeeId && (e.coffee_id === coffeeId || blendParts(e).some(p => p.id === coffeeId));
  }
  /* The grams the cup took from this coffee. A cup without a dose counts the
     default one, as the stock always did. */
  function gramsFrom(e, coffeeId, defaultDose) {
    if (!e || !coffeeId) return 0;
    const total = Number(e.dose_g) || Number(defaultDose) || 0;
    const parts = blendParts(e);
    const added = Math.min(tenth(parts.reduce((s, p) => s + p.g, 0)), total);
    const part = parts.find(p => p.id === coffeeId);
    return (e.coffee_id === coffeeId ? tenth(total - added) : 0) + (part ? Math.min(part.g, total) : 0);
  }

  /* THE WATER OF THE CUP (v9.63, Chris: « ajoute un paramètre "eau" dans mes
     saisies »): which bottled water the cup was brewed with, a name on the cup
     (water_name). The choices are the waters known here, plus any name already
     on a cup. It shows in the cup's details; since v9.65 the home's matrix
     reads the cups of one water at a time (js/ui-home-charts.js). */
  const WATERS = ["Aquafina", "LaVie"];
  // The choices of a water menu; `also` adds the value a menu must keep.
  function waterChoices(extractions, also) {
    const names = WATERS.slice();
    const add = n => { n = String(n || "").trim(); if (n && !names.includes(n)) names.push(n); };
    (extractions || []).forEach(e => add(e && e.water_name));
    add(also);
    return names;
  }
  // The water of the latest cup that names one: what a new cup starts with.
  function lastWater(extractions) {
    let best = null;
    (extractions || []).forEach(e => {
      if (!e || !e.water_name) return;
      if (!best || String(e.date_time || "") > String(best.date_time || "")) best = e;
    });
    return best ? best.water_name : "";
  }

  /* A DURATION AS TYPED: « 3:45 », « 3'45 », « 3 45 », « 3.45 », « 3m45 »; a
     bare number under 10 is minutes (« 4 »), above it seconds (« 258 »). "" for
     nothing, null when unreadable. One reading for the cup's panel (v9.31) and
     for the entry's time field (v9.59). */
  function parseDuration(text) {
    const t = String(text === undefined || text === null ? "" : text).trim().toLowerCase();
    if (t === "") return "";
    let m = t.match(/^(\d{1,2})\s*(?::|'|m|min|\s|\.|,|h)\s*(\d{1,2})\s*(?:s|")?$/);
    if (m) {
      const sec = Number(m[2]);
      return sec < 60 ? Number(m[1]) * 60 + sec : null;
    }
    m = t.match(/^(\d{1,4})\s*(s|min|m)?$/);
    if (!m) return null;
    const n = Number(m[1]);
    if (m[2] === "s") return n;
    if (m[2] === "min" || m[2] === "m") return n * 60;
    return n < 10 ? n * 60 : n;
  }

  return { average, localDateKey, versionSite, versionedUrl, escapeHtml, awayParse, awaySerialize, isAway, awayDaysBetween,
    blendParts, blendGrams, isBlend, drawsFrom, gramsFrom, parseDuration, WATERS, waterChoices, lastWater };
})();
