/* Data schema: columns, normalisation, seed values.
 *
 * Pure: none of these functions reads or writes state, they turn a row into
 * a row. This is the layer that decides what a valid brew is, which columns
 * go into a CSV and which never do (updated_at), and what the seeded recipes and
 * cups are worth. Depends on GRIND (dial validation) and on the seeds in
 * recipes.js. */
"use strict";

const DATA_SCHEMA = (() => {

  const COFFEE_COLS = ["id", "name", "roaster", "origin", "species", "process", "roast",
    "pre_ground", "real_coffee_pct", "tag", "roaster_notes", "bag_size_g", "price_vnd",
    "roast_date", "recommended_method", "recommended_recipe", "added_date", "active"];

  const EXT_COLS = ["id", "date_time", "coffee_id", "method", "recipe", "dose_g", "water_g",
    "grind_dial", "temperature_c", "total_time_s", "flow_time_s",
    "yield_ml", "added_water_ml", "milk_ml", "stir_count", "cup", "preheated_water",
    "score_10", "diagnostic", "descriptors", "comment", "heat_level", "failed", "heating_s", "recipe_variant",
    "blend_coffee_id", "blend_g", "blend2_coffee_id", "blend2_g", "water_name"];

  /* Settings for Chris's equipment. ONE single row, with a fixed id, because
     there is a single user: see normalizeSettings for why it is a table.
     updated_at is not in the columns, as everywhere else. */
  const SETTINGS_ID = "moi";

  const SETTINGS_COLS = ["id", "dose_g", "heat_level", "grind_dial", "schema_version", "boil_s",
    "step_clicks", "step_degrees", "step_heat", "step_water_g", "step_dose_g", "drawings", "bubbles_s", "jar_tare_g", "away", "grinder", "grinder_zero", "buy_saved"];

  const RECIPE_COLS = ["id", "name", "number", "method", "family", "variant", "subtitle", "dose_g", "water_g",
    "temperature_c", "temp_text", "grind_dial", "ratio_text", "total_text", "milk",
    "steps", "best_for", "paired_coffees", "note", "is_default", "advanced", "has_variants", "active",
    "heat_level", "typical_volume", "video"];

  const CUP_COLS = ["id", "name", "capacity_ml"];

  /* BACKFILL value for Brikka brews already saved, which did not have this
     field. This is NOT the form default (see DEFAULT_PUISSANCE_FEU in app.js,
     at 4): history keeps what was plausible when it was entered, we do not
     rewrite the past when the current setting changes. */
  const HISTORICAL_FIRE_POWER = 3;

  const PURCHASE_COLS = ["id", "coffee_id", "purchase_date", "bag_size_g", "price_vnd", "roast_date", "opened_date",
    "remaining_g", "remaining_at"];

  /* THE LOGBOOK CLOCK (v8.71): the device clock corrected by its offset from
     the server, measured on every sync. A phone ten minutes fast won every
     merge for ten minutes. An offset under two seconds is network noise:
     ignored. */
  let clockOffset = 0;
  function clockNow() { return Date.now() + clockOffset; }
  function setClockOffset(ms) {
    const n = Number(ms);
    clockOffset = Number.isFinite(n) && Math.abs(n) > 2000 ? n : 0;
  }

  /* Stamps a row that was just written, so the merge knows which is the
     most recent. Call it in MUTATIONS only. */
  function stampRow(row) {
    row.updated_at = clockNow();
    return row;
  }

  /* NO TAG CAN GET IN (v8.73). Entered text (names, comments, recipes) is
     rendered as HTML in dozens of places: a booby-trapped name arriving via a
     CSV or the sync ("<img onerror=…>") would have run code on the site, with
     access to the logbook. Angle brackets are replaced on input with their
     typographic cousins ‹ ›, which read the same and never form a tag. Second
     lock: the Worker's security policy forbids any inline script. Ids only
     keep safe characters. */
  const safeText = v => String(v === undefined || v === null ? "" : v).replace(/</g, "‹").replace(/>/g, "›");
  const safeId = v => String(v === undefined || v === null ? "" : v).trim().replace(/[^\w\-.@]/g, "");

  // A number, or empty when the value is missing: never 0 by default (v8.71).
  // A CSV without a score column gave scores of 0/10.
  const numberOrEmpty = v => (v === "" || v === undefined || v === null ? "" : Number(v));

  /* Carries known timestamps over to rows coming from a CSV.
     ESSENTIAL: CSVs do not carry `updated_at`, so rereading the linked folder
     would reset everything to zero. Consequence if we skip it, and it was a
     real bug: editing a brew offline then RELOADING the page before the sync
     ran lost the edit, overwritten by the server version, which was stamped.

     If the CONTENT changed compared with what we had in memory, we stamp it
     now: a spreadsheet edit is a deliberate act, it must win the merge. An
     unknown row is new, so it is stamped too.

     `flat` gives the columns of a row that does not use their names: a recipe
     says `dose`, its column `dose_g` (v10.27). Without it both sides read as
     empty, the row passed for unchanged and the sync undid the import. */
  function carryTimestamps(readRows, known, cols, flat = r => r) {
    const byId = new Map((known || []).map(r => [r.id, r]));
    const fields = cols.filter(c => c !== "id");
    return readRows.map(row => {
      const prev = byId.get(row.id);
      if (!prev) return stampRow(row);
      const before = flat(prev), after = flat(row);
      const same = fields.every(c => {
        const a = before[c], b = after[c];
        return String(a === undefined || a === null ? "" : a) === String(b === undefined || b === null ? "" : b);
      });
      row.updated_at = same ? (Number(prev.updated_at) || 0) : clockNow();
      return row;
    });
  }

  /* EVERY ROW ENTERS THROUGH HERE, and its French names from before v9.06
     (nom, note_sur_10, maj_le...) are translated first, whatever it comes
     from: IndexedDB, a CSV, the server, the demo. See js/legacy-names.js. */
  const fromLegacy = (table, r) => LEGACY.renameRow(table, r || {});

  function normalizeCoffee(r) {
    r = fromLegacy("coffees", r);
    return {
      id: safeId(r.id),
      // Sync timestamp. KEPT as is here: normalising runs on load as well
      // as on write, and restamping on load would make every device believe
      // it is the most recent. Mutations do the stamping, explicitly. Never
      // in CSVs: the exported columns are listed by hand (see csvSerialize).
      updated_at: Number(r.updated_at) || 0,
      name: safeText(r.name), roaster: safeText(r.roaster), origin: safeText(r.origin),
      species: safeText(r.species), process: safeText(r.process), roast: safeText(r.roast),
      pre_ground: Number(r.pre_ground) === 1 ? 1 : 0,
      real_coffee_pct: r.real_coffee_pct === "" || r.real_coffee_pct === undefined
        ? 100 : Math.max(1, Math.min(100, Number(r.real_coffee_pct) || 100)),
      tag: safeText(r.tag),
      roaster_notes: safeText(r.roaster_notes),
      bag_size_g: r.bag_size_g === "" || r.bag_size_g === undefined ? "" : Number(r.bag_size_g),
      price_vnd: r.price_vnd === "" || r.price_vnd === undefined ? "" : Number(r.price_vnd),
      roast_date: r.roast_date || "",
      recommended_method: safeText(r.recommended_method),
      recommended_recipe: safeText(r.recommended_recipe),
      added_date: r.added_date || "",
      active: Number(r.active) === 0 ? 0 : 1,
    };
  }

  // Today's date in LOCAL time (never toISOString, UTC+7 offset). Same
  // definition as everywhere else: tools.js.
  function localDateToday() {
    return TOOLS.localDateKey(new Date());
  }

  /* THE BLEND (v9.56): the second coffee of a cup and its grams, a share of
     dose_g (TOOLS.blendGrams). The two go together: without a coffee, without
     grams, or with the cup's own coffee again, both read back empty. Empty
     for every cup before: a missing column needs no migration. */
  /* A THIRD COFFEE (v9.60): the same pair once more, blend2_coffee_id and
     blend2_g. A coffee is in the cup once (a pair naming a coffee already
     there reads back empty), and a third coffee alone moves up to the second
     place: there is no hole between them. Always two pairs, empty or not. */
  function blendOf(r) {
    const seen = [String(r.coffee_id || "")], out = [];
    [["blend_coffee_id", "blend_g"], ["blend2_coffee_id", "blend2_g"]].forEach(cols => {
      const id = safeId(r[cols[0]]), raw = r[cols[1]];
      const g = Math.round(Number(String(raw === undefined || raw === null ? "" : raw).replace(",", ".")) * 10) / 10;
      if (!id || seen.includes(id) || !Number.isFinite(g) || !(g > 0)) return;
      seen.push(id);
      out.push({ id: id, g: g });
    });
    while (out.length < 2) out.push({ id: "", g: "" });
    return out;
  }

  function normalizeExtraction(r) {
    r = fromLegacy("extractions", r);
    const blend = blendOf(r);
    return {
      id: safeId(r.id),
      // Sync timestamp. KEPT as is here: normalising runs on load as well
      // as on write, and restamping on load would make every device believe
      // it is the most recent. Mutations do the stamping, explicitly. Never
      // in CSVs: the exported columns are listed by hand (see csvSerialize).
      updated_at: Number(r.updated_at) || 0,
      date_time: r.date_time || "",
      coffee_id: r.coffee_id || "",
      method: safeText(r.method),
      recipe: safeText(r.recipe),
      dose_g: numberOrEmpty(r.dose_g),
      water_g: numberOrEmpty(r.water_g),
      grind_dial: safeText(r.grind_dial),
      temperature_c: numberOrEmpty(r.temperature_c),
      total_time_s: numberOrEmpty(r.total_time_s),
      flow_time_s: numberOrEmpty(r.flow_time_s),
      // volume_tasse_ml, the field's name before v8, is translated by fromLegacy.
      yield_ml: r.yield_ml === "" || r.yield_ml === undefined ? "" : Number(r.yield_ml),
      added_water_ml: r.added_water_ml === "" || r.added_water_ml === undefined ? "" : Number(r.added_water_ml),
      milk_ml: r.milk_ml === "" || r.milk_ml === undefined ? "" : Number(r.milk_ml),
      stir_count: r.stir_count === "" || r.stir_count === undefined ? "" : Number(r.stir_count),
      cup: safeText(r.cup),
      preheated_water: Number(r.preheated_water) === 1 ? 1 : "",
      // Heat power, personal scale from 1 to 10. Clamped and rounded: an
      // out-of-range value edited in a spreadsheet is brought back in, not dropped.
      heat_level: r.heat_level === "" || r.heat_level === undefined || r.heat_level === null
        ? "" : Math.max(1, Math.min(10, Math.round(Number(r.heat_level)) || 1)),
      score_10: numberOrEmpty(r.score_10),
      diagnostic: safeText(r.diagnostic),
      descriptors: safeText(r.descriptors),
      comment: safeText(r.comment),
      /* Failed: 1 or empty. Empty means "not said", not "successful", and it
         is the value of every cup older than the flag. No migration is needed
         for all that: a column missing from an old CSV reads back empty,
         which is exactly the right default. */
      failed: Number(r.failed) === 1 ? 1 : "",
      /* Time the kettle spent on the heat, in seconds, Switch only. This is
         Chris's measurement; the stored temperature is its estimate,
         correctable by hand. Empty for the Brikka and for all earlier
         history: a missing column reads back empty, no migration. */
      heating_s: r.heating_s === "" || r.heating_s === undefined || r.heating_s === null
        ? "" : Math.max(0, Math.round(Number(r.heating_s)) || 0),
      /* The options of a recipe that has some (v9.53): for the Tetsu 4:6,
         "sweet-heavy", how the first 40 percent were split and in how many
         pours the last 60 went (TETSU, recipes.js). Empty for every other
         recipe, and an unknown value reads back empty. */
      recipe_variant: TETSU.clean(r.recipe_variant),
      blend_coffee_id: blend[0].id,
      blend_g: blend[0].g,
      blend2_coffee_id: blend[1].id,
      blend2_g: blend[1].g,
      /* The water the cup was brewed with (v9.63), a name: "Aquafina",
         "LaVie". Empty means "not said". */
      water_name: safeText(r.water_name).trim().slice(0, 40),
    };
  }

  // Recipe: internal JS shape <-> CSV row readable in a spreadsheet.
  // Steps are encoded one per segment "m:ss text" or "- text",
  // separated by " || ". Associated coffees are separated by " ; ".
  /* Equipment settings. A one-row TABLE rather than a dedicated mechanism:
     merging by updated_at, tombstones and network sanitising already exist.
     These three values describe Chris's EQUIPMENT, not his device: his
     grinder dial is the same seen from the phone and the computer, whereas
     the theme and the beeps rightly stay in localStorage. */
  function normalizeSettings(r) {
    r = fromLegacy("settings", r);
    const num = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
    };
    return {
      id: SETTINGS_ID,
      updated_at: Number(r && r.updated_at) || 0,
      dose_g: num(r && r.dose_g, 0.1, 100, 15),
      /* 3, like the interface's factory fallback and the recipe seed: three
         places, one single value, otherwise a new logbook and an existing
         logbook do not announce the same heat. */
      heat_level: num(r && r.heat_level, 1, 10, 3),
      grind_dial: typeof (r && r.grind_dial) === "string" && GRIND.parseDial(r.grind_dial)
        ? r.grind_dial : "1.5.2",
      // Schema version of the document, see SCHEMA_STEPS. Stored here because
      // this row is the only synced place that is not coffee data: the
      // version must travel with the data it describes.
      schema_version: num(r && r.schema_version, 0, 999, 0),
      /* Time Chris's kettle takes to boil from tap water, in seconds.
         Describes his EQUIPMENT, so synced like the dial. Used to estimate the
         Switch temperature from the heating time.

         120 SECONDS by default, not zero. The original choice was zero, with
         a valid reason: without a measurement, an INVENTED factory value
         would produce wrong degrees that look serious. Its cost was that the
         feature stayed off until you went to set it, and nothing said so
         when you typed a heating time. Chris has since measured his kettle,
         2 minutes from tap to rolling boil: the value is no longer invented,
         and the original reasoning no longer applies. THIS default is what
         feeds fallbacks.boil, not the interface constant. */
      boil_s: num(r && r.boil_s, 30, 1800, 120),
      /* The kettle's second marker (v8.59): the first bubbles RISING, around
         88 °C. It bends the degree estimate (recipes.js). 1:30 by default,
         what Chris timed; a row from before v8.59 takes it without
         migration. A marker set after the boil is not refused here: the
         model replaces it with three quarters of the boil time. */
      bubbles_s: num(r && r.bubbles_s, 10, 1790, 90),
      /* The STEPS of the quantified correction (v8.48), for a "slightly"
         diagnosis; a strong diagnosis doubles them. Defaults drawn from the
         correction sentences ("un ou deux crans", "2 à 3 degrés", "un gramme
         de café"), adjustable in Settings. A row from before v8.48 lacks these
         columns: it takes the defaults, without migration. */
      step_clicks: num(r && r.step_clicks, 1, 10, 2),
      step_degrees: num(r && r.step_degrees, 1, 6, 2),
      step_heat: num(r && r.step_heat, 1, 3, 1),
      step_water_g: num(r && r.step_water_g, 5, 60, 15),
      step_dose_g: num(r && r.step_dose_g, 0.5, 3, 1),
      /* The dashboard drawings (v8.57), in the chosen order, "!" in front of
         hidden ones: "shelf,!clock,podium". Empty = the original order,
         all visible. An unknown name is ignored on read. */
      drawings: String(r && r.drawings || "").replace(/[^a-z!,]/g, "").slice(0, 200),
      /* THE EMPTY JAR (v9.13, Q8): what Chris's coffee jar weighs empty, lid
         included, in grams with one decimal. EMPTY by default and kept empty
         until he weighs it: an invented weight would turn every weighing into
         a wrong stock that looks exact. A French comma is read too (a value
         typed in a spreadsheet). Out of range (0, 5000] goes back to empty. */
      jar_tare_g: jarTare(r && r.jar_tare_g),
      /* AWAY (v9.37): the trips, "from/to;from/to", cleaned on read
         (TOOLS.awayParse). Empty by default. */
      away: TOOLS.awaySerialize(TOOLS.awayParse(r && r.away)),
      /* THE GRINDER (v9.91): its model, and where its burrs touch, in
         printed clicks (0 to 10). Every setting is what the dial reads; the
         contact point only says where the microns start (GRIND.setZero).
         0 on a new logbook; Chris's, 2 (0.0.2), comes with the migration
         that moved his settings to the printed dial. */
      grinder: GRIND.GRINDERS.some(g => g.id === (r && r.grinder)) ? r.grinder : GRIND.GRINDERS[0].id,
      grinder_zero: Math.round(num(r && r.grinder_zero, 0, 10, 0)),
      /* THE COFFEES PUT ASIDE (v10.23) on « Cafés à acheter »: ids of the
         buying guide, "id,id", the last one kept last. Synced: chosen on the
         phone, ordered from the computer. An id the guide no longer has is
         kept here and simply not drawn. */
      buy_saved: [...new Set(String(r && r.buy_saved || "").split(",").map(x => x.trim()).filter(x => /^[a-z0-9][a-z0-9-]{0,90}$/.test(x)))].slice(-200).join(","),
    };
  }

  function jarTare(v) {
    const s = String(v === undefined || v === null ? "" : v).trim().replace(",", ".");
    const n = Number(s);
    return s !== "" && Number.isFinite(n) && n > 0 && n <= 5000 ? Math.round(n * 10) / 10 : "";
  }

  function normalizeRecipe(r) {
    r = fromLegacy("recipes", r);
    return {
      id: safeId(r.id),
      // Sync timestamp. KEPT as is here: normalising runs on load as well
      // as on write, and restamping on load would make every device believe
      // it is the most recent. Mutations do the stamping, explicitly. Never
      // in CSVs: the exported columns are listed by hand (see csvSerialize).
      updated_at: Number(r.updated_at) || 0,
      name: safeText(r.name),
      number: safeText(r.number),
      method: r.method === "Switch" ? "Switch" : "Brikka",
      family: safeText(r.family),
      variant: safeText(r.variant),
      milk: r.milk !== undefined && r.milk !== "" ? (Number(r.milk) === 1 || r.milk === true) : false,
      subtitle: safeText(r.subtitle),
      dose: Number(r.dose_g !== undefined ? r.dose_g : r.dose) || 0,
      water: Number(r.water_g !== undefined ? r.water_g : r.water) || 0,
      // "" means NO target, which is not the same thing as 0 degrees.
      // On the Brikka the temperature depends on the flame, fixing it makes no sense.
      temp: (() => {
        const v = r.temperature_c !== undefined ? r.temperature_c : r.temp;
        return v === "" || v === null || v === undefined ? "" : (Number(v) || "");
      })(),
      // Heat power targeted by the recipe, Brikka only. Prefills the entry
      // form like the dose and the dial do.
      heat_level: r.heat_level === "" || r.heat_level === undefined || r.heat_level === null
        ? "" : Math.max(1, Math.min(10, Math.round(Number(r.heat_level)) || 1)),
      /* TYPICAL cup yield, declared by the recipe. It is not a computed
         estimate: the Brikka deliberately has none, the old formula announced
         139 ml where Chris measures 90 to 115. It is a measured figure,
         written in the recipe, and it is used to compute the milk when the
         cup volume was not recorded. */
      typicalVolume: (() => {
        const v = r.typical_volume !== undefined ? r.typical_volume : r.typicalVolume;
        return v === "" || v === null || v === undefined ? "" : (Number(v) || "");
      })(),
      tempText: safeText(r.temp_text !== undefined ? r.temp_text : r.tempText),
      dial: safeText(r.grind_dial !== undefined ? r.grind_dial : r.dial),
      ratioText: safeText(r.ratio_text !== undefined ? r.ratio_text : r.ratioText),
      totalText: safeText(r.total_text !== undefined ? r.total_text : r.totalText),
      steps: (Array.isArray(r.steps) ? r.steps
        : textToSteps(String(r.steps || "").split("||").join("\n"))).map(e => ({ ...e, text: safeText(e.text) })),
      bestFor: safeText(r.best_for !== undefined ? r.best_for : r.bestFor),
      pairedCoffees: (Array.isArray(r.pairedCoffees) ? r.pairedCoffees
        : String(r.paired_coffees || "").split(";").map(s => s.trim()).filter(Boolean)).map(safeText),
      note: safeText(r.note),
      /* The recipe video (v8.64): a link, YouTube or other. The Guide embeds
         the player when it is YouTube, otherwise it gives the link. Only
         http and https pass: a "javascript:" link is never written. */
      video: /^https?:\/\//i.test(String(r.video || "").trim()) ? String(r.video).trim().slice(0, 300) : "",
      isDefault: r.is_default !== undefined ? Number(r.is_default) === 1 : !!r.isDefault,
      advanced: r.advanced !== undefined && r.advanced !== "" ? (Number(r.advanced) === 1 || r.advanced === true) : false,
      has_variants: r.has_variants !== undefined && r.has_variants !== "" ? (Number(r.has_variants) === 1 || r.has_variants === true) : false,
      active: Number(r.active) === 0 ? 0 : 1,
    };
  }

  function recipeToRow(r) {
    return {
      id: r.id, name: r.name, number: r.number, method: r.method, family: r.family,
      variant: r.variant,
      subtitle: r.subtitle,
      dose_g: r.dose, water_g: r.water, temperature_c: r.temp, temp_text: r.tempText,
      grind_dial: r.dial, ratio_text: r.ratioText, total_text: r.totalText,
      milk: r.milk ? 1 : 0,
      steps: stepsToText(r.steps).split("\n").filter(Boolean).join(" || "),
      best_for: r.bestFor,
      paired_coffees: r.pairedCoffees.join(" ; "),
      note: r.note,
      is_default: r.isDefault ? 1 : 0,
      advanced: r.advanced ? 1 : 0,
      has_variants: r.has_variants ? 1 : 0,
      active: r.active,
      /* heat_level was missing here although it has been in RECIPE_COLS
         since it existed: csvSerialize reads ligne[colonne], so the column
         came out EMPTY. Exporting the recipes then reading them back erased
         the heat target of all ten recipes, silently. The covered-columns
         check, in tools/data.test.mjs, now prevents the omission. */
      heat_level: r.heat_level,
      typical_volume: r.typicalVolume,
      video: r.video,
    };
  }

  function defaultRecipes() {
    return STARTER_RECIPES.map(r => normalizeRecipe({
      ...r,
      steps: r.steps.map(e => ({ ...e })),
      pairedCoffees: [...r.pairedCoffees],
    }));
  }

  function normalizePurchase(r) {
    r = fromLegacy("purchases", r);
    return {
      id: safeId(r.id),
      updated_at: Number(r.updated_at) || 0,
      coffee_id: r.coffee_id || "",
      purchase_date: r.purchase_date || "",
      bag_size_g: r.bag_size_g === "" || r.bag_size_g === undefined ? "" : Number(r.bag_size_g),
      price_vnd: r.price_vnd === "" || r.price_vnd === undefined ? "" : Number(r.price_vnd),
      roast_date: r.roast_date || "",
      /* Day the bag was OPENED, the only freshness that counts here. Empty
         while it sleeps in the cupboard, which is information in itself. */
      opened_date: r.opened_date || "",
      /* THE MANUAL COUNT (v8.96): the grams Chris weighed or estimated in the
         bag, and when ("AAAA-MM-JJTHH:MM", the cups' local time). Stock
         restarts from this figure instead of the full bag size, and only the
         cups after it are subtracted. */
      remaining_g: r.remaining_g === "" || r.remaining_g === undefined || r.remaining_g === null ||
        !Number.isFinite(Number(r.remaining_g)) ? "" : Number(r.remaining_g),
      remaining_at: r.remaining_at || "",
    };
  }

  function normalizeCup(r) {
    r = fromLegacy("cups", r);
    return {
      id: safeId(r.id),
      // Sync timestamp. KEPT as is here: normalising runs on load as well
      // as on write, and restamping on load would make every device believe
      // it is the most recent. Mutations do the stamping, explicitly. Never
      // in CSVs: the exported columns are listed by hand (see csvSerialize).
      updated_at: Number(r.updated_at) || 0,
      name: safeText(r.name),
      capacity_ml: Number(r.capacity_ml) || 0,
    };
  }

  function defaultCups() {
    return STARTER_CUPS.map(t => normalizeCup(t));
  }

  /* IDS THAT NO LONGER COLLIDE (v8.71). The id used to be "list length + 1":
     the phone and the computer both produced "e124", and on sync one of the
     two cups silently overwrote the other. Now: the time in base 36 plus
     four random characters. Old ids stay valid, no code reads them as
     numbers. */
  function newId(prefix, list) {
    let id;
    do {
      id = prefix + clockNow().toString(36) + Math.random().toString(36).slice(2, 6);
    } while (list.some(x => x.id === id));
    return id;
  }

  /* THE THERMOMETER (v9.36). Until the morning of 12 October 2026 the Switch
     temperatures were estimates from the kettle's time on the stove, and
     Chris found them off the mark: he asked to ignore them. They are blanked
     when the data is READ (local load and sync), never deleted from the
     stored document: removing this rule brings them back. A cup that is
     edited afterwards is saved without its estimate. The demo keeps its own.
     v9.81: here, shared with the catalogue connector (tools/logbook-mcp.mjs),
     which showed them and could carry one into a new cup. */
  const THERMOMETER_FROM = "2026-10-12T12:00";
  function dropEstimatedTemps(list) {
    return list.map(x => x.temperature_c !== "" && String(x.date_time || "") < THERMOMETER_FROM ? { ...x, temperature_c: "" } : x);
  }

  return {
    THERMOMETER_FROM, dropEstimatedTemps,
    COFFEE_COLS, EXT_COLS, SETTINGS_ID, SETTINGS_COLS, RECIPE_COLS, CUP_COLS, PURCHASE_COLS,
    HISTORICAL_FIRE_POWER,
    stampRow, carryTimestamps, newId, localDateToday, clockNow, setClockOffset,
    normalizeCoffee, normalizeExtraction, normalizeSettings, normalizeRecipe, normalizePurchase,
    normalizeCup, recipeToRow, defaultRecipes, defaultCups,
  };
})();
