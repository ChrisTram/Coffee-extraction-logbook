/* The management forms: coffees, bags, recipes, and the Settings screen.
 *
 * Since v9.18 the coffee and bag forms live in the « Mes cafés » page
 * (js/ui-coffees.js draws its shelf), the recipes keep their window.
 *
 * They share one rule: each form owns ITS editing state and does not
 * publish it. The wiring says "restore the current recipe", it does not read
 * the id to hand it back to the data layer. */
"use strict";

(() => {

  // Borrowed from the core, loaded before us.
  const { $, $$, titleAttr, toggleFailed, askConfirm, saveFallbacks, analyzableExts, extsWithCalcs,
    fmtDecimal, fmtVND, includeFailed, localNow, recipesForMethod,
    fallbacks, toast } = UI;

  // ---------- Coffee management ----------

  let editingCoffeeId = null;

  /* Cost of a cup of this coffee, at the given dose. Silent if the price or
     the bag size is missing: an invented cost would be worse than no cost.

     Second figure for NON-PURE coffees. The Sáng Tạo is 82 % coffee, so
     534 ₫ per gram of real coffee against 348 for the G4: it looks 26 % more
     expensive per gram, it is 53 % more. The real_coffee_pct field was
     only used for the caffeine calculation until now. */
  function costPerCup(coffee, dose) {
    if (!coffee.price_vnd || !coffee.bag_size_g || !(dose > 0)) return "";
    const perGram = coffee.price_vnd / coffee.bag_size_g;
    const base = I18N.t("cost_per_cup", { v: fmtVND(perGram * dose), d: fmtDecimal(dose, 1) });
    const pct = coffee.real_coffee_pct === "" || coffee.real_coffee_pct === undefined
      ? 100 : Number(coffee.real_coffee_pct);
    if (!(pct > 0) || pct >= 100) return base;
    return base + " " + I18N.t("cost_real", { v: fmtVND(perGram / (pct / 100) * dose) });
  }

  // ---------- New bag ----------
  // Saving a repurchase resets the stock counter AND gives the coffee an
  // up-to-date roast date. That second effect fixes a real lie of the old
  // model: a repurchased coffee kept the date of the very first bag, so the
  // displayed freshness was wrong forever.
  let bagCoffeeId = null;

  function openBagForm(coffeeId) {
    const c = DATA.state.coffees.find(x => x.id === coffeeId);
    if (!c) return;
    // The form lives in « Mes cafés » (v9.18): from anywhere else, the page comes first.
    UI.showCoffeesPage();
    bagCoffeeId = coffeeId;
    $("#form-bag-title").textContent = I18N.t("bag_title", { n: c.name });
    $("#s-date").value = localNow().slice(0, 10);
    $("#s-format").value = c.bag_size_g || "";
    $("#s-price").value = c.price_vnd || "";
    // The usual case is opening the bag on the day it is recorded. Chris can
    // clear the field if the bag goes into the cupboard.
    $("#s-opening").value = localNow().slice(0, 10);
    $("#s-roast").value = "";
    $("#form-coffee").hidden = true;
    $("#form-bag").hidden = false;
    UI.revealCoffeeForm($("#form-bag"), $("#s-date"));
  }

  // Closing the form also means forgetting the target coffee: the two already
  // went together, they just lived in two different files.
  function closeBagForm() {
    $("#form-bag").hidden = true;
    bagCoffeeId = null;
  }

  async function saveBag(ev) {
    ev.preventDefault();
    if (!bagCoffeeId) return;
    await DATA.addPurchase({
      coffee_id: bagCoffeeId,
      purchase_date: $("#s-date").value || localNow().slice(0, 10),
      bag_size_g: $("#s-format").value,
      price_vnd: $("#s-price").value,
      roast_date: $("#s-roast").value,
      opened_date: $("#s-opening").value,
    });
    $("#form-bag").hidden = true;
    bagCoffeeId = null;
    UI.renderCoffeeList();
    toast(I18N.t("toast_bag"));
  }

  function openCoffeeForm(id) {
    UI.showCoffeesPage();
    editingCoffeeId = id || null;
    const c = id ? DATA.state.coffees.find(x => x.id === id) : null;
    $("#form-coffee-title").textContent = c ? I18N.t("form_edit", { n: c.name }) : I18N.t("form_new_coffee");
    $("#c-name").value = c ? c.name : "";
    $("#c-roaster").value = c ? c.roaster : "";
    $("#c-origin").value = c ? c.origin : "";
    $("#c-species").value = c ? c.species : "";
    $("#c-process").value = c ? c.process : "";
    $("#c-roasting").value = c ? c.roast : "";
    $("#c-format").value = c ? c.bag_size_g : "";
    $("#c-price").value = c ? c.price_vnd : "";
    $("#c-date-roast").value = c ? c.roast_date : "";
    $("#c-machine").value = c ? c.recommended_method : "";
    $("#c-recipe").value = c ? c.recommended_recipe : "";
    $("#c-notes").value = c ? c.roaster_notes : "";
    $("#c-pct").value = c ? (c.real_coffee_pct === "" || c.real_coffee_pct === undefined ? 100 : c.real_coffee_pct) : 100;
    $("#c-ground").checked = c ? Number(c.pre_ground) === 1 : false;
    $("#c-on").checked = c ? c.active !== 0 : true;
    $("#form-bag").hidden = true;
    $("#form-coffee").hidden = false;
    UI.revealCoffeeForm($("#form-coffee"), $("#c-name"));
  }

  async function saveCoffee(ev) {
    ev.preventDefault();
    const coffee = {
      name: $("#c-name").value.trim(),
      roaster: $("#c-roaster").value.trim(),
      origin: $("#c-origin").value.trim(),
      species: $("#c-species").value.trim(),
      process: $("#c-process").value.trim(),
      roast: $("#c-roasting").value,
      bag_size_g: $("#c-format").value,
      price_vnd: $("#c-price").value,
      roast_date: $("#c-date-roast").value,
      recommended_method: $("#c-machine").value,
      recommended_recipe: $("#c-recipe").value,
      roaster_notes: $("#c-notes").value.trim(),
      real_coffee_pct: $("#c-pct").value || 100,
      tag: (editingCoffeeId && (DATA.state.coffees.find(x => x.id === editingCoffeeId) || {}).tag) || "",
      pre_ground: $("#c-ground").checked ? 1 : 0,
      active: $("#c-on").checked ? 1 : 0,
    };
    if (Number(coffee.real_coffee_pct) < 100 && !coffee.tag) coffee.tag = "café aromatisé";
    if (editingCoffeeId) await DATA.editCoffee(editingCoffeeId, coffee);
    else await DATA.addCoffee(coffee);
    $("#form-coffee").hidden = true;
    UI.renderCoffeeList();
    UI.fillCoffeeSelect();
    UI.fillFilters();
    toast(I18N.t("toast_coffee"));
  }

  // ---------- Recipe management ----------

  let editingRecipeId = null;

  function openRecipesModal() {
    renderRecipeList();
    $("#form-recipe").hidden = true;
    const m = $("#modal-recipes");
    if (!m.open) m.showModal();
  }

  function renderRecipeList() {
    $("#recipes-list").innerHTML = DATA.state.recipes.map(r =>
      '<div class="coffee-row' + (r.active === 0 ? " inactive" : "") + '">' +
      '<span class="chip-method ' + r.method.toLowerCase() + '">' + r.method + "</span>" +
      "<div><b>" + r.name + "</b><div class=\"coffee-meta\">" +
      [r.number, r.dose + " g / " + r.water + " g", I18N.t("dial") + " " + r.dial,
        DATA.isOriginalRecipe(r.id) ? "" : I18N.t("list_custom"),
        r.active === 0 ? I18N.t("list_hidden") : ""].filter(Boolean).join(" · ") +
      "</div></div>" +
      '<button class="btn btn-small" data-recipe-form="' + r.id + '">' + I18N.t("btn_edit") + "</button></div>"
    ).join("");
    $$("[data-recipe-form]").forEach(b => b.addEventListener("click", () => openRecipeForm(b.dataset.recipeForm)));
  }

  function openRecipeForm(id) {
    editingRecipeId = id || null;
    const r = id ? DATA.state.recipes.find(x => x.id === id) : null;
    $("#form-recipe-title").textContent = r ? I18N.t("form_edit", { n: r.name }) : I18N.t("form_new_recipe");
    $("#r-name").value = r ? r.name : "";
    $("#r-method").value = r ? r.method : "Switch";
    $("#r-num").value = r ? r.number : "";
    $("#r-subtitle").value = r ? r.subtitle : "";
    $("#r-dose").value = r ? r.dose : 15;
    $("#r-water").value = r ? r.water : 225;
    $("#r-temp").value = r ? r.temp : 92;
    $("#r-fire").value = r ? r.heat_level : "";
    $("#r-temp-text").value = r ? r.tempText : "";
    $("#r-dial").value = r ? r.dial : UI.FACTORY_DIAL;
    $("#r-ratio-text").value = r ? r.ratioText : "";
    $("#r-total-text").value = r ? r.totalText : "";
    $("#r-steps").value = r ? stepsToText(r.steps) : "";
    $("#r-forwho").value = r ? r.bestFor : "";
    $("#r-coffees").value = r ? r.pairedCoffees.join("\n") : "";
    $("#r-note").value = r ? r.note : "";
    $("#r-video").value = r ? r.video || "" : "";
    $("#r-default").checked = r ? !!r.isDefault : false;
    $("#r-advanced").checked = r ? !!r.advanced : false;
    $("#r-on").checked = r ? r.active !== 0 : true;
    const isOriginal = r && DATA.isOriginalRecipe(r.id);
    $("#recipe-restore").hidden = !isOriginal;
    $("#recipe-delete").hidden = !r || isOriginal;
    $("#form-recipe").hidden = false;
    $("#r-name").focus();
  }

  function readRecipeForm() {
    return {
      name: $("#r-name").value.trim(),
      method: $("#r-method").value,
      number: $("#r-num").value.trim(),
      subtitle: $("#r-subtitle").value.trim(),
      dose: $("#r-dose").value,
      water: $("#r-water").value,
      temp: $("#r-temp").value,
      heat_level: $("#r-fire").value,
      // Without a temperature target, no invented text: " °C" on its own makes no sense.
      tempText: $("#r-temp-text").value.trim() ||
        ($("#r-temp").value ? $("#r-temp").value + " °C" : ""),
      dial: $("#r-dial").value.trim().replace(/,/g, "."),
      ratioText: $("#r-ratio-text").value.trim(),
      totalText: $("#r-total-text").value.trim(),
      steps: textToSteps($("#r-steps").value),
      bestFor: $("#r-forwho").value.trim(),
      pairedCoffees: $("#r-coffees").value.split("\n").map(s => s.trim()).filter(Boolean),
      note: $("#r-note").value.trim(),
      video: $("#r-video").value.trim(),
      isDefault: $("#r-default").checked,
      advanced: $("#r-advanced").checked,
      active: $("#r-on").checked ? 1 : 0,
    };
  }

  /* Restore and delete act on the OPEN recipe, the one the form knows. The
     wiring used to just read that id to hand it back to DATA, which forced
     the modal to publish its internal state. */
  async function restoreCurrentRecipe() {
    if (!editingRecipeId) return;
    if (!await askConfirm(I18N.t("confirm_restore"))) return;
    await DATA.resetRecipe(editingRecipeId);
    $("#form-recipe").hidden = true;
    renderRecipeList();
    toast(I18N.t("toast_recipe_restored"));
  }

  async function deleteCurrentRecipe() {
    if (!editingRecipeId) return;
    if (!await askConfirm(I18N.t("confirm_delete_recipe"), { danger: true })) return;
    // Q5 (v9.20): the recipe form goes to the grounds bin before it closes.
    UI.discardScene($("#form-recipe"));
    await DATA.deleteRecipe(editingRecipeId);
    $("#form-recipe").hidden = true;
    renderRecipeList();
    toast(I18N.t("toast_recipe_deleted"));
  }

  async function saveRecipe(ev) {
    ev.preventDefault();
    const recipe = readRecipeForm();
    if (!recipe.name) { toast(I18N.t("toast_recipe_name")); return; }
    const dial = GRIND.parseDial(recipe.dial);
    if (recipe.dial && !dial) { toast(I18N.t("toast_grind_invalid")); return; }
    if (editingRecipeId) await DATA.editRecipe(editingRecipeId, recipe);
    else await DATA.addRecipe(recipe);
    $("#form-recipe").hidden = true;
    renderRecipeList();
    toast(I18N.t("toast_recipe"));
  }

  // ---------- Settings screen ----------
  /* This screen stores nothing on its own. Each row of the table edits the
     RECIPE itself, the same card as "Manage recipes": a single source of
     truth, already synced. The only settings specific to the screen are the
     two fallbacks, local to the device. */

  // The name a screen reader reads for a recipe table field (v8.76): "Chronicler · dose (g)".
  const fieldName = (r, key) => titleAttr(I18N.tr(r.name) + " · " + I18N.t(key));

  function renderParameters() {
    const rows = ["Brikka", "Switch"].map(m => {
      const list = recipesForMethod(m);
      if (!list.length) return "";
      return '<tr class="param-group"><td colspan="6">' + m + "</td></tr>" +
        list.map(r =>
          '<tr data-param-recipe="' + r.id + '">' +
          "<td>" + I18N.tr(r.name) + "</td>" +
          '<td data-l="' + I18N.t("param_col_dose") + '"><input type="number" step="0.5" min="1" data-field="dose" aria-label="' + fieldName(r, "param_col_dose") + '" value="' + (r.dose || "") + '"></td>' +
          '<td data-l="' + I18N.t("param_col_water") + '"><input type="number" step="1" min="10" data-field="water" aria-label="' + fieldName(r, "param_col_water") + '" value="' + (r.water || "") + '"></td>' +
          '<td data-l="' + I18N.t("param_col_temp") + '"><input type="number" step="1" min="60" max="100" data-field="temp" aria-label="' + fieldName(r, "param_col_temp") + '" value="' + (r.temp === "" ? "" : r.temp) +
            '" placeholder="' + I18N.t("param_empty") + '"></td>' +
          '<td data-l="' + I18N.t("param_col_heat") + '">' + (r.method === "Brikka"
            ? '<input type="number" step="1" min="1" max="10" data-field="heat_level" aria-label="' + fieldName(r, "param_col_heat") + '" value="' + (r.heat_level || "") + '">'
            : '<span class="param-none">&middot;</span>') + "</td>" +
          '<td data-l="' + I18N.t("param_col_dial") + '"><input type="text" data-field="dial" aria-label="' + fieldName(r, "param_col_dial") + '" value="' + titleAttr(r.dial || "") + '"></td>' +
          "</tr>").join("");
    }).join("");
    $("#param-recipes").innerHTML = rows;
    $("#param-dose-default").value = fallbacks.dose;
    $("#param-fire-default").value = fallbacks.fire;
    $("#param-dial").value = fallbacks.dial;
    // The grinder (v9.91): its model and the burrs' contact point.
    $("#param-grinder").value = DATA.currentSettings().grinder;
    $("#param-zero").value = GRIND.dialFromClicks(DATA.currentSettings().grinder_zero);
    // The empty jar (v9.13): empty until weighed, written with the decimal of the language.
    const tare = DATA.currentSettings().jar_tare_g;
    $("#param-jar-tare").value = tare === "" ? "" : fmtDecimal(Number(tare), 1).replace(/\s/g, "");
    STEP_FIELDS.forEach(([id, key]) => { $("#" + id).value = (fallbacks.stepSizes || {})[key]; });
    updateDialDetail();
    $("#param-beeps").checked = $("#chrono-beep").checked;
    updateFailed();
    updateSettingsIndex();
  }

  /* L6 (v8.91): EACH ROW OF THE LIST SHOWS ITS VALUE. You know what is set
     without opening the page, as in a phone's settings. */
  let currentSection = "ps-recipes";
  function updateSettingsIndex() {
    const steps = fallbacks.stepSizes || {};
    const n = UI.liveRecipes ? UI.liveRecipes().length : DATA.state.recipes.length;
    const values = {
      recipes: I18N.t("pivot_recipes", { n }),
      fallback: fallbacks.dose + " g · " + I18N.t("pivot_heat", { f: fallbacks.fire }),
      // v9.91: the grinder and where it stays, on its dial (the microns are on the page).
      dial: ((GRIND.GRINDERS.find(g => g.id === DATA.currentSettings().grinder) || GRIND.GRINDERS[0]).name).replace(/^Timemore /, "") + " · " + fallbacks.dial,
      incr: steps.step_clicks ? I18N.t("pivot_clicks", { n: steps.step_clicks }) : "",
      jar: DATA.currentSettings().jar_tare_g === "" ? I18N.t("pivot_to_weigh") : fmtDecimal(Number(DATA.currentSettings().jar_tare_g), 1) + " g",
      away: awayPivot(),
      device: I18N.t($("#chrono-beep").checked ? "pivot_beeps_on" : "pivot_beeps_off"),
      data: ($("#sync-status") || { textContent: "" }).textContent.trim().slice(0, 40),
    };
    Object.entries(values).forEach(([k, v]) => { const el = $("#piv-" + k); if (el) el.textContent = v; });
    renderAway();
    showSettingsSection(currentSection, false);
  }
  function showSettingsSection(id, open) {
    currentSection = id;
    $$(".param-section").forEach(s => s.classList.toggle("active", s.id === id));
    $$(".param-index [data-section]").forEach(b => b.setAttribute("aria-current", String(b.dataset.section === id)));
    // "This device" saves with a tap: no Save button under it.
    $("#param-actions").hidden = id === "ps-device";
    if (open) {
      $("#param-body").classList.add("expanded");
      window.scrollTo({ top: 0 });
    }
  }

  /* The toggle for including failed cups, and the count of what it leaves
     out today. A reading preference, local like the beeps. */
  function updateFailed() {
    // The blends are out whatever the box says (v9.56): only the failed ones are counted here.
    const excluded = extsWithCalcs().filter(e => !TOOLS.isBlend(e)).length - analyzableExts().length;
    $("#param-failed").checked = includeFailed();
    $("#count-failed").textContent = I18N.t("botched_excluded", { n: excluded });
  }

  // Clicks and microns under the field, to check the right setting was typed.
  function updateDialDetail() {
    const p = GRIND.parseDial($("#param-dial").value.trim().replace(/,/g, "."));
    $("#param-dial-detail").textContent = p
      ? I18N.t("param_dial_detail", { c: p.clicks, m: Math.round(p.microns) })
      : "";
  }

  // The fields of the "My correction steps" card and their settings column.
  const STEP_FIELDS = [["param-incr-notches", "step_clicks"], ["param-incr-degrees", "step_degrees"],
    ["param-incr-fire", "step_heat"], ["param-incr-water", "step_water_g"], ["param-incr-dose", "step_dose_g"]];

  async function saveParameters() {
    const dose = Number($("#param-dose-default").value);
    const heat = Number($("#param-fire-default").value);
    const dial = $("#param-dial").value.trim().replace(/,/g, ".");
    if (!(dose > 0)) { toast(I18N.t("toast_param_dose")); return; }
    if (!(heat >= 1 && heat <= 10)) { toast(I18N.t("toast_param_heat")); return; }
    if (!GRIND.parseDial(dial)) { toast(I18N.t("toast_grind_invalid")); return; }
    const zeroDial = GRIND.parseDial($("#param-zero").value.trim().replace(/,/g, ".") || "0.0.0");
    if (!zeroDial || zeroDial.clicks > 10) { toast(I18N.t("toast_param_zero")); return; }
    const grinder = $("#param-grinder").value;
    // The empty jar (v9.13): empty stays empty (no weighing), otherwise a real weight.
    const tareText = $("#param-jar-tare").value.trim().replace(/\s/g, "");
    const tare = tareText === "" ? "" : Number(tareText.replace(",", "."));
    if (tare !== "" && !(tare > 0 && tare <= 5000)) { toast(I18N.t("toast_param_jar")); return; }
    fallbacks.dose = dose;
    fallbacks.fire = Math.round(heat);
    fallbacks.dial = dial;
    /* Correction steps: an out-of-range value is not refused, normalisation
       brings it back to the default, as for a recipe's heat. */
    fallbacks.stepSizes = Object.fromEntries(STEP_FIELDS.map(([id, key]) => [key, Number($("#" + id).value)]));

    /* The recipe table is read BEFORE saving the fallbacks (v9.07): saving
       notifies, the settings screen re-renders and the typed values were gone
       by the time the rows were read. Only recipes actually touched are
       rewritten: each write stamps updated_at and would win the merge against
       another device. */
    const edits = [];
    for (const tr of $$("[data-param-recipe]")) {
      const r = DATA.state.recipes.find(x => x.id === tr.dataset.paramRecipe);
      if (!r) continue;
      const vals = {};
      tr.querySelectorAll("[data-field]").forEach(i => { vals[i.dataset.field] = i.value.trim(); });
      const changed =
        String(r.dose || "") !== vals.dose ||
        String(r.water || "") !== vals.water ||
        String(r.temp === "" ? "" : r.temp) !== vals.temp ||
        String(r.dial || "") !== vals.dial ||
        (r.method === "Brikka" && String(r.heat_level || "") !== vals.heat_level);
      if (!changed) continue;
      if (vals.dial && !GRIND.parseDial(vals.dial.replace(/,/g, "."))) { toast(I18N.t("toast_grind_invalid")); return; }
      edits.push({ r, vals });
    }

    await saveFallbacks();
    UI.loadFallbacks();
    const newTare = DATA.normalizeSettings({ jar_tare_g: tare }).jar_tare_g;
    const tareChanged = newTare !== DATA.currentSettings().jar_tare_g;
    if (tareChanged) await DATA.updateSettings({ jar_tare_g: newTare });
    const now = DATA.currentSettings();
    if (now.grinder_zero !== zeroDial.clicks || now.grinder !== grinder) {
      await DATA.updateSettings({ grinder_zero: zeroDial.clicks, grinder });
      UI.loadFallbacks();
    }

    let touched = 0;
    for (const { r, vals } of edits) {
      // The table only shows these fields: we start from the whole recipe so
      // nothing is lost along the way (steps, text, associated coffees…).
      await DATA.editRecipe(r.id, {
        ...r,
        dose: vals.dose,
        water: vals.water,
        temp: vals.temp,
        dial: vals.dial.replace(/,/g, "."),
        heat_level: r.method === "Brikka" ? vals.heat_level : "",
        // The displayed text followed the old target. Another field changed (v10.00): it keeps its words.
        tempText: String(r.temp === "" ? "" : r.temp) === vals.temp ? r.tempText : vals.temp ? vals.temp + " °C" : (r.method === "Brikka" ? I18N.t("param_temp_heat") : ""),
      });
      touched++;
    }
    renderParameters();
    UI.fillRecipeSelect();
    toast(touched ? I18N.t("toast_param_ok", { n: touched })
      : tareChanged ? (newTare === "" ? I18N.t("toast_param_jar_off") : I18N.t("toast_param_jar_ok", { t: fmtDecimal(newTare, 1) }))
      : I18N.t("toast_param_fallbacks"));
  }

  /* Opens a page of Settings from elsewhere (v9.13: the coffee sheet sends
     to « Mon bocal » when the empty jar is not weighed yet). */
  function openSettingsSection(id) {
    UI.activateScreen("settings");
    showSettingsSection(id, true);
  }

  // Made available to the other screens.
  /* Wiring of the coffee and bag forms, the recipe window and the Settings
     screen. Called once by app.js; it wires « Mes cafés » too (v9.18,
     js/ui-coffees.js), app.js being at its line cap. */
  // ---------- My time away (v9.37) ----------

  const awayDate = k => new Date(k + "T12:00").toLocaleDateString(I18N.locale(), { day: "numeric", month: "short", year: "numeric" });
  const awayText = r => I18N.t("away_range", { a: awayDate(r.from), b: awayDate(r.to) });
  // The next or current trip in the settings list, else the count.
  function awayPivot() {
    const list = UI.awayPeriods(), today = TOOLS.localDateKey(new Date());
    if (!list.length) return I18N.t("away_none");
    const next = list.find(r => r.to >= today);
    return next ? awayText(next) : String(list.length);
  }
  function renderAway() {
    const ul = $("#away-list");
    if (!ul) return;
    const list = UI.awayPeriods();
    ul.innerHTML = list.map((r, i) => '<li><span>' + TOOLS.escapeHtml(awayText(r)) + '</span><button type="button" class="btn-icon" data-away-del="' + i +
      '" aria-label="' + titleAttr(I18N.t("away_remove")) + '" title="' + titleAttr(I18N.t("away_remove")) + '">×</button></li>').join("");
    ul.hidden = !list.length;
  }
  async function saveAway(list, message) {
    await DATA.updateSettings({ away: TOOLS.awaySerialize(list) });
    renderAway();
    const el = $("#piv-away");
    if (el) el.textContent = awayPivot();
    toast(message);
  }
  function wireAway() {
    const add = $("#away-add");
    if (!add) return;
    add.addEventListener("click", () => {
      const from = $("#away-from").value, to = $("#away-to").value;
      if (!from || !to || to < from) { toast(I18N.t("away_bad")); return; }
      const list = TOOLS.awayParse(TOOLS.awaySerialize(UI.awayPeriods().concat([{ from, to }])));
      $("#away-from").value = ""; $("#away-to").value = "";
      saveAway(list, I18N.t("away_added", { r: awayText({ from, to }) }));
    });
    $("#away-list").addEventListener("click", ev => {
      const b = ev.target.closest("[data-away-del]");
      if (!b) return;
      const list = UI.awayPeriods();
      list.splice(Number(b.getAttribute("data-away-del")), 1);
      saveAway(list, I18N.t("away_removed"));
    });
  }

  function wireCatalog() {
    wireAway();
    /* The two header shortcuts disappeared along with the header (Comptoir
       redesign, step 2). The modals stay reachable where they are needed:
       #btn-manage-coffees on the Entry screen, #btn-manage-recipes in the Guide.
       Those two buttons still exist and are wired by their screens. */

    // Coffee: form, and bags
    $("#coffee-new").addEventListener("click", () => openCoffeeForm(null));
    $("#coffee-cancel").addEventListener("click", () => { $("#form-coffee").hidden = true; });
    $("#form-coffee").addEventListener("submit", saveCoffee);
    $("#form-bag").addEventListener("submit", saveBag);
    $("#bag-cancel").addEventListener("click", closeBagForm);
    UI.wireCoffees();

    // Recipes: form
    $("#recipe-new").addEventListener("click", () => openRecipeForm(null));
    $("#recipe-cancel").addEventListener("click", () => { $("#form-recipe").hidden = true; });
    $("#form-recipe").addEventListener("submit", saveRecipe);
    $("#recipe-restore").addEventListener("click", restoreCurrentRecipe);
    $("#recipe-delete").addEventListener("click", deleteCurrentRecipe);

    // Settings
    $("#param-save").addEventListener("click", saveParameters);
    $("#param-cancel").addEventListener("click", renderParameters);
    $$(".param-index [data-section]").forEach(b => b.addEventListener("click", () => showSettingsSection(b.dataset.section, true)));
    $(".param-index [data-opens-db]").addEventListener("click", () => $("#btn-data").click());
    $("#param-back").addEventListener("click", () => $("#param-body").classList.remove("expanded"));
    $("#param-dial").addEventListener("input", updateDialDetail);
    // This device's feel (v9.24): the accent of the coffee (its switch is here), the cards that tilt.
    UI.wireAccent();
    UI.wireFeel();
    // The Settings checkbox and the stopwatch one drive the same setting.
    $("#param-beeps").addEventListener("change", () => {
      $("#chrono-beep").checked = $("#param-beeps").checked;
      $("#chrono-beep").dispatchEvent(new Event("change"));
    });
    /* The dashboard redraws itself on the next visit to the screen: that is
       where the toggle changes what the numbers say. */
    $("#param-failed").addEventListener("change", () => {
      toggleFailed($("#param-failed").checked);
      updateFailed();
    });
  }

  Object.assign(UI, {
    wireCatalog, costPerCup, saveCoffee, saveParameters, saveRecipe,
    updateFailed,
    saveBag, closeBagForm, readRecipeForm, updateDialDetail, openCoffeeForm,
    openRecipeForm, openBagForm, openRecipesModal,
    renderRecipeList, renderParameters, openSettingsSection,
    restoreCurrentRecipe, deleteCurrentRecipe,
  });
})();
