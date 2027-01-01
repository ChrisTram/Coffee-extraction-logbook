/* THE LATEST CUPS OF THIS COFFEE WITH THIS RECIPE (v10.17), in the entry form. Chris: « quand je sélectionne un café et une
 * recette, que je voie les 5 dernières saisies de cette combinaison, avec
 * possibilité de cliquer pour reproduire ».
 *
 * Five cups, then ten, then ten more at each tap. A cup unfolds in place on
 * its tastes and its comment; « Refaire » puts its settings in the form and
 * leaves what is already typed (the score, the tastes, the comment, the time,
 * the date). The twin cups of the side panel (js/ui-entry-aside.js) answer
 * another question: the same grind, whatever the coffee.
 *
 * v10.29: the list no longer sits in the form, where it pushed the settings
 * down and changed height at every choice. A chip beside « Recette » says how
 * many cups and their average; the list floats over the form while the mouse
 * is on it, or at a tap, which also holds it open. */
"use strict";

(() => {

  const { $, $$, titleAttr, fmtDuration, fmtDecimal, isFailed, entry, toast } = UI;
  const esc = TOOLS.escapeHtml;
  const FIRST = 5, SECOND = 10, STEP = 10;
  const LEAVE_MS = 300; // the way from the chip to the list crosses the menu
  const view = { key: "", shown: FIRST, html: "", held: false, timer: 0 };
  const forecast = { key: "", guess: null };

  // The cups of a coffee with a recipe, the latest first. A blend is another drink.
  function cupsOf(coffeeId, recipe) {
    if (!coffeeId || !recipe) return [];
    return DATA.state.extractions.filter(e => e.coffee_id === coffeeId && e.recipe === recipe && !TOOLS.isBlend(e))
      .sort((a, b) => String(b.date_time).localeCompare(String(a.date_time)));
  }
  const said = v => v !== "" && v !== undefined && v !== null;
  function settingsText(e) {
    return [said(e.dose_g) ? e.dose_g + " g" + (said(e.water_g) ? " / " + e.water_g + " g" : "") : "",
      said(e.grind_dial) ? I18N.t("dial") + " " + e.grind_dial : "",
      e.method === "Switch" && said(e.temperature_c) ? e.temperature_c + " °C" : "",
      e.method === "Brikka" && said(e.heat_level) ? I18N.t("twins_heat", { f: e.heat_level }) : "",
      said(e.total_time_s) ? fmtDuration(Number(e.total_time_s)) : ""].filter(Boolean).join(" · ");
  }
  function dayOf(e) {
    const d = new Date(e.date_time);
    if (isNaN(d)) return String(e.date_time);
    const thisYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(I18N.locale(), { day: "numeric", month: "short", ...(thisYear ? {} : { year: "numeric" }) });
  }
  function rowHtml(e, best) {
    const more = [UI.historyTastes(e), String(e.diagnostic || "").split("|").filter(Boolean).map(d => esc(I18N.diag(d))).join(", "),
      e.comment ? "« " + esc(e.comment) + " »" : ""].filter(Boolean);
    return '<li class="rc-row"><details data-rc="' + titleAttr(e.id) + '"><summary>' +
      '<span class="rc-date">' + esc(dayOf(e)) + "</span>" +
      '<b class="rc-score">' + (said(e.score_10) ? esc(fmtDecimal(Number(e.score_10), 1)) : "·") + "</b>" +
      '<span class="rc-settings">' + esc(settingsText(e)) +
      (e.id === best ? '<span class="rc-badge">' + esc(I18N.t("rcup_best")) + "</span>" : "") +
      (isFailed(e) ? '<span class="rc-badge rc-failed">' + esc(I18N.t("rcup_failed")) + "</span>" : "") + "</span></summary>" +
      '<div class="rc-more">' + (more.length ? more.map(x => "<p>" + x + "</p>").join("") : "<p>" + esc(I18N.t("rcup_nothing")) + "</p>") + "</div></details>" +
      '<button type="button" class="btn btn-small rc-redo" data-rc-redo="' + titleAttr(e.id) + '" aria-label="' +
      titleAttr(I18N.t("rcup_redo_label", { d: dayOf(e) })) + '">' + esc(I18N.t("rcup_redo")) + "</button></li>";
  }

  function openList(open, held) {
    clearTimeout(view.timer);
    view.held = open && !!held;
    $("#recent-cups").hidden = !open;
    $("#rc-chip").setAttribute("aria-expanded", String(open));
  }

  /* v10.45: the score to expect, before the cup is made. Never when correcting
     a cup, nor for a blend, which the model does not know. */
  function updateForecast() {
    const zone = $("#rc-forecast");
    if (!zone) return;
    const cups = DATA.state.extractions, coffeeId = $("#f-coffee").value, recipe = $("#f-recipe").value;
    zone.hidden = true;
    if (entry.editId || UI.readBlend()) return;
    // The form refreshes at each change: only count again when something the score depends on moved.
    const key = [coffeeId, recipe, cups.length, cups.reduce((m, e) => Math.max(m, Number(e.updated_at) || 0), 0), I18N.locale()].join("|");
    if (key !== forecast.key) {
      forecast.key = key;
      forecast.guess = TUNING.scoreForecast(cups, { coffee_id: coffeeId, recipe, date_time: new Date().toISOString() });
    }
    const guess = forecast.guess;
    if (!guess) return;
    zone.hidden = false;
    const words = { m: fmtDecimal(guess.score, 1), e: fmtDecimal(guess.margin, 1) };
    zone.innerHTML = I18N.t("rcup_forecast", words);
    zone.title = I18N.t("rcup_forecast_title", words);
  }

  function updateRecentCups() {
    updateForecast();
    const zone = $("#recent-cups"), chip = $("#rc-chip");
    if (!zone || !chip) return;
    const coffeeId = $("#f-coffee").value, recipe = $("#f-recipe").value;
    // Correcting a saved cup is not brewing one: nothing to copy.
    chip.hidden = !!entry.editId || !coffeeId || !recipe;
    if (chip.hidden) { openList(false); return; }
    const key = coffeeId + "|" + recipe;
    if (key !== view.key) { view.key = key; view.shown = FIRST; openList(false); }
    const cups = cupsOf(coffeeId, recipe);
    const rated = cups.filter(e => said(e.score_10) && !isFailed(e));
    const best = rated.length > 1 ? rated.reduce((a, e) => (Number(e.score_10) > Number(a.score_10) ? e : a)).id : "";
    const left = cups.length - view.shown;
    const next = view.shown < SECOND ? SECOND - view.shown : STEP;
    const count = { n: cups.length, s: cups.length > 1 ? "s" : "" };
    const average = rated.length ? fmtDecimal(TOOLS.average(rated.map(e => Number(e.score_10))), 1) : "";
    chip.disabled = !cups.length;
    chip.textContent = !cups.length ? I18N.t("rcup_first") : average ? I18N.t("rcup_chip", { ...count, m: average }) : I18N.t("rcup_count", count);
    chip.setAttribute("aria-label", cups.length ? I18N.t("rcup_title") + ", " + chip.textContent : I18N.t("rcup_none"));
    if (!cups.length) openList(false);
    const html = !cups.length ? "" : '<div class="rc-head"><h4>' + esc(I18N.t("rcup_title")) + "</h4><span>" +
        esc(I18N.t("rcup_count", count) + (rated.length > 1 ? " · " + I18N.t("rcup_average", { m: average }) : "")) + "</span></div>" +
        '<ol class="rc-list">' + cups.slice(0, view.shown).map(e => rowHtml(e, best)).join("") + "</ol>" +
        '<div class="rc-foot">' + (left > 0 ? '<button type="button" class="btn btn-small btn-subtle" data-rc-next>' + esc(I18N.t("rcup_next", { n: Math.min(left, next) })) + "</button>" : "") +
        '<button type="button" class="btn btn-small btn-subtle" data-rc-journal>' + esc(I18N.t("rcup_journal")) + "</button></div>";
    if (html === view.html) return;
    // What was unfolded stays so.
    const open = new Set($$("#recent-cups details[open]").map(d => d.dataset.rc));
    zone.innerHTML = html;
    view.html = html;
    zone.querySelectorAll("details").forEach(d => { if (open.has(d.dataset.rc)) d.open = true; });
  }

  // The settings of that cup, and what is already typed of the new one.
  function redoFrom(id) {
    const ext = DATA.state.extractions.find(e => e.id === id);
    if (!ext) return;
    const y = window.scrollY, date = entry.dateTouched ? $("#f-date").value : "";
    const time = UI.readDuration("f-total");
    UI.loadExtractionIntoEntry({ ...UI.settingsOnly(ext), score_10: UI.entryRating(), comment: $("#f-comment").value,
      diagnostic: [...entry.diagnostics].join("|"), descriptors: [...entry.descriptors].join("|"), total_time_s: time === null ? "" : time }, true);
    if (date) { $("#f-date").value = date; UI.markDateTouched(); }
    entry.touched = true;
    UI.scheduleDraft();
    openList(false);
    window.scrollTo({ top: y });
    toast(I18N.t("setting_prefilled"));
  }

  function wireRecentCups() {
    const zone = $("#recent-cups"), chip = $("#rc-chip"), field = $("#field-recipe");
    if (!zone || !chip) return;
    chip.addEventListener("pointerenter", ev => { if (ev.pointerType === "mouse" && zone.hidden) openList(true); });
    chip.addEventListener("click", () => openList(!view.held, true));
    // The mouse keeps the list open from the chip to the list, over the menu between them.
    field.addEventListener("pointerenter", () => clearTimeout(view.timer));
    field.addEventListener("pointerleave", ev => {
      clearTimeout(view.timer);
      if (ev.pointerType === "mouse" && !view.held) view.timer = setTimeout(() => openList(false), LEAVE_MS);
    });
    document.addEventListener("pointerdown", ev => {
      if (!zone.hidden && !zone.contains(ev.target) && !chip.contains(ev.target)) openList(false);
    });
    field.addEventListener("focusout", ev => {
      if (!zone.hidden && ev.relatedTarget && !zone.contains(ev.relatedTarget) && ev.relatedTarget !== chip) openList(false);
    });
    document.addEventListener("keydown", ev => {
      if (ev.key !== "Escape" || zone.hidden) return;
      if (zone.contains(document.activeElement)) chip.focus();
      openList(false);
    });
    zone.addEventListener("click", ev => {
      view.held = true; // a click in the list holds it: the mouse may wander off while reading
      const redo = ev.target.closest("[data-rc-redo]");
      if (redo) { redoFrom(redo.dataset.rcRedo); return; }
      if (ev.target.closest("[data-rc-next]")) {
        const before = view.shown;
        view.shown += view.shown < SECOND ? SECOND - view.shown : STEP;
        updateRecentCups();
        const first = zone.querySelectorAll(".rc-row summary")[before];
        if (first) first.focus({ preventScroll: true });
        return;
      }
      if (!ev.target.closest("[data-rc-journal]")) return;
      openList(false);
      UI.openHistoryOn({ "h-coffee": $("#f-coffee").value, "h-search": $("#f-recipe").value });
    });
    // A cup saved, rated or deleted elsewhere (the panel, the sync).
    DATA.subscribe(() => { if (UI.nav.screenName === "entry") updateRecentCups(); });
  }

  Object.assign(UI, { updateRecentCups, updateForecast, wireRecentCups, recentCupsOf: cupsOf });
})();
