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

  /* THE FIRST CUP OPENS THE BAG (v9.75, Chris: « il sera considéré ouvert
     auto dès le premier café que je fais avec ? »). A bag waiting in the
     cupboard has no opening date. When a cup draws from a coffee (its own or
     an added one) whose bag for that day is such a bag, and no cup has drawn
     from that coffee since the bag was bought, the bag is opened on the cup's
     day. The bag picked is the one the stock reads (DATA's bagAtDate): an
     opened bag always comes first, so a bag bought ahead is never opened
     while the old one runs. The « no cup since » guard keeps old bags
     recorded without an opening date as they are: opening them now would
     restart their stock from full. Pure: returns the bags to write, with
     their new date, and changes nothing.

     Two more cases (v10.27), both of which lost grams:
     - THE OLD BAG IS FINISHED. A bag bought ahead waited behind it for ever,
       and the home stayed at 0 g. `gaugeOf(id)` (DATA.bagGauge, before this
       cup) says so; the bag that waited longest is then opened. The grams the
       old one still holds go into it, as when a bag is opened from the end of
       a bag (v9.93), and so does nothing of that day's earlier cups.
     - A CUP ENTERED LATE, before the day the only bag was opened: it can only
       come from that bag, whose opening moves back to it. */
  const LAST_CUP_SHARE = 0.75; // as BAGS.isSpent (js/bags.js), a test keeps them equal
  const gaugeSpent = g => !!g && (g.dose > 0 ? g.grams < g.dose * LAST_CUP_SHARE : g.grams <= 0);
  const minuteBefore = t => new Date(Date.parse(String(t).slice(0, 16) + ":00Z") - 60000).toISOString().slice(0, 16);
  function nextBagOf(id, purchases, extractions, cup, day, gaugeOf) {
    const own = (purchases || []).filter(a => a && a.coffee_id === id && String(a.purchase_date || "").slice(0, 10) <= day);
    const old = own.filter(a => a.opened_date && String(a.opened_date).slice(0, 10) <= day)
      .sort((a, b) => String(b.opened_date).localeCompare(String(a.opened_date)))[0];
    const next = own.filter(a => !a.opened_date && old && String(a.purchase_date) >= String(old.purchase_date))
      .sort((a, b) => String(a.purchase_date).localeCompare(String(b.purchase_date)))[0];
    const others = (extractions || []).filter(e => e && e.id !== cup.id && drawsFrom(e, id));
    if (!next || !gaugeOf || others.some(e => String(e.date_time) > String(cup.date_time))) return null;
    const gauge = gaugeOf(id);
    if (!gaugeSpent(gauge)) return null;
    const carry = gauge.grams >= 1 ? Math.round(gauge.grams * 10) / 10 : 0;
    const sameDay = others.some(e => String(e.date_time).slice(0, 10) === day);
    const counted = (carry || sameDay) && Number(next.bag_size_g) > 0 && !next.remaining_at;
    return { ...next, opened_date: day, ...(counted ? { remaining_g: Number(next.bag_size_g) + carry, remaining_at: minuteBefore(cup.date_time) } : {}) };
  }
  function bagsOpenedByCup(purchases, extractions, cup, gaugeOf) {
    if (!cup || !cup.coffee_id) return [];
    const day = String(cup.date_time || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
    const ids = [cup.coffee_id].concat(blendParts(cup).map(p => p.id));
    const out = [];
    ids.forEach(id => {
      const bags = (purchases || []).filter(a => a && a.coffee_id === id && String(a.purchase_date || "").slice(0, 10) <= day &&
        !(a.opened_date && String(a.opened_date).slice(0, 10) > day));
      if (!bags.length) {
        const later = (purchases || []).filter(a => a && a.coffee_id === id && a.opened_date && String(a.purchase_date || "").slice(0, 10) <= day)
          .sort((a, b) => String(a.opened_date).localeCompare(String(b.opened_date)))[0];
        if (later) out.push({ ...later, opened_date: day });
        return;
      }
      if (bags.some(a => a.opened_date)) {
        const next = nextBagOf(id, purchases, extractions, cup, day, gaugeOf);
        if (next) out.push(next);
        return;
      }
      const bag = bags.slice().sort((a, b) => String(b.purchase_date).localeCompare(String(a.purchase_date)))[0];
      const since = String(bag.purchase_date || "").slice(0, 10);
      const drawn = (extractions || []).some(e => e && e !== cup && e.id !== cup.id && drawsFrom(e, id) &&
        String(e.date_time || "").slice(0, 10) >= since);
      if (!drawn) out.push({ ...bag, opened_date: day });
    });
    return out;
  }

  /* THE CUP OF THE SAME MINUTE (v10.27). The stock subtracts the cups AFTER the
     manual count, to the minute: « Ajuster » then « Brasser » in one go gave
     both the same minute, and the cup was never taken off. A cup saved after
     the count comes after it: the count moves one minute back. */
  function countsBeforeCup(purchases, cup) {
    if (!cup || !cup.date_time) return [];
    return (purchases || []).filter(a => a && a.remaining_at && String(a.remaining_at) === String(cup.date_time) && drawsFrom(cup, a.coffee_id))
      .map(a => ({ ...a, remaining_at: minuteBefore(a.remaining_at) }));
  }
  /* A BAG OPENED TODAY, AFTER A CUP OF TODAY (v10.27): bags count by day, so the
     morning's cup, from the old bag, came off the new one. The new bag is then
     marked full at this minute, as the end of a bag does (js/ui-bag-end.js).
     Not when the old bag is short of it: that cup came from the new one. */
  function fullFromNow(bag, extractions, gauge, now) {
    const today = String(now).slice(0, 10);
    if (!gauge || !(gauge.remaining >= 0) || bag.remaining_at || !(Number(bag.bag_size_g) > 0) || String(bag.opened_date).slice(0, 10) !== today) return {};
    return (extractions || []).some(e => drawsFrom(e, bag.coffee_id) && String(e.date_time).slice(0, 10) === today)
      ? { remaining_g: Number(bag.bag_size_g), remaining_at: now } : {};
  }

  /* WHAT A COFFEE IS, IN A FEW WORDS (v9.67, Chris: « des badges descriptifs
     pour identifier les lavés, aerobic, 100 % robusta, 100 % arabica, les
     types de grain, sans tout lire »). The catalogue keeps free text
     (« Lavé et nature », « Robusta TR4 × Liberica », « Rang bơ ») : this reads
     it into stable keys, the same for the badges of a coffee and for any
     table or chart that groups coffees. Nothing is stored: a coffee typed
     differently tomorrow reads differently tomorrow. */
  const plainText = s => String(s === undefined || s === null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const SPECIES = [["arabica", /arabica/], ["robusta", /robusta|canephora/], ["liberica", /liberica/], ["excelsa", /excelsa/]];
  // In this order: « anaerobic » before « aerobic », « semi-lavé » before « lavé », « pulped natural » before « natural ».
  const PROCESSES = [
    ["anaerobic", /anaerobi\w*/], ["aerobic", /aerobi\w*/], ["carbonic", /carboni\w*/],
    ["semiwashed", /semi[\s-]*(?:lave\w*|washed)|wet[\s-]*hulled|giling basah/], ["washed", /(?:fully[\s-]*)?washed|\blave\w*|voie humide/],
    ["honey", /honey|miel|pulped natural/], ["natural", /natur\w*|dry process|voie seche/], ["mossto", /\bmo?ss?to\b/], ["fermented", /ferment\w*/],
    ["butter", /rang bo|beurre|butter/], ["additives", /additif\w*|additive\w*|aromatis\w*|flavou?red/],
  ];
  // The varieties a bag names, as it writes them (proper names, the same in both languages).
  const VARIETIES = [
    ["Yellow Bourbon", /yellow bourbon|bourbon jaune/], ["Red Bourbon", /red bourbon|bourbon rouge/], ["Pink Bourbon", /pink bourbon|bourbon rose/], ["Bourbon", /bourbon/],
    ["Typica", /typica/], ["Caturra", /caturra/], ["Catuai", /catuai/], ["Catimor", /catimor/], ["Gesha", /geisha|gesha/], ["Heirloom", /heirloom/],
    ["SL28", /\bsl[\s-]?28\b/], ["SL34", /\bsl[\s-]?34\b/], ["Pacamara", /pacamara/], ["Maragogype", /maragog[iy]pe/], ["Mundo Novo", /mundo novo/],
    ["Castillo", /castillo/], ["Sidra", /sidra/], ["TR4", /\btr[\s-]?4\b/], ["TR9", /\btr[\s-]?9\b/], ["Marshell", /marshell/],
  ];
  // The keys a text names, in the order it names them; what one key read is not read again by the next.
  function namedIn(text, table) {
    let rest = plainText(text);
    const found = [];
    table.forEach(([key, re]) => {
      const m = rest.match(re);
      if (!m) return;
      found.push({ key: key, at: m.index });
      rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length);
    });
    return found.sort((a, b) => a.at - b.at).map(f => f.key);
  }
  /* The traits: species (keys), varieties (names), processes (keys), roast
     ("light", "medium_light", "medium", "medium_dark", "dark" or ""), blend (several species, or the bag says
     « assemblage »), ground, pct (the share of real coffee) and reference. */
  function coffeeTraits(coffee) {
    const c = coffee || {};
    const species = namedIn(c.species, SPECIES);
    const roast = plainText(c.roast);
    const pct = c.real_coffee_pct === "" || c.real_coffee_pct === undefined || c.real_coffee_pct === null ? 100 : Number(c.real_coffee_pct);
    return {
      species: species,
      varieties: namedIn([c.species, c.origin, c.name].filter(Boolean).join(" | "), VARIETIES),
      processes: namedIn(c.process, PROCESSES),
      roast: /(medium|moyen).*(clair|light)|(clair|light).*(medium|moyen)/.test(roast) ? "medium_light"
        : /(medium|moyen).*(fonc|dark)|(fonc|dark).*(medium|moyen)/.test(roast) ? "medium_dark"
        : /clair|light|blond/.test(roast) ? "light" : /medium|moyen/.test(roast) ? "medium" : /fonc|dark|sombre/.test(roast) ? "dark" : "",
      blend: species.length > 1 || /assemblage|blend|melange/.test(plainText([c.species, c.origin].filter(Boolean).join(" "))),
      ground: Number(c.pre_ground) === 1,
      pct: Number.isFinite(pct) && pct > 0 ? pct : 100,
      reference: /reference|etalon|benchmark/.test(plainText(c.tag)),
    };
  }
  /* The badges, the most telling first: { kind, key } and, when the text is
     shown as typed, `text`. A species alone on a coffee that is all coffee is
     `pure` (« 100 % arabica »); a field nobody could read keeps its own words
     (key "other") rather than vanish. */
  function coffeeBadges(coffee) {
    const c = coffee || {}, t = coffeeTraits(c), out = [];
    const typed = s => String(s || "").trim();
    if (t.species.length === 1) out.push({ kind: "species", key: t.species[0], pure: t.pct === 100 });
    else if (t.species.length > 1) out.push({ kind: "species", key: "mix", list: t.species });
    else if (typed(c.species)) out.push({ kind: "species", key: "other", text: typed(c.species) });
    // Not all coffee: said right after the species, it changes how the rest reads.
    if (t.pct < 100) out.push({ kind: "alert", key: "pct", n: t.pct });
    t.varieties.slice(0, 2).forEach(v => out.push({ kind: "variety", key: plainText(v).replace(/\s+/g, ""), text: v }));
    if (t.processes.length) t.processes.forEach(p => out.push({ kind: "process", key: p }));
    else if (typed(c.process)) out.push({ kind: "process", key: "other", text: typed(c.process) });
    if (t.roast) out.push({ kind: "roast", key: t.roast });
    else if (typed(c.roast)) out.push({ kind: "roast", key: "other", text: typed(c.roast) });
    if (t.blend && t.species.length < 2) out.push({ kind: "blend", key: "blend" });
    if (t.ground) out.push({ kind: "form", key: "ground" });
    if (t.reference) out.push({ kind: "ref", key: "reference" });
    return out;
  }

  /* A DURATION AS TYPED: « 3:45 », « 3'45 », « 3 45 », « 3.45 », « 3m45 ».
     Bare digits, the way a time is read on a stopwatch (v9.72, Chris: « trop
     chiant de devoir taper un ":" je veux juste taper mes 3 chiffres »): three
     or four are the minutes then the seconds (« 345 » is 3:45, « 1230 » is
     12:30; « 275 » is no time, 75 seconds do not exist), one alone is minutes
     (« 4 »), two are seconds (« 45 »). Until v9.71 three digits were seconds
     (« 230 » was 3:50): that is still said with its unit, « 230 s ». "" for
     nothing, null when unreadable. One reading for the cup's panel (v9.31),
     the entry's time field (v9.59) and the catalogue's add_cup. */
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
    if (m[1].length >= 3) {
      const sec = n % 100;
      return sec < 60 ? Math.floor(n / 100) * 60 + sec : null;
    }
    return n < 10 ? n * 60 : n;
  }

  return { average, localDateKey, versionSite, versionedUrl, escapeHtml, awayParse, awaySerialize, isAway, awayDaysBetween,
    blendParts, blendGrams, isBlend, drawsFrom, gramsFrom, parseDuration, WATERS, waterChoices, lastWater,
    bagsOpenedByCup, countsBeforeCup, fullFromNow, gaugeSpent, coffeeTraits, coffeeBadges };
})();
