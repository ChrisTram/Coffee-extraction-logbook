// Grind engine for the Timemore C5 ESP, S2C 38 mm burrs.
// The dial reads in three parts: rotation.number.click
// 5 clicks per number, 10 numbers per rotation, 50 clicks per rotation.
// Basis: official Timemore chart, 8.32 microns per click from the contact
// of the burrs, hard stop at 3 rotations on the printed dial (3.0.0).
"use strict";

const GRIND = (() => {

  /* ONE UNIT, THE PRINTED DIAL (v9.91). Chris: « pourquoi on utilise pas la
     mouture cadran partout ? ». Every setting the logbook stores, shows and
     asks for is what the grinder's dial reads. Until v9.90 the logbook
     counted from the contact of the burrs and the drawings added 2 clicks:
     two numbers for one gesture. The contact point is now a SETTING of the
     grinder (Settings, « Mon moulin »): it moves nothing on the screens, it
     only says where the microns start. `clicks` is always a printed count. */
  const MICRONS_PER_CLICK = 8.32;
  const MAX_CLICKS = 150; // hard stop at 3.0.0 on the printed dial
  const GRINDERS = [{ id: "timemore-c5-esp", name: "Timemore C5 ESP" }];
  let zero = 0; // printed clicks at which the burrs touch (Chris's: 2, 0.0.2)

  function dialFromClicks(clicks) {
    const c = Math.max(0, Math.min(MAX_CLICKS, Math.round(clicks)));
    const rotation = Math.floor(c / 50);
    const number = Math.floor((c % 50) / 5);
    const click = c % 5;
    return rotation + "." + number + "." + click;
  }
  // Microns of a printed setting: the gap from the contact of the burrs.
  const micronsOf = clicks => Math.max(0, clicks - zero) * MICRONS_PER_CLICK;
  // The printed setting for a size in microns (a source, a chart).
  const clicksOfMicrons = microns => Math.round(microns / MICRONS_PER_CLICK) + zero;

  // Ranges per method, official Timemore C5 ESP chart, in clicks from the
  // contact (`gapMin`, `gapMax`); `minC`, `maxC` and `dialText` are their
  // printed reading, recomputed when the contact point changes (setZero).
  function m(id, label, minU, maxU, gapMin, gapMax) {
    return { id, name: label, minU, maxU, gapMin, gapMax, minC: 0, maxC: 0, dialText: "" };
  }

  const METHODS = [
    m("turkish",  "Turkish",                       39,  219,  5,   26),
    m("espresso", "Espresso",                      178, 380,  21,  46),
    m("brikka",   "Moka Pot (Brikka)",             358, 659,  43,  79),
    m("v60",      "V60",                           398, 698,  48,  84),
    m("aeropress","Aeropress",                     319, 959,  38,  115),
    m("pourover", "Pour Over",                     409, 929,  49,  112),
    m("siphon",   "Siphon",                        371, 803,  45,  96),
    // Up to 100 clicks (v8.74): 2.0.0, the grind of the 4:6 and the Sherrycipe, was out of range.
    m("switch",   "Steep-and-release (Switch)",    447, 832,  54,  100),
    m("filtermachine", "Filter Coffee Machine",    299, 896,  36,  108),
    m("cupping",  "Cupping",                       457, 849,  55,  102),
    m("colddrip", "Cold Drip",                     815, 1268, 98,  152),
    m("frenchpress", "French Press",               688, 1298, 83,  156),
    m("coldbrew", "Cold Brew",                     795, 1436, 96,  173),
  ];

  // Particle size bands, in microns.
  const GRIND_BANDS = [
    { name: "Extra Fine",    min: 0,    max: 200 },
    { name: "Fine",          min: 200,  max: 400 },
    { name: "Medium Fine",   min: 400,  max: 600 },
    { name: "Medium",        min: 600,  max: 800 },
    { name: "Medium Coarse", min: 800,  max: 1000 },
    { name: "Coarse",        min: 1000, max: 1200 },
    { name: "Extra Coarse",  min: 1200, max: Infinity },
  ];

  // Chris's reference settings, on his printed dial. Chart colours:
  // Brikka #2a78d6, shared #cc79a7, Switch #eb6834.
  const REFERENCES = [
    { dial: "1.2.2", clicks: 62,  usage: "Brikka", color: "#2a78d6" },
    { dial: "1.5.2", clicks: 77,  usage: "Réglage commun aux deux machines", color: "#cc79a7" },
    { dial: "1.6.2", clicks: 82,  usage: "Switch, percolation puis immersion", color: "#eb6834" },
    { dial: "2.0.2", clicks: 102, usage: "Switch, Tetsu 4:6 et Sherrycipe", color: "#eb6834" },
  ];

  // Range used by the tracker to validate an extraction for the chosen method.
  const ENTRY_METHOD_RANGES = {
    "Brikka": METHODS.find(x => x.id === "brikka"),
    "Switch": METHODS.find(x => x.id === "switch"),
  };

  /* Where the burrs touch, in printed clicks (0 to 10). Called by DATA with
     the synced setting; the method ranges follow. */
  function setZero(clicks) {
    const n = Math.round(Number(clicks));
    zero = Number.isFinite(n) && n >= 0 && n <= 10 ? n : 0;
    METHODS.forEach(x => {
      x.minC = Math.min(x.gapMin + zero, MAX_CLICKS);
      x.maxC = Math.min(x.gapMax + zero, MAX_CLICKS);
      x.dialText = dialFromClicks(x.minC) + " à " + dialFromClicks(x.maxC);
    });
    return zero;
  }
  setZero(0);

  // Parses an entry in rotation.number.click format, for example 1.5.2
  // Returns null if invalid.
  function parseDial(text) {
    if (typeof text !== "string") return null;
    const t = text.trim();
    const res = t.match(/^([0-3])\s*[.,]\s*([0-9])\s*[.,]\s*([0-4])$/);
    if (!res) return null;
    const rotation = parseInt(res[1], 10);
    const number = parseInt(res[2], 10);
    const click = parseInt(res[3], 10);
    const clicks = rotation * 50 + number * 5 + click;
    if (clicks > MAX_CLICKS) return null; // beyond the 3.0.0 stop
    return { rotation, number: number, click, clicks, microns: micronsOf(clicks) };
  }

  function bandOf(microns) {
    return GRIND_BANDS.find(b => microns >= b.min && microns < b.max) || GRIND_BANDS[GRIND_BANDS.length - 1];
  }

  function compatibleMethods(microns) {
    return METHODS.filter(x => microns >= x.minU && microns <= x.maxU);
  }

  // Checks the grind for the entry method (Brikka or Switch).
  // Returns { ok, message } without ever blocking.
  function checkRange(method, dial) {
    const p = parseDial(dial);
    if (!p) return { ok: false, message: I18N.t("grind_format") };
    const range = ENTRY_METHOD_RANGES[method];
    if (!range) return { ok: true, message: "" };
    if (p.clicks < range.minC) {
      return { ok: false, message: I18N.t("grind_too_fine", { m: method, dial: I18N.dialRange(range.dialText) }) };
    }
    if (p.clicks > range.maxC) {
      return { ok: false, message: I18N.t("grind_too_coarse", { m: method, dial: I18N.dialRange(range.dialText) }) };
    }
    return { ok: true, message: "" };
  }

  /* A setting moved by `n` clicks, "" if unreadable. Used once, by the
     migration of v9.91 that moved every stored setting to the printed dial. */
  function shiftDial(dial, n) {
    const p = parseDial(String(dial || "").trim().replace(/,/g, "."));
    return p ? dialFromClicks(p.clicks + n) : "";
  }

  return {
    MICRONS_PER_CLICK, MAX_CLICKS, METHODS, GRIND_BANDS, REFERENCES, GRINDERS,
    parseDial, dialFromClicks, bandOf, compatibleMethods, checkRange, micronsOf, clicksOfMicrons, setZero, shiftDial,
    get zero() { return zero; },
    get MICRONS_AT_STOP() { return Math.round(micronsOf(MAX_CLICKS)); },
  };
})();

/* THE SOURCE'S GRIND ON CHRIS'S C5 (v9.90, printed dial since v9.91). A
   source written in microns reads as settings of his dial, { lo, hi }. A
   source written in words (« medium fine ») stays in words: no chart maps a
   word to a click. null when there is nothing to convert. Only a landmark:
   at an equal gap his burrs drain faster (the Emi, v9.85). Read by
   js/ui-recipe-source.js for a recipe's source (RECIPE_SOURCES, recipes.js). */
function sourceGrindDials(source) {
  const m = String((source && source.grind) || "").match(/(\d+)(?:\s*à\s*(\d+))?\s*µm/);
  if (!m || typeof GRIND === "undefined") return null;
  const at = u => GRIND.dialFromClicks(GRIND.clicksOfMicrons(Number(u)));
  const lo = at(m[1]), hi = m[2] ? at(m[2]) : lo;
  return { lo, hi };
}
