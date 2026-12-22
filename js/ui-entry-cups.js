/* The entry form's CUP and WATER menus, and the small editor of the cups.
 *
 * A separate file since v10.01: js/ui-entry.js had gone over the size it is
 * allowed. It loads AFTER it, to borrow `entry`, an object mutated in place. */
"use strict";

(() => {

  const { $, $$, titleAttr, icon, toast, entry } = UI;

  // Cups: dropdown list, capacity warning, mini editor.
  function fillCupSelect() {
    const sel = $("#f-cup");
    const v = sel.value;
    sel.innerHTML = '<option value=""></option>' + DATA.state.cups.map(t =>
      '<option value="' + titleAttr(t.name) + '">' + titleAttr(t.name) + " · " + t.capacity_ml + " ml</option>").join("");
    if (entry.editId) keepCupOption(v);
    if (v && (entry.editId || DATA.state.cups.some(t => t.name === v))) sel.value = v;
  }
  // The cup being edited keeps its own cup, removed from the list since (v10.01).
  function keepCupOption(name) {
    if (name && !DATA.state.cups.some(t => t.name === name)) {
      $("#f-cup").insertAdjacentHTML("beforeend", '<option value="' + titleAttr(name) + '">' + titleAttr(name) + "</option>");
    }
  }

  /* The water menu (v9.63): the known waters, any name already on a cup, and
     « non précisée ». A blank form follows the water of the latest cup until
     Chris picks one; `keep` sets the value (an edited cup's own). */
  function fillWaterSelect(keep) {
    const sel = $("#f-water-name");
    if (!sel) return;
    const follow = typeof keep !== "string" && !entry.waterTouched && !entry.editId;
    const v = typeof keep === "string" ? keep : follow ? TOOLS.lastWater(DATA.state.extractions) : sel.value;
    const names = TOOLS.waterChoices(DATA.state.extractions, v);
    const sig = names.join("|") + "|" + I18N.locale();
    if (sel.dataset.sig !== sig) {
      sel.dataset.sig = sig;
      sel.innerHTML = '<option value="">' + titleAttr(I18N.t("water_none")) + "</option>" +
        names.map(n => '<option value="' + titleAttr(n) + '">' + titleAttr(n) + "</option>").join("");
    }
    sel.value = v || "";
  }

  /* The cup overflow warning was REMOVED. It compared the expected volume to the
     capacity and cried overflow, assuming everything is served at once. But
     you can perfectly well pour in two goes, which makes the warning wrong in
     a perfectly normal use. A warning that is wrong mostly teaches you to
     ignore warnings.
     Cup capacity remains useful: it is used to compute the milk. */


  function renderCupEditor() {
    $("#cups-list").innerHTML = DATA.state.cups.map(t =>
      '<div class="cup-row"><span>' + t.name + " · " + t.capacity_ml + ' ml</span>' +
      '<button type="button" class="btn-row danger" data-cup-delete="' + t.id + '" title="' + I18N.t("btn_delete") + '">' + icon("croix") + "</button></div>"
    ).join("");
    $$("[data-cup-delete]").forEach(b => b.addEventListener("click", async () => {
      // Q5 (v9.20): the cup of the list goes to the grounds bin.
      UI.discardScene(b.closest(".cup-row"));
      await DATA.deleteCup(b.dataset.cupDelete);
      renderCupEditor();
      fillCupSelect();
    }));
  }

  function wireCupMenus() {
    // Picked by hand: the brewer no longer decides for this entry.
    $("#f-cup").addEventListener("change", () => { entry.cupTouched = true; UI.updateMilk(); UI.updateLive(); });
    $("#f-water-name").addEventListener("change", () => { entry.waterTouched = true; UI.scheduleDraft(); });
    $("#btn-cups").addEventListener("click", () => {
      const editor = $("#cups-editor");
      editor.hidden = !editor.hidden;
      if (!editor.hidden) renderCupEditor();
    });
    $("#cup-add").addEventListener("click", async () => {
      const name = $("#cup-name").value.trim();
      const ml = parseFloat($("#cup-ml").value);
      if (!name || !(ml > 0)) { toast(I18N.t("toast_cup_invalid")); return; }
      await DATA.addCup(name, ml);
      $("#cup-name").value = "";
      $("#cup-ml").value = "";
      renderCupEditor();
      fillCupSelect();
      $("#f-cup").value = name;
      entry.cupTouched = true;
      UI.updateMilk();
      UI.updateLive();
    });
  }

  Object.assign(UI, { fillCupSelect, keepCupOption, fillWaterSelect, renderCupEditor, wireCupMenus });
})();
