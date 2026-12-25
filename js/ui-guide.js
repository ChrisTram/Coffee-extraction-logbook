/* Guide screen: the reference recipes, the step-by-step mode, the grind
 * converter and the range tables.
 *
 * The recipes shown here adapt to the grams of water actually entered: a
 * recipe written for 240 g shown as-is to someone pouring 150 would be a
 * trap, not a reference. */
"use strict";

(() => {

  // Borrowed from the core, loaded before us.
  const { $, $$, debounce, titleAttr, setPressed, saveFallbacks, analyzableExts, fmtDecimal, fmtDuration, average,
    paintSlider, signatureTable, recipeWithVariants, liveRecipes, fallbacks, toast } = UI;

  // ---------- Reference: recipes ----------

  const tetsuChoice = { p40: "sweet", p60: "heavy" };
  const familySelection = {}; // family -> id of the displayed variant

  /* THE GUIDE AS A LIBRARY (v8.52). Two new things on each recipe, both
     computed, nothing written by hand:

     - its coffee PROFILES, for the filters: washed or fermented, read from its
       "Who it's for" text, the first sentence first (« Les lavés propres… »,
       « Les fermentés, natural, honey… »), the whole text otherwise. A recipe
       that targets no profile (the Brikkas) applies to all and shows under both.
       Linked coffees were tried and dropped: the Balanced, washed, appears in
       almost every list and made everything "washed". Changing a recipe's
       text changes its filter;
     - "At home": the average of your rated cups on THIS recipe. */
  const WASHED = /lav|wash/i, FERMENTED = /natur|honey|ana[eé]ro|ferment/i;
  function recipeProfiles(r) {
    const text = String(r.bestFor || "");
    const readProfiles = t => [WASHED.test(t) ? "lave" : "", FERMENTED.test(t) ? "fermente" : ""].filter(Boolean);
    const firstSentence = readProfiles(text.split(/[.:]/)[0]);
    const p = firstSentence.length ? firstSentence : readProfiles(text);
    return p.length ? p : ["lave", "fermente"];
  }
  /* A6 (v8.85): RECIPES COLLAPSE. Sixteen phone screens to scroll down the
     Guide, every recipe expanded while you are looking for one. Collapsed, a
     recipe fits on one line: brewer, dose and water, temperature, your rating
     at home. The ones you open stay open from one visit to the next. */
  const OPEN_KEY = "guide-open-recipes";
  const openRecipes = new Set();
  try { JSON.parse(localStorage.getItem(OPEN_KEY) || "[]").forEach(id => openRecipes.add(id)); } catch (e) { /* without storage, everything collapsed */ }
  function toggleRecipe(id, expand) {
    if (expand) openRecipes.add(id); else openRecipes.delete(id);
    try { localStorage.setItem(OPEN_KEY, JSON.stringify([...openRecipes])); } catch (e) { /* same */ }
  }
  function homeRating(r) {
    const ratings = analyzableExts().filter(e => e.recipe === r.name && e.score_10 !== "").map(e => Number(e.score_10));
    return ratings.length ? fmtDecimal(average(ratings), 1) : "";
  }
  // O3 (v9.19): « Chez toi » grew the curve of your scores and your best setting (js/ui-tuning.js).
  function atHome(r) { return UI.recipeAtHome(r); }
  const filter = { value: "all" };
  try { filter.value = localStorage.getItem("guide-filter") || "all"; } catch (e) { /* without storage, all */ }
  function applyFilter() {
    $$("#grid-recipes .recipe-card").forEach(c => {
      const v = filter.value;
      c.hidden = !(v === "all" || c.classList.contains(v.toLowerCase()) || (c.dataset.profiles || "").split(" ").includes(v));
    });
    $$("#library-filters [data-filter]").forEach(b => setPressed(b, b.dataset.filter === filter.value));
    const empty = $("#library-empty");
    if (empty) empty.hidden = $$("#grid-recipes .recipe-card").some(c => !c.hidden);
  }

  /* THE GUIDE TABS (v8.52). The table of contents shows ONE panel at a time,
     the one holding the link target; anchors remain, and a target that is not
     at the top of its panel (What to buy, Buying rules) scrolls into view.
     Recipes first, and the chosen tab is remembered. */
  function showGuide(target) {
    const el = target ? document.getElementById(target) : null;
    const panel = el ? el.closest(".guide-panel") : $("#gp-" + (target || "recipes"));
    if (!panel) return;
    $$(".guide-panel").forEach(p => { p.hidden = p !== panel; });
    $$(".guide-tabs [data-guide]").forEach(a => {
      const active = a.dataset.guide === panel.dataset.panel;
      a.classList.toggle("current", active);
      if (active) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    try { localStorage.setItem("guide-tab", panel.dataset.panel); } catch (e) { /* never mind */ }
    if (el && el !== panel.querySelector("h2, .ref-title-row h2")) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Opens ONE recipe in the Guide (v8.53, the dashboard podium): its displayed
     variant if it belongs to a family, the filter reset to "All" so it is not
     hidden, then the card centred, briefly highlighted. */
  function showRecipe(id) {
    const r = DATA.state.recipes.find(x => x.id === id);
    if (!r) { showGuide("ref-recipes"); return; }
    if (r.family) familySelection[r.family] = r.id;
    toggleRecipe(id, true);
    filter.value = "all";
    renderRecipes();
    showGuide("ref-recipes");
    const card = $('#grid-recipes [data-recipe="' + id + '"]');
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("recipe-revealed");
    setTimeout(() => card.classList.remove("recipe-revealed"), 1800);
  }

  /* THE RECIPE VIDEO (v8.64). A YouTube link becomes "Watch the video": the
     player only loads on click, inside the card, from youtube-nocookie (no
     cookie until something is played, and no surprise sound when the Guide
     opens). Any other link stays a link. */
  const youtubeId = url => (String(url || "").match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/) || [])[1] || "";
  const attr = TOOLS.escapeHtml;
  function videoBlock(r) {
    if (!r.video) return "";
    const id = youtubeId(r.video);
    return '<div class="recipe-video">' +
      (id ? '<button type="button" class="btn btn-small" data-video="' + id + '">' + I18N.t("library_video") + "</button>" : "") +
      '<a class="recipe-video-link" href="' + attr(r.video) + '" target="_blank" rel="noopener">' +
      I18N.t(id ? "library_youtube" : "library_source") + "</a></div>";
  }
  function startVideo(button) {
    const frame = document.createElement("iframe");
    frame.className = "recipe-player";
    frame.src = "https://www.youtube-nocookie.com/embed/" + button.dataset.video + "?autoplay=1&rel=0";
    frame.title = I18N.t("library_video");
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    button.replaceWith(frame);
  }

  /* THE VIDEO IN THE ENTRY FORM (v8.69), under the recipe card of the right panel.
     Its own card, not inside the recipe card: that card redraws on every
     keystroke, and a playing video would have been cut off. It is only rebuilt
     when the recipe or its link changes. */
  function updateVideoAside(r) {
    const zone = $("#aside-video");
    if (!zone) return;
    const key = r ? r.id + "|" + (r.video || "") : "";
    if (zone.dataset.for === key) return;
    zone.dataset.for = key;
    const block = r ? videoBlock(r) : "";
    zone.hidden = !block;
    zone.innerHTML = block;
    const b = zone.querySelector("[data-video]");
    if (b) b.addEventListener("click", () => startVideo(b));
  }

  /* WHICH COFFEE, WHICH RECIPE (v8.74). The table from recipes.js, and in each
     cell what your cups say: your average with the recommended recipe on the
     coffees of that profile, and your best recipe here when another one does
     better over at least three cups. */
  function renderMatrix() {
    const table = $("#matrix-recipes");
    if (!table || typeof COFFEE_RECIPE_MATRIX === "undefined") return;
    const M = COFFEE_RECIPE_MATRIX;
    const recipe = id => DATA.state.recipes.find(r => r.id === id);
    const profiles = new Map(DATA.state.coffees.map(c => [c.id, coffeeProfile(c)]));
    const cups = analyzableExts().filter(e => e.score_10 !== "");
    const cellStats = (l, c) => {
      const byRecipe = {};
      cups.forEach(e => {
        const p = profiles.get(e.coffee_id);
        if (!p || p.row !== l || p.column !== c) return;
        (byRecipe[e.recipe] = byRecipe[e.recipe] || []).push(Number(e.score_10));
      });
      return byRecipe;
    };
    const recipeLink = r => '<button type="button" class="link-recipe" data-matrix="' + attr(r.id) + '">' + attr(I18N.tr(r.name)) + "</button>";
    const fmt1 = n => fmtDecimal(n, 1);
    let html = "<thead><tr><th></th>" + M.columns.map(c => "<th>" + attr(I18N.tr(c.name)) + "</th>").join("") + "</tr></thead><tbody>";
    M.rows.forEach(l => {
      html += '<tr><th scope="row">' + attr(I18N.tr(l.name)) + "</th>";
      M.columns.forEach(c => {
        const k = M.cells[l.id + "|" + c.id];
        const r = k && recipe(k.recipe);
        if (!r) { html += '<td class="m-empty"></td>'; return; }
        const stats = cellStats(l.id, c.id);
        const mine = stats[r.name] || [];
        const best = Object.entries(stats).filter(([name, n]) => name !== r.name && n.length >= 3)
          .map(([name, n]) => ({ name: name, mean: average(n), n: n.length })).sort((a, b) => b.mean - a.mean)[0];
        const alt = k.alternative && recipe(k.alternative);
        html += '<td data-col="' + attr(I18N.tr(c.name)) + '">' + recipeLink(r) +
          (k.temp ? '<span class="m-temp">' + attr(k.temp) + "</span>" : "") +
          (alt ? '<span class="m-other">' + I18N.t("matrix_or") + " " + recipeLink(alt) + "</span>" : "") +
          (mine.length ? '<span class="m-at-home">' + I18N.t("matrix_at_home", { m: fmt1(average(mine)), n: mine.length }) + "</span>" : "") +
          (best && (mine.length < 3 || best.mean > average(mine))
            ? '<span class="m-best">' + I18N.t("matrix_best", { r: attr(I18N.tr(best.name)), m: fmt1(best.mean) }) + "</span>" : "") +
          "</td>";
      });
      html += "</tr>";
    });
    table.innerHTML = html + "</tbody>";
    if (!table.dataset.wired) {
      table.dataset.wired = "1";
      table.addEventListener("click", ev => {
        const b = ev.target.closest("[data-matrix]");
        if (b) UI.showRecipe(b.dataset.matrix);
      });
    }
  }

  /* THE MAP OF THE RECIPES (v9.78, Chris: « en un coup d'oeil, quelle recette
     pour quoi »). Three bands by what a recipe aims at, clarity on top,
     sweetness and body at the bottom; in each row a bar over the roasts it
     brews (RECIPE_MAP, recipes.js), darker where it shines; before the name,
     its phases on the Switch in order, a light block for percolation and a
     full one for immersion; after the bar, the processes it was made for and
     your average with it. Your open coffees sit over their roast's column,
     and that column is tinted all the way down. A row opens its recipe. */
  const ROAST_KEY_INDEX = { light: 0, medium_light: 1, medium: 2, medium_dark: 3, dark: 4 };
  const MAP_AIMS = ["clarity", "balance", "sweet"];
  let mapHtml = "";
  function phasesHtml(phases) {
    if (!phases) return '<span class="rm-phases rm-moka" title="' + titleAttr(I18N.t("rm_mode_moka")) + '">' + attr(I18N.t("rm_mode_moka")) + "</span>";
    const title = phases.split("").map(p => I18N.t(p === "p" ? "rm_mode_perc" : "rm_mode_imm")).join(", ");
    return '<span class="rm-phases" role="img" aria-label="' + titleAttr(title) + '" title="' + titleAttr(title) + '">' +
      phases.split("").map(p => '<i class="rm-' + p + '"></i>').join("") + "</span>";
  }
  function renderRecipeMap() {
    const zone = $("#recipe-map-card");
    if (!zone || typeof RECIPE_MAP === "undefined") return;
    const live = liveRecipes();
    const rows = live.filter(r => RECIPE_MAP[r.id]);
    const cups = analyzableExts().filter(e => e.score_10 !== "" && Number.isFinite(Number(e.score_10)));
    // The classic Brikka speaks for its family (its preheated water too).
    const namesOf = r => (r.id === "brikka-classique" && UI.familyMembers(r).length ? UI.familyMembers(r) : [r]).map(x => x.name);
    // The open coffees, by roast column.
    const open = DATA.state.coffees.filter(c => c.active !== 0).map(c => {
      const s = DATA.bagStock(c.id, UI.fallbacks.dose);
      const i = ROAST_KEY_INDEX[TOOLS.coffeeTraits(c).roast];
      return s && s.remaining > 0 && i !== undefined ? { c, i } : null;
    }).filter(Boolean);
    const mine = new Set(open.map(o => o.i));
    const colClass = i => "rm-col" + (mine.has(i) ? " rm-mine" : "");
    const head = '<div class="rm-head rm-name-head"></div>' + ROAST_LEVELS.map((l, i) =>
      '<div class="rm-head ' + colClass(i) + '"><span class="rm-bean b' + i + '" aria-hidden="true"></span>' + attr(I18N.tr(l)) + "</div>").join("") +
      '<div class="rm-head rm-for-head">' + attr(I18N.t("rm_for")) + "</div>";
    const yours = open.length ? '<div class="rm-yours-label">' + attr(I18N.t("rm_yours")) + "</div>" + ROAST_LEVELS.map((l, i) =>
      '<div class="rm-yours ' + colClass(i) + '">' + open.filter(o => o.i === i).map(o =>
        '<button type="button" class="rm-coffee" data-sheet="' + titleAttr(o.c.id) + '">' + attr(I18N.tr(o.c.name)) + "</button>").join("") + "</div>").join("") +
      '<div class="rm-yours"></div>' : "";
    const body = MAP_AIMS.map(aim => {
      const list = rows.filter(r => RECIPE_MAP[r.id].aim === aim);
      if (!list.length) return "";
      return '<div class="rm-band rm-band-' + aim + '">' + attr(I18N.t("rm_aim_" + aim)) + "</div>" + list.map(r => {
        const m = RECIPE_MAP[r.id];
        const names = namesOf(r);
        const scores = cups.filter(e => names.includes(e.recipe)).map(e => Number(e.score_10));
        const label = r.id === "brikka-classique" ? UI.familyName(r) : UI.recipeChoiceText ? UI.recipeChoiceText(r) : r.name;
        const roasts = ROAST_LEVELS.slice(m.roast[0], m.roast[1] + 1).map(l => I18N.tr(l)).join(", ");
        const cells = ROAST_LEVELS.map((l, i) => {
          const inside = i >= m.roast[0] && i <= m.roast[1];
          const cls = [colClass(i), "rm-cell", inside ? "in" : "", inside && i >= m.core[0] && i <= m.core[1] ? "core" : "",
            i === m.roast[0] ? "start" : "", i === m.roast[1] ? "end" : ""].filter(Boolean).join(" ");
          return '<div class="' + cls + '" aria-hidden="true"></div>';
        }).join("");
        const procs = m.process.map(p => '<span class="rm-proc">' + attr(I18N.t("rm_proc_" + p)) + "</span>").join("");
        const avg = scores.length ? I18N.t("rm_avg", { m: fmtDecimal(average(scores), 1), n: scores.length, s: scores.length > 1 ? "s" : "" }) : I18N.t("rm_never");
        const tip = label + " · " + roasts + " · " + m.process.map(p => I18N.t("rm_proc_" + p)).join(", ") + " · " + avg;
        return '<button type="button" class="rm-name" data-map-recipe="' + attr(r.id) + '" title="' + titleAttr(tip) + '">' + phasesHtml(m.phases) +
          '<span class="rm-label">' + attr(label) + "</span></button>" + cells +
          '<div class="rm-for">' + procs + '<small class="rm-avg' + (scores.length ? "" : " none") + '">' + attr(avg) + "</small></div>";
      }).join("");
    }).join("");
    const legend = '<p class="rm-legend">' + phasesHtml("p") + attr(I18N.t("rm_legend_perc")) + phasesHtml("i") + attr(I18N.t("rm_legend_imm")) +
      '<span class="rm-key-bar"><i class="in"></i><i class="in core"></i></span>' + attr(I18N.t("rm_legend_bar")) + "</p>";
    const html = '<details class="card map-card" id="map-card" open><summary>' + attr(I18N.t("rm_title")) + "</summary>" +
      '<p class="card-note">' + attr(I18N.t("rm_note")) + "</p>" +
      '<div class="rm-scroll"><div class="rm-grid">' + head + yours + body + "</div></div>" + legend + "</details>";
    // Redrawn only when something changed, so that the open state of the card is kept.
    if (mapHtml === html) return;
    const wasOpen = zone.querySelector("details") ? zone.querySelector("details").open : true;
    zone.innerHTML = html;
    mapHtml = html;
    zone.querySelector("details").open = wasOpen;
    if (!zone.dataset.wired) {
      zone.dataset.wired = "1";
      zone.addEventListener("click", ev => {
        const b = ev.target.closest("[data-map-recipe]");
        // A coffee's name opens its sheet: the document's [data-sheet] delegate does it.
        if (b) UI.showRecipe(b.dataset.mapRecipe);
      });
    }
  }

  /* THE COFFEES TO BUY (v9.99, Chris: « que tous les cafés de nos
     recommandations d'achat apparaissent dans chaque recette »). The list is
     js/buy-list.js, the purchase research as data. On each recipe card, a
     block that opens: the coffees advised for it (by the research, or by the
     coffee and recipe table for their profile), then, folded, the ones that
     suit it by roast and process. Each name leads to its entry in the buying
     guide (Boutiques et achats), where the whole list sits by type and each
     coffee leads back to its recipes. */
  const BUY_STATE_KEY = "guide-open-buy";
  const BUY_FIRST = 8; // the best ones, the other advised coffees fold
  const openBuy = new Set();
  try { JSON.parse(localStorage.getItem(BUY_STATE_KEY) || "[]").forEach(id => openBuy.add(id)); } catch (e) { /* folded */ }
  const hasBuyList = () => typeof BUY_LIST !== "undefined";
  // The coffee of the logbook this entry already is, if any.
  function buyLogbookCoffee(c) {
    if (!c.logbook) return null;
    const key = stripAccents(c.logbook);
    return DATA.state.coffees.find(x => stripAccents(x.name).includes(key)) || null;
  }
  function buyBadgesHtml(c) {
    const out = [];
    if (c.state === "ordered") out.push('<span class="buy-badge own">' + attr(I18N.t("buy_ordered")) + "</span>");
    const own = buyLogbookCoffee(c);
    if (own) {
      const s = own.active !== 0 ? DATA.bagStock(own.id, fallbacks.dose) : null;
      out.push('<span class="buy-badge own">' + attr(s && s.remaining > 0
        ? I18N.t("buy_left", { g: fmtDecimal(s.remaining, s.remaining < 10 ? 1 : 0) }) : I18N.t("buy_in_logbook")) + "</span>");
    } else if (c.state === "tried") out.push('<span class="buy-badge">' + attr(I18N.t("buy_tried")) + "</span>");
    if (c.top) out.push('<span class="buy-badge top">' + attr(I18N.t("buy_top", { n: c.top })) + "</span>");
    if (c.verdict === "pick") out.push('<span class="buy-badge pick">' + attr(I18N.t("buy_pick")) + "</span>");
    if (c.verdict === "risky") out.push('<span class="buy-badge risky">' + attr(I18N.t("buy_risky")) + "</span>");
    if (c.out) out.push('<span class="buy-badge out">' + attr(I18N.t("buy_out")) + "</span>");
    if (c.verdict === "avoid") out.push('<span class="buy-badge avoid">' + attr(I18N.t("buy_avoid")) + "</span>");
    return out.join("");
  }
  function buyFactsHtml(c) {
    const roast = c.roast === null ? I18N.t("buy_roast_unknown") : I18N.tr(ROAST_LEVELS[c.roast]);
    return '<p class="buy-facts">' + attr(c.process) + " · " + attr(roast) + '<span class="buy-notes"> · ' + attr(c.notes) + "</span></p>" +
      '<p class="buy-where"><b class="buy-price">' + attr(c.price) + "</b>" +
      c.links.map(([label, url]) => '<a href="' + attr(url) + '" target="_blank" rel="noopener">' + attr(label) + " ↗</a>").join("") +
      '<span class="buy-beans beans-' + c.beans + '">' + attr(I18N.t("buy_beans_" + c.beans)) + "</span></p>";
  }
  // One coffee in a recipe's block: its name opens its entry in the buying guide.
  function buyRowHtml(c) {
    return '<li class="buy-row v-' + c.verdict + '"><p class="buy-head"><button type="button" class="buy-name" data-buy="' + attr(c.id) + '" title="' +
      titleAttr(I18N.t("buy_open_in_guide")) + '">' + attr(c.name) + '</button><span class="buy-roaster">' + attr(c.roaster) + "</span>" + buyBadgesHtml(c) + "</p>" +
      buyFactsHtml(c) + '<p class="buy-why">' + attr(c.why) + "</p></li>";
  }
  function recipeBuyBlock(r, group) {
    if (!hasBuyList()) return "";
    const members = group && group.length > 1 ? group : [r];
    const ids = members.map(x => x.id);
    if (r.method === "Brikka" && !ids.includes("brikka-classique")) ids.push("brikka-classique");
    const mapId = RECIPE_MAP[r.id] ? r.id : r.family && RECIPE_MAP[r.family] ? r.family
      : r.method === "Brikka" ? "brikka-classique" : members.map(x => x.id).find(id => RECIPE_MAP[id]) || r.id;
    const { advised, suits } = buyForRecipe(ids, mapId);
    if (!advised.length && !suits.length) return "";
    const key = r.family || r.id;
    return '<details class="recipe-buy" data-buy-block="' + attr(key) + '"' + (openBuy.has(key) ? " open" : "") + ">" +
      '<summary><span class="rbuy-title">' + attr(I18N.t("buy_recipe_title")) + '</span><span class="rbuy-count">' +
      attr([advised.length ? I18N.t("buy_recipe_advised", { a: advised.length, s: advised.length > 1 ? "s" : "" }) : "",
        suits.length ? I18N.t("buy_recipe_more", { b: suits.length }) : ""].filter(Boolean).join(" · ")) + "</span></summary>" +
      (advised.length ? '<ul class="buy-rows">' + advised.slice(0, BUY_FIRST).map(buyRowHtml).join("") + "</ul>" +
        (advised.length > BUY_FIRST ? '<details class="buy-more"><summary>' + attr(I18N.t("buy_advised_rest", { n: advised.length - BUY_FIRST })) + '</summary><ul class="buy-rows">' +
          advised.slice(BUY_FIRST).map(buyRowHtml).join("") + "</ul></details>" : "") : '<p class="buy-none">' + attr(I18N.t("buy_advised_none")) + "</p>") +
      (suits.length ? '<details class="buy-more"><summary>' + attr(I18N.t("buy_suits", { n: suits.length })) + '</summary><ul class="buy-rows">' +
        suits.map(buyRowHtml).join("") + "</ul></details>" : "") +
      '<button type="button" class="btn btn-small btn-subtle buy-all" data-buy="">' + attr(I18N.t("buy_see_guide")) + "</button></details>";
  }
  // The recipes a coffee goes with, as links back to their cards.
  function buyRecipeLinks(c) {
    const recipes = liveRecipes();
    const seen = new Set();
    const list = c.recipes.map(id => recipes.find(x => x.id === id)).filter(Boolean).filter(x => {
      const k = x.family || x.id;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (!list.length) return "";
    return '<p class="buy-recipes"><b>' + attr(I18N.t("buy_recipes")) + "</b> " + list.map(x =>
      '<button type="button" class="link-recipe" data-buy-recipe="' + attr(x.id) + '">' +
      attr(x.family && UI.familyMembers(x).length > 1 ? UI.familyName(x) : I18N.tr(x.name)) + "</button>").join("") + "</p>";
  }
  /* THE BUYING GUIDE: the top 10 of 6 December, then every type, folded, one
     entry per coffee with its anchor « buy-<id> ». Drawn again with the
     recipes, so that the grams left of a coffee in the logbook stay true. */
  let buyListHtml = "";
  let buyQuery = "", buyKindsBefore = null;
  // The search box: every word typed must be somewhere in the entry.
  function filterBuyList() {
    const zone = $("#buy-list");
    const words = stripAccents(buyQuery).toLowerCase().split(/\s+/).filter(Boolean);
    const kinds = $$("#buy-list details.buy-kind");
    if (words.length && !buyKindsBefore) buyKindsBefore = new Set(kinds.filter(d => d.open).map(d => d.dataset.kind));
    let n = 0;
    kinds.forEach(d => {
      let here = 0;
      const kind = d.querySelector("summary b").textContent;
      d.querySelectorAll(".buy-item").forEach(li => {
        const text = stripAccents(kind + " " + li.textContent).toLowerCase();
        const ok = words.every(w => text.includes(w));
        li.hidden = !ok;
        if (ok) here++;
      });
      d.hidden = here === 0;
      if (words.length) d.open = here > 0;
      else if (buyKindsBefore) d.open = buyKindsBefore.has(d.dataset.kind);
      n += here;
    });
    if (!words.length) buyKindsBefore = null;
    zone.querySelector(".buy-top").hidden = words.length > 0;
    zone.querySelector(".buy-found").textContent = words.length ? I18N.t("buy_found", { n, s: n > 1 ? "s" : "" }) : "";
  }
  function renderBuyList() {
    const zone = $("#buy-list");
    if (!zone || !hasBuyList()) return;
    const openKinds = new Set($$("#buy-list details.buy-kind[open]").map(d => d.dataset.kind));
    if (!buyListHtml) openKinds.add("ordered");
    const top = BUY_LIST.filter(c => c.top).sort((a, b) => a.top - b.top);
    const html = '<p class="ref-intro">' + attr(I18N.t("buy_list_intro", { n: BUY_LIST.length })) + "</p>" +
      '<p class="buy-search"><input type="search" id="buy-search" autocomplete="off" aria-label="' + titleAttr(I18N.t("buy_search")) + '" placeholder="' +
      titleAttr(I18N.t("buy_search")) + '"><span class="buy-found" role="status"></span></p>' +
      '<div class="card buy-top"><h3>' + attr(I18N.t("buy_top_title")) + '</h3><ol class="buy-top-list">' + top.map(c =>
        '<li><button type="button" class="buy-name" data-buy="' + attr(c.id) + '">' + attr(c.name) + '</button><span class="buy-roaster">' + attr(c.roaster) +
        "</span><small>" + attr(c.process + " · " + c.price) + "</small></li>").join("") + "</ol></div>" +
      BUY_KINDS.map(k => {
        const list = BUY_LIST.filter(c => c.kind === k.id);
        if (!list.length) return "";
        return '<details class="card buy-kind" data-kind="' + attr(k.id) + '"' + (openKinds.has(k.id) ? " open" : "") + ">" +
          "<summary><b>" + attr(k.name) + "</b>" + (k.note ? '<span class="buy-kind-note">' + attr(k.note) + "</span>" : "") +
          '<span class="rbuy-count">' + attr(I18N.t("buy_count", { n: list.length, s: list.length > 1 ? "s" : "" })) + "</span></summary>" +
          '<ul class="buy-rows">' + list.map(c =>
            '<li class="buy-row buy-item v-' + c.verdict + '" id="buy-' + attr(c.id) + '"><h4 class="buy-head"><span class="buy-title">' + attr(c.name) + "</span>" +
            '<span class="buy-roaster">' + attr(c.roaster) + "</span>" + buyBadgesHtml(c) + "</h4>" +
            buyFactsHtml(c) + '<p class="buy-why">' + attr(c.why) + "</p>" + buyRecipeLinks(c) + "</li>").join("") + "</ul></details>";
      }).join("");
    if (html === buyListHtml) return;
    zone.innerHTML = html;
    buyListHtml = html;
    if (buyQuery) { $("#buy-search").value = buyQuery; filterBuyList(); }
    if (!zone.dataset.wired) {
      zone.dataset.wired = "1";
      zone.addEventListener("input", ev => {
        if (ev.target.id !== "buy-search") return;
        buyQuery = ev.target.value;
        filterBuyList();
      });
      zone.addEventListener("click", ev => {
        const r = ev.target.closest("[data-buy-recipe]");
        if (r) { showRecipe(r.dataset.buyRecipe); return; }
        const b = ev.target.closest("[data-buy]");
        if (b) showBuy(b.dataset.buy);
      });
    }
  }
  // Opens one coffee of the buying guide (its type unfolded), or its top.
  function showBuy(id) {
    const el = id ? document.getElementById("buy-" + id) : null;
    if (!el) { showGuide("gd-buy"); return; }
    // Asked for by name: a search that hides it gives way.
    if (el.hidden) { buyQuery = ""; $("#buy-search").value = ""; filterBuyList(); }
    const kind = el.closest("details");
    if (kind) kind.open = true;
    showGuide("buy-" + id);
    el.classList.add("recipe-revealed");
    setTimeout(() => el.classList.remove("recipe-revealed"), 1800);
  }

  function recipeCard(r, group) {
    const badges = (r.isDefault ? '<span class="badge-default">' + I18N.t("badge_default") + "</span>" : "") +
      (r.advanced ? '<span class="badge-advanced">' + I18N.t("badge_advanced") + "</span>" : "");
    const params =
      '<span class="param-chip">' + r.dose + " g / " + r.water + " g</span>" +
      '<span class="param-chip">' + attr(I18N.tr(r.ratioText)) + "</span>" +
      '<span class="param-chip">' + attr(I18N.tr(r.tempText)) + "</span>" +
      '<span class="param-chip">' + I18N.t("dial") + " " + r.dial + "</span>" +
      '<span class="param-chip">' + attr(I18N.tr(r.totalText)) + "</span>";
    let steps = "";
    if (r.steps.length) {
      steps = '<ol class="recipe-steps">' + r.steps.map(e =>
        "<li><span class=\"step-time\">" + (e.t === null ? "·" : fmtDuration(e.t)) + "</span><span>" + attr(I18N.tr(e.text)) + "</span></li>"
      ).join("") + "</ol>";
    }
    const tetsuBlock = r.has_variants ? '<div class="tetsu-variants" id="tetsu-block"></div>' : "";
    // Variant toggle when the recipe belongs to a family.
    let pills = "";
    if (group && group.length > 1) {
      pills = '<div class="variants-recipe">' + group.map(x =>
        '<button type="button" class="pill' + (x.id === r.id ? " on" : "") +
        '" data-var-fam="' + r.family + '" data-var-id="' + x.id + '">' +
        I18N.tr(x.variant || x.name) + "</button>").join("") + "</div>";
    }
    const isOpen = openRecipes.has(r.id);
    const rating = homeRating(r);
    const summary = [r.method, r.dose + " g / " + r.water + " g", r.temp ? r.temp + " °C" : ""].filter(Boolean).join(" · ");
    return '<article class="card recipe-card ' + r.method.toLowerCase() + (r.has_variants ? " has-options" : "") + (isOpen ? "" : " collapsed") + '" data-recipe="' + r.id + '" data-profiles="' +
      recipeProfiles(r).join(" ") + '">' +
      '<div class="recipe-header">' +
      (r.number ? '<span class="recipe-num">' + r.number + "</span>" : '<span class="recipe-num">' + r.method + "</span>") +
      badges + "</div>" +
      '<h3><button type="button" class="recipe-toggle" data-toggle="' + r.id + '" aria-expanded="' + isOpen + '" aria-controls="body-' + r.id + '">' +
        // v9.76: a family is one recipe, its name without the option's; the pills say which.
        '<span class="rb-name">' + (group && group.length > 1 ? attr(UI.familyName(r)) : r.name) + "</span>" +
        '<span class="rb-summary">' + attr(summary) + "</span>" +
        '<span class="rb-rating">' + (rating ? rating : I18N.t("recipe_never_made")) + "</span>" +
      "</button></h3>" +
      '<div class="recipe-body" id="body-' + r.id + '">' +
      pills +
      '<p class="recipe-sub">' + attr(I18N.tr(r.subtitle)) + "</p>" +
      '<div class="recipe-params">' + params + "</div>" +
      // v9.29: what its author recommends, a gap from these figures tinted.
      UI.sourceLineHtml(r, null) +
      videoBlock(r) +
      atHome(r) +
      steps + tetsuBlock +
      (r.bestFor ? '<p class="recipe-forwho"><b>' + I18N.t("recipe_for_which") + "</b> " + attr(I18N.tr(r.bestFor)) + "</p>" : "") +
      (r.pairedCoffees.length ? '<p class="recipe-coffees"><b>' + I18N.t("recipe_coffees") + "</b> " + r.pairedCoffees.join(", ") + "</p>" : "") +
      recipeBuyBlock(r, group) +
      (r.note ? '<p class="recipe-note">' + attr(I18N.tr(r.note)) + "</p>" : "") +
      '<div class="recipe-actions">' +
      '<button class="btn btn-primary btn-small" data-brew="' + r.id + '">' + I18N.t("guide_brew") + "</button>" +
      '<button class="btn btn-small" data-walkthrough="' + r.id + '">' + I18N.t("aside_step_by_step") + "</button>" +
      '<button class="btn btn-small" data-recipe-edit="' + r.id + '">' + I18N.t("btn_edit") + "</button>" +
      '<button type="button" class="btn btn-small btn-subtle" data-share-recipe="' + r.id + '">' + UI.shareIcon() + I18N.t("share_action") + "</button>" +
      "</div></div></article>";
  }

  /* L5 (v8.94): BREW A RECIPE from the Guide. The entry form opens with the
     chosen brewer and recipe, and its values already filled in. */
  /* R15 (v9.26): from a recipe CARD (the Guide's, the side panel's), the
     brew mode opens straight away, over the page: the card grows into it
     (js/ui-morph.js) and folds back into it on « Fermer ». The entry is
     filled the same way behind it; « Compléter la saisie » goes there. */
  function brewRecipe(id, card) {
    const r = DATA.state.recipes.find(x => x.id === id);
    if (!r) return;
    // The options picked on the card are the ones to brew (v9.53).
    const picked = r.has_variants ? variantCode() : "";
    UI.resetEntry(true);
    UI.chooseMethod(r.method);
    const sel = $("#f-recipe");
    sel.value = r.name;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    if (picked) { setVariant(picked); UI.entry.variantTouched = true; }
    if (!card || !UI.openBrew) { UI.activateScreen("entry"); return; }
    const find = () => $(".screen.on .recipe-card[data-recipe=\"" + id + "\"], #side-panel:not([hidden]) .recipe-card[data-recipe=\"" + id + "\"]");
    if (UI.morphOpen) UI.morphOpen(card, UI.openBrew, "#modal-brew", { id, find });
    else UI.openBrew();
  }

  /* THE GUIDE HOME (L5). The doors: one per section of the table of contents,
     with what you find there. "For your coffee": the coffee of your last cup,
     its cell in the coffee and recipe table, and your rating on the two
     recipes it suggests. */
  const DOORS = { recipes: "guide_door_recipes", grinder: "guide_door_grinder", diagnostic: "guide_door_diagnosis", rules: "guide_door_rules",
    vocabulary: "guide_door_vocabulary", shops: "guide_door_shops", gear: "guide_door_gear", messages: "guide_door_messages" };
  function renderGuideHome() {
    const doors = $("#guide-doors");
    if (!doors) return;
    const counts = { recipes: liveRecipes().length, vocabulary: $$("#sheets-vocabulary .sheet").length };
    doors.innerHTML = $$(".guide-tabs [data-guide]").filter(a => a.dataset.guide !== "home").map(a =>
      '<button type="button" class="ga-door" data-door="' + attr(a.getAttribute("href").slice(1)) + '"><b>' + attr(a.textContent.trim()) + "</b><span>" +
      attr(I18N.t(DOORS[a.dataset.guide] || "guide_door_other", { n: counts[a.dataset.guide] || 0 })) + "</span></button>").join("");
    const zone = $("#guide-for-you");
    const lastCup = DATA.state.extractions.slice().sort((a, b) => String(b.date_time).localeCompare(String(a.date_time)))[0];
    const coffee = lastCup ? DATA.coffeeOf(lastCup) : null;
    const p = coffee && typeof coffeeProfile === "function" ? coffeeProfile(coffee) : null;
    const k = p && p.row && p.column ? COFFEE_RECIPE_MATRIX.cells[p.row + "|" + p.column] : null;
    const suggested = k ? [k.recipe, k.alternative].filter(Boolean).map(id => DATA.state.recipes.find(r => r.id === id)).filter(Boolean) : [];
    zone.hidden = !suggested.length;
    if (!suggested.length) { zone.innerHTML = ""; return; }
    zone.innerHTML = '<h3 id="guide-for-you-title" class="ga-h">' + attr(I18N.t("guide_for_you", { c: I18N.tr(coffee.name) })) + "</h3>" +
      '<div class="ga-cards">' + suggested.map((r, i) => {
        const rating = homeRating(r);
        return '<button type="button" class="ga-card' + (i === 0 ? " first" : "") + '" data-for-you="' + r.id + '">' +
          '<span class="ga-label">' + attr(I18N.t(i === 0 ? "guide_starting" : "guide_to_try")) + "</span>" +
          "<b>" + attr(I18N.tr(r.name)) + "</b>" +
          '<span class="ga-params">' + attr([r.method, i === 0 && k.temp ? k.temp : r.temp ? r.temp + " °C" : ""].filter(Boolean).join(" · ")) + "</span>" +
          '<span class="ga-rating">' + (rating ? I18N.t("guide_at_home", { m: rating }) : I18N.t("recipe_never_made")) + "</span></button>";
      }).join("") + "</div>";
  }

  /* THE GUIDE SEARCH (L5). An index built once, on the first character: the
     recipes, the vocabulary cards and the headings of each section. Accents
     do not count: "cafe" finds "café". */
  let guideIndex = null;
  const stripAccents = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d");
  function buildIndex() {
    const idx = [];
    liveRecipes().forEach(r => idx.push({ type: "guide_type_recipe", title: I18N.tr(r.name), detail: [r.method, I18N.tr(r.subtitle || "")].filter(Boolean).join(" · "), recipe: r.id }));
    $$("#sheets-vocabulary .sheet").forEach(f => {
      const s = f.querySelector("summary");
      if (s) idx.push({ type: "guide_type_word", title: s.textContent.trim(), detail: (f.querySelector(".sheet-body") || f).textContent.trim().replace(/\s+/g, " ").slice(0, 90), el: f });
    });
    $$(".guide-panel").forEach(p => {
      if (p.id === "gp-home" || p.id === "gp-recipes" || p.id === "gp-vocabulary") return;
      p.querySelectorAll("h2, h3, h4").forEach(h => {
        const nextEl = h.nextElementSibling;
        idx.push({ type: "guide_type_tip", title: h.textContent.trim(), detail: nextEl ? nextEl.textContent.trim().replace(/\s+/g, " ").slice(0, 90) : "", el: h });
      });
    });
    return idx.map(x => ({ ...x, key: stripAccents(x.title + " " + x.detail) }));
  }
  // Built on demand, also searched by the palette (js/ui-palette.js, v9.13).
  function guideSearchIndex() {
    if (!guideIndex) guideIndex = buildIndex();
    return guideIndex;
  }
  let matches = [];
  function searchGuide() {
    const q = stripAccents($("#guide-search").value.trim());
    const zone = $("#guide-results");
    if (!q) { zone.innerHTML = ""; return; }
    guideSearchIndex();
    // Title first: a word found in the title ranks above a word found in the text.
    matches = guideIndex.filter(x => x.key.includes(q))
      .sort((a, b) => Number(!stripAccents(a.title).includes(q)) - Number(!stripAccents(b.title).includes(q))).slice(0, 8);
    zone.innerHTML = matches.length
      ? matches.map((x, i) => '<button type="button" class="ga-result" data-result="' + i + '"><span class="ga-type">' + attr(I18N.t(x.type)) + "</span><b>" +
          attr(x.title) + "</b><span>" + attr(x.detail) + "</span></button>").join("")
      : '<p class="ga-nothing">' + attr(I18N.t("guide_no_result", { q: $("#guide-search").value.trim() })) + "</p>";
  }
  function goToResult(i) {
    goToGuideEntry(matches[i]);
  }
  // One entry of the index: the recipe, or the panel holding the card or the heading.
  function goToGuideEntry(x) {
    if (!x) return;
    if (x.recipe) { showRecipe(x.recipe); return; }
    const panel = x.el.closest(".guide-panel");
    if (!panel) return;
    const heading = panel.querySelector("h2");
    showGuide(heading && heading.id ? heading.id : null);
    if (x.el.tagName === "DETAILS") x.el.open = true;
    // A coffee of the buying guide sits in a folded type (v9.99).
    const folded = x.el.parentElement && x.el.parentElement.closest("details");
    if (folded) folded.open = true;
    x.el.scrollIntoView({ behavior: "smooth", block: "start" });
    x.el.classList.add("recipe-revealed");
    setTimeout(() => x.el.classList.remove("recipe-revealed"), 1800);
  }

  function renderRecipes() {
    if (UI.renderRecipeCompare) UI.renderRecipeCompare();
    renderRecipeMap();
    renderMatrix();
    renderGuideHome();
    renderBuyList();
    guideIndex = null;
    const list = liveRecipes();
    const rendered = new Set();
    const cards = [];
    list.forEach(r => {
      if (rendered.has(r.id)) return;
      if (r.family) {
        const group = list.filter(x => x.family === r.family);
        if (group.length > 1) {
          group.forEach(x => rendered.add(x.id));
          const memo = familySelection[r.family];
          const sel = group.find(x => x.id === memo) || group[0];
          cards.push(recipeCard(sel, group));
          return;
        }
      }
      rendered.add(r.id);
      cards.push(recipeCard(r, null));
    });
    $("#grid-recipes").innerHTML = cards.join("");
    applyFilter();

    renderTetsu();

    $$("[data-var-fam]").forEach(b => b.addEventListener("click", () => {
      familySelection[b.dataset.varFam] = b.dataset.varId;
      // The card stays open on its other version.
      if (!b.closest(".recipe-card").classList.contains("collapsed")) toggleRecipe(b.dataset.varId, true);
      renderRecipes();
    }));
    $$("[data-toggle]").forEach(b => b.addEventListener("click", () => {
      const card = b.closest(".recipe-card");
      const expand = card.classList.contains("collapsed");
      card.classList.toggle("collapsed", !expand);
      b.setAttribute("aria-expanded", String(expand));
      toggleRecipe(b.dataset.toggle, expand);
    }));
    $$("[data-brew]").forEach(b => b.addEventListener("click", () => brewRecipe(b.dataset.brew, b.closest(".recipe-card"))));
    $$("[data-walkthrough]").forEach(b => b.addEventListener("click", () => openWalkthrough(b.dataset.walkthrough)));
    $$("#grid-recipes [data-video]").forEach(b => b.addEventListener("click", () => startVideo(b)));
    $$("#grid-recipes [data-buy]").forEach(b => b.addEventListener("click", () => showBuy(b.dataset.buy)));
    $$("#grid-recipes [data-buy-block]").forEach(d => d.addEventListener("toggle", () => {
      if (d.open) openBuy.add(d.dataset.buyBlock); else openBuy.delete(d.dataset.buyBlock);
      try { localStorage.setItem(BUY_STATE_KEY, JSON.stringify([...openBuy])); } catch (e) { /* never mind */ }
    }));
    $$("[data-recipe-edit]").forEach(b => b.addEventListener("click", () => {
      UI.openRecipesModal();
      UI.openRecipeForm(b.dataset.recipeEdit);
    }));
  }

  /* THE 4:6 OPTIONS (v9.53). ONE choice for the whole page, tetsuChoice: the
     Guide's card, the entry's field, the steps, the Brew mode and the saved
     cup (hidden field #f-variant, column recipe_variant) all read it. The
     figures follow the water: the recipe's in the Guide, the cup's in the
     entry. */
  const variantCode = () => tetsuChoice.p40 + "-" + tetsuChoice.p60;
  function tetsuPours(water) {
    const { v40, v60 } = TETSU.parse(variantCode());
    const r = recipeWithVariants();
    const w = Number(water) > 0 ? Number(water) : r ? r.water : 300;
    return { pours: TETSU.pours(w, v40, v60), v40, v60, water: w };
  }
  // "sucré · corps plein": the options in two words, for a line of text.
  function variantLabel(code) {
    const { v40, v60 } = TETSU.parse(code);
    return I18N.tr(v40.short) + " · " + I18N.tr(v60.short);
  }
  /* THE CHIP: the options at a glance wherever a recipe or a cup is named.
     Its small bars ARE the pours, to scale, the two of the first 40 percent
     apart from the others; the title gives the grams. Empty for a cup
     without options. `mini` (v9.54): the bars alone, for a one-line row where
     the words would push the measures out; the words go to the title. */
  function variantChipHtml(code, water, mini) {
    const clean = TETSU.clean(code);
    if (!clean) return "";
    const { v40, v60 } = TETSU.parse(clean);
    const w = Number(water) > 0 ? Number(water) : (recipeWithVariants() || {}).water || 225;
    const bars = TETSU.pours(w, v40, v60).map((p, i) =>
      '<i class="' + (i < 2 ? "a" : "b") + '" style="flex:' + p + ' 1 0"></i>').join("");
    if (mini) {
      return '<span class="vchip vchip-mini" role="img" title="' + titleAttr(variantLabel(clean) + " (" + TETSU.signature(w, clean) + " g)") +
        '" aria-label="' + titleAttr(variantLabel(clean)) + '"><span class="vchip-bars" aria-hidden="true">' + bars + "</span></span>";
    }
    return '<span class="vchip" title="' + titleAttr(TETSU.signature(w, clean) + " g") + '">' +
      '<span class="vchip-bars" aria-hidden="true">' + bars + "</span>" + titleAttr(variantLabel(clean)) + "</span>";
  }
  // What Chris usually brews on this coffee: its last 4:6 cup's options, else the default.
  function usualVariant(coffeeId) {
    const r = recipeWithVariants();
    const last = r ? DATA.state.extractions.filter(e => e.recipe === r.name && e.coffee_id === coffeeId && TETSU.clean(e.recipe_variant))
      .sort((a, b) => String(b.date_time).localeCompare(String(a.date_time)))[0] : null;
    return last ? TETSU.clean(last.recipe_variant) : TETSU.DEFAULT;
  }
  // The chip of a saved cup, "" when it has no options.
  const cupVariantChip = (e, mini) => (e && e.recipe_variant ? variantChipHtml(e.recipe_variant, e.water_g, mini) : "");
  /* THE STRIP: the whole water as one bar, a segment per pour, to scale. In
     each segment the grams to pour; under its end, what the scale shows. */
  function pourStripHtml(pours) {
    let total = 0;
    const targets = [];
    const segments = pours.map((p, i) => {
      total += p;
      targets.push(total);
      return '<span class="vp-seg ' + (i < 2 ? "a" : "b") + '" style="flex:' + p + ' 1 0"><b>' + p + "</b><small>" + total + "</small></span>";
    }).join("");
    return '<div class="vp-strip" role="img" aria-label="' + titleAttr(I18N.t("tetsu_strip_label", { v: targets.join(", ") })) + '">' + segments + "</div>" +
      '<p class="vp-legend">' + I18N.t("tetsu_strip_legend") + "</p>";
  }
  /* THE PICKER. full (the Guide): each option carries its comment, which
     coffee or which last cup calls for it. Compact (the entry): only the
     chosen option's comment, under its row. */
  function variantPickerHtml(water, full) {
    const { pours, v40, v60, water: w } = tetsuPours(water);
    const grams40 = v => TETSU.pours(w, v, v60).slice(0, 2).join(" · ") + " g";
    const grams60 = v => {
      const p = TETSU.pours(w, v40, v).slice(2);
      return (p.length > 1 && p.every(x => x === p[0]) ? p.length + " × " + p[0] : p.join(" · ")) + " g";
    };
    const option = (v, key, on, grams) =>
      '<button type="button" class="vp-opt' + (on ? " on" : "") + '" role="radio" aria-checked="' + on + '" data-' + key + '="' + v.id + '">' +
      "<b>" + I18N.tr(v.name) + '</b><span class="vp-g">' + grams + "</span>" +
      (full ? '<span class="vp-when">' + I18N.tr(v.when) + "</span>" : "") + "</button>";
    const group = (label, list, key, chosen, grams) =>
      '<div class="vp-group"><span class="label">' + I18N.t(label) + "</span>" +
      '<div class="vp-options" role="radiogroup" aria-label="' + titleAttr(I18N.t(label)) + '">' +
      list.map(v => option(v, key, v.id === chosen.id, grams(v))).join("") + "</div>" +
      (full ? "" : '<p class="vp-when">' + I18N.tr(chosen.when) + "</p>") + "</div>";
    return group("tetsu_40", TETSU.first40, "t40", v40, grams40) + group("tetsu_60", TETSU.last60, "t60", v60, grams60) + pourStripHtml(pours);
  }
  /* WHICH OPTIONS FOR THIS COFFEE (TETSU.suggest, recipes.js): its 4:6 cups,
     the one being edited left out. */
  function variantAdvice(coffeeId, exceptId) {
    const r = recipeWithVariants();
    const cups = r && coffeeId ? DATA.state.extractions.filter(e => e.recipe === r.name && e.coffee_id === coffeeId && e.id !== exceptId) : [];
    return TETSU.suggest(cups);
  }
  // The advice as one line: the chip, a button that takes it, and why.
  function variantAdviceHtml(advice, coffeeName) {
    const taken = advice.code === variantCode();
    return '<p class="vp-advice"><span class="vp-advice-h">' +
      (coffeeName ? titleAttr(I18N.t("tetsu_advice_for", { c: coffeeName })) : I18N.t("tetsu_advice")) + "</span>" +
      '<button type="button" class="vp-take' + (taken ? " on" : "") + '" data-variant="' + advice.code + '" aria-pressed="' + taken + '">' +
      variantChipHtml(advice.code, parseFloat($("#f-water").value)) + "</button>" +
      '<span class="vp-why">' + I18N.t("tetsu_why_" + advice.why, { m: advice.mean !== undefined ? fmtDecimal(advice.mean, 1) : "", n: advice.n || "" }) + "</span></p>";
  }

  // The Guide's card: the full picker, at the recipe's water.
  function renderTetsu() {
    const block = $("#tetsu-block");
    if (!block) return;
    const r = recipeWithVariants();
    // The coffee of the entry: the one about to be brewed.
    const coffee = DATA.state.coffees.find(c => c.id === ($("#f-coffee") || {}).value);
    block.innerHTML = '<p class="vp-intro">' + I18N.t("tetsu_intro") + "</p>" +
      (coffee ? variantAdviceHtml(variantAdvice(coffee.id, UI.entry.editId), I18N.tr(coffee.name)) : "") +
      variantPickerHtml(r ? r.water : 0, true) +
      '<p class="tetsu-detail">' + I18N.t("tetsu_end") + "</p>";
    /* On a wide card the block sits beside the rest of the recipe (screens.css):
       it spans the rows of everything else in the body. */
    if (block.parentElement) block.style.setProperty("--vp-rows", String(Math.max(1, block.parentElement.children.length - 1)));
  }
  /* The choice changes: the hidden field of the entry follows (the draft
     saves it like any field), then everything that shows the pours. */
  function setVariant(code, quiet) {
    const { v40, v60 } = TETSU.parse(code);
    const changed = tetsuChoice.p40 !== v40.id || tetsuChoice.p60 !== v60.id;
    tetsuChoice.p40 = v40.id;
    tetsuChoice.p60 = v60.id;
    const field = $("#f-variant");
    if (field && field.value !== variantCode()) field.value = variantCode();
    renderTetsu();
    if (quiet || !changed) return;
    if (field) field.dispatchEvent(new Event("input", { bubbles: true }));
    if (UI.updateWarnings) UI.updateWarnings();
    if (UI.updateStopwatchSteps) UI.updateStopwatchSteps(false);
    if (UI.repaintBrew) UI.repaintBrew();
  }
  // One listener for every picker and every « take this one » chip of the page.
  function wireVariants() {
    document.addEventListener("click", ev => {
      const b = ev.target.closest && ev.target.closest("[data-t40], [data-t60], [data-variant]");
      if (!b) return;
      if (b.dataset.variant) setVariant(b.dataset.variant);
      else setVariant((b.dataset.t40 || tetsuChoice.p40) + "-" + (b.dataset.t60 || tetsuChoice.p60));
      UI.entry.variantTouched = true;
    });
  }

  // ---------- Step-by-step mode ----------

  const walkthrough = { recipe: null, steps: [], index: -1, startedAt: null, interval: null };

  /* The computation lives in recipes.js, without DOM, so it is testable
     without a browser. Here we only read the field. 1 means "nothing to
     scale", and the texts then stay intact down to the character. */
  /* Over the water the steps are WRITTEN for (stepsWater, v9.29), which is
     not always the recipe's: Settings changes the one, not the others. */
  function waterFactor(recipe) {
    const targetWater = parseFloat($("#f-water").value);
    // The form's water is that of ITS recipe: another one, opened from the Guide, keeps its own pours (v10.01).
    if (!recipe || !(targetWater > 0) || $("#f-recipe").value !== recipe.name) return 1;
    return pourFactor(recipe, targetWater);
  }

  function stepsFor(recipe) {
    const f = waterFactor(recipe);
    const rescale = list => f === 1 ? list
      : list.map(e => ({ ...e, text: scalePours(e.text, f) }));
    // Translated BEFORE scaling (v8.77): the original sentence is the key.
    const translate = list => list.map(e => ({ ...e, text: I18N.tr(e.text) }));
    if (recipe.has_variants) {
      /* From the cup's water directly (v9.53): the targets are rounded to 5 g
         for THAT water, scaling round figures afterwards would unround them. */
      const { pours } = tetsuPours(Math.round(recipe.water * f));
      let total = 0;
      /* The TOTAL first, like every other recipe (« jusqu'à 90 g »): the pour
         alone (30, 60, then 45) could not be read on the scale, and the Brew
         mode, which looks for « à X g », showed 60 instead of 90. */
      /* BY EYE, no schedule (v8.99): Tetsu pours when the water has almost all
         drained, and his 45 seconds hold for 20 g and 60 g pours. At 15 g
         the bed is thinner, it empties sooner, and the timer made you wait
         over a dry bed. The Brew mode advances with a tap. */
      return pours.map((p, i) => {
        total += p;
        return { t: null, text: i === 0
          ? I18N.t("walkthrough_first", { c: total, b: I18N.t("walkthrough_bloom") })
          : I18N.t("walkthrough_pour", { p, c: total, b: I18N.t("walkthrough_bed") }) };
      }).concat([{ t: null, text: I18N.t("walkthrough_drain") }]);
    }
    return rescale(translate(recipe.steps));
  }

  function openWalkthrough(recipeId) {
    const r = DATA.state.recipes.find(x => x.id === recipeId);
    if (!r) return;
    walkthrough.recipe = r;
    walkthrough.steps = stepsFor(r);
    walkthrough.index = -1;
    clearInterval(walkthrough.interval);
    walkthrough.startedAt = null;
    $("#wt-title").textContent = r.name + (r.has_variants ? " · " + variantLabel(variantCode()) : "");
    $("#wt-chrono").textContent = "0:00";
    // The water the steps pour, when the form asks for another amount than the recipe.
    const water = waterFactor(r) === 1 ? r.water : parseFloat($("#f-water").value);
    $("#wt-params").textContent = (water === r.water ? r.dose : parseFloat($("#f-dose").value) || r.dose) + " g / " + water + " g, " + I18N.tr(r.tempText) + ", " + I18N.t("dial") + " " + r.dial + ", " + I18N.tr(r.totalText);
    $("#wt-start").textContent = I18N.t("walkthrough_start");
    $("#wt-next").disabled = true;
    renderWalkthroughSteps();
    $("#modal-walkthrough").showModal();
  }

  function renderWalkthroughSteps() {
    $("#wt-steps").innerHTML = walkthrough.steps.map((e, i) =>
      '<li class="' + (i < walkthrough.index ? "done" : i === walkthrough.index ? "now" : "") + '">' +
      '<span class="step-time">' + (e.t === null ? "·" : fmtDuration(e.t)) + "</span><span>" + e.text + "</span></li>"
    ).join("");
  }

  function walkthroughTick() {
    const s = Math.floor((Date.now() - walkthrough.startedAt) / 1000);
    $("#wt-chrono").textContent = fmtDuration(s);
    // Automatic advance on timed steps.
    const nextIdx = walkthrough.index + 1;
    if (nextIdx < walkthrough.steps.length && walkthrough.steps[nextIdx].t !== null && s >= walkthrough.steps[nextIdx].t) {
      walkthrough.index = nextIdx;
      renderWalkthroughSteps();
    }
  }

  function startWalkthrough() {
    if (walkthrough.startedAt) {
      clearInterval(walkthrough.interval);
      walkthrough.startedAt = null;
      $("#wt-start").textContent = I18N.t("walkthrough_restart");
      $("#wt-next").disabled = true;
      return;
    }
    walkthrough.startedAt = Date.now();
    walkthrough.index = 0;
    renderWalkthroughSteps();
    walkthrough.interval = setInterval(walkthroughTick, 300);
    $("#wt-start").textContent = I18N.t("walkthrough_stop");
    $("#wt-next").disabled = false;
  }

  function nextWalkthroughStep() {
    if (walkthrough.index < walkthrough.steps.length - 1) {
      walkthrough.index++;
      renderWalkthroughSteps();
    }
  }

  // ---------- Reference: converter and tables ----------

  /* Live advice under the grinder slider. Three questions, in this order:
     does it work on MY brewers, what taste does it give if I move, and how
     far am I from my saved setting. Nothing invented: the ranges come from
     GRIND, the gap is counted in clicks. */
  function grindAdvice(p) {
    const brikkaOk = GRIND.checkRange("Brikka", GRIND.dialFromClicks(p.clicks)).ok;
    const switchOk = GRIND.checkRange("Switch", GRIND.dialFromClicks(p.clicks)).ok;
    const lines = [];

    if (brikkaOk && switchOk) lines.push("<b>" + I18N.t("dial_both") + "</b>");
    else if (brikkaOk) lines.push("<b>" + I18N.t("dial_brikka") + "</b>");
    else if (switchOk) lines.push("<b>" + I18N.t("dial_switch") + "</b>");
    else lines.push('<b class="conv-out">' + I18N.t("dial_none") + "</b>");

    lines.push(I18N.t("dial_finer"));
    lines.push(I18N.t("dial_coarser"));

    // Gap to the saved setting, in clicks, the unit the hand understands.
    const d = GRIND.parseDial(fallbacks.dial);
    if (d) {
      const gap = p.clicks - d.clicks;
      lines.push(gap === 0
        ? I18N.t("dial_current", { m: fallbacks.dial })
        : I18N.t("dial_gap", {
          n: Math.abs(gap),
          direction: I18N.t(gap > 0 ? "dial_open" : "dial_close"),
          m: fallbacks.dial,
        }));
    }
    return lines.map(x => "<p>" + x + "</p>").join("");
  }

  const renderConverterDeferred = debounce(() => renderConverter(), 90);

  function renderConverter() {
    const text = $("#conv-dial").value.trim().replace(/,/g, ".");
    const zone = $("#conv-result");
    const p = GRIND.parseDial(text);
    if (!p) {
      zone.innerHTML = '<span class="conv-error">' + I18N.t("conv_error") + "</span>";
      $("#conv-advice").innerHTML = "";
      $("#conv-apply").disabled = true;
      CHARTS.diagram("ruler", null, fallbacks.dial);
      return;
    }
    // The slider always follows the value, including when it comes from the text.
    if (Number($("#conv-slider").value) !== p.clicks) $("#conv-slider").value = p.clicks;
    paintSlider($("#conv-slider"));
    const compatible = GRIND.compatibleMethods(p.microns).map(m => I18N.method(m.name));
    zone.innerHTML =
      '<span class="conv-chip"><b>' + p.clicks + "</b> " + I18N.t("conv_clicks") + "</span>" +
      '<span class="conv-chip">' + I18N.t("conv_about") + " <b>" + Math.round(p.microns) + "</b> " + I18N.t("conv_microns") + "</span>" +
      '<span class="conv-chip">' + I18N.t("conv_band") + " <b>" + GRIND.bandOf(p.microns).name + "</b></span>" +
      '<span class="conv-chip">' + (compatible.length ? I18N.t("conv_fits") + " <b>" + compatible.join(", ") + "</b>" : "<b>" + I18N.t("conv_outside") + "</b>") + "</span>";
    $("#conv-advice").innerHTML = grindAdvice(p);
    $("#conv-apply").disabled = text === fallbacks.dial;
    $("#conv-apply").textContent = text === fallbacks.dial
      ? I18N.t("conv_already") : I18N.t("conv_apply");
    CHARTS.diagram("ruler", text, fallbacks.dial);
  }

  // Marks under the slider: the reference positions, clickable.
  function renderGrindMarkers() {
    $("#conv-markers").innerHTML = GRIND.REFERENCES.map(r =>
      '<button type="button" class="conv-marker" data-dial="' + r.dial + '" title="' +
      titleAttr(I18N.tr(r.usage)) + '">' + r.dial + "</button>").join("");
    $$("#conv-markers .conv-marker").forEach(b => b.addEventListener("click", () => {
      $("#conv-dial").value = b.dataset.dial;
      renderConverter();
    }));
  }

  function renderRangeTable() {
    $("#table-ranges").innerHTML = GRIND.METHODS.map(m => {
      const highlight = m.id === "brikka" || m.id === "switch";
      const name = I18N.method(m.name);
      return "<tr" + (highlight ? ' class="row-own"' : "") + "><td>" + (highlight ? "<b>" + name + "</b>" : name) + "</td>" +
        "<td>" + (m.minU === 0 ? I18N.t("range_under", { x: m.maxU }) : I18N.t("range_from_to", { a: m.minU, b: m.maxU })) + "</td>" +
        "<td>" + (m.minC === 0 ? I18N.t("range_under", { x: m.maxC }) : I18N.t("range_from_to", { a: m.minC, b: m.maxC })) + "</td>" +
        "<td><code>" + I18N.dialRange(m.dialText) + "</code></td></tr>";
    }).join("");
  }

  // Made available to the other screens.
  /* Wiring of the Guide controls: grinder, step by step, copy buttons.
     Called once by app.js. */
  function wireGuide() {
    wireVariants();
    $("#conv-dial").addEventListener("input", renderConverterDeferred);
    $("#conv-slider").addEventListener("input", () => {
      $("#conv-dial").value = GRIND.dialFromClicks(Number($("#conv-slider").value));
      /* IMMEDIATE, and it is a deliberate change. The debounce added in v7.57
         covered a full SVG redraw on each click; since the ruler skeleton
         is built only once, only two attributes are left to move. Keeping
         the 90 ms wait would mean paying the cost without the benefit, on
         the only control of the site that is handled continuously. The text
         field keeps its debounce. */
      renderConverter();
    });
    /* The only path that really changes a setting from this screen. It writes
       the same fallback as the Settings screen, so there is only one source. */
    $("#conv-apply").addEventListener("click", async () => {
      const dial = $("#conv-dial").value.trim().replace(/,/g, ".");
      if (!GRIND.parseDial(dial)) { toast(I18N.t("toast_grind_invalid")); return; }
      fallbacks.dial = dial;
      await saveFallbacks();
      renderConverter();
      if ($("#param-dial")) $("#param-dial").value = dial;
      toast(I18N.t("toast_dial_applied", { m: dial }));
    });
    $("#wt-start").addEventListener("click", startWalkthrough);
    $("#wt-next").addEventListener("click", nextWalkthroughStep);
    $("#modal-walkthrough").addEventListener("close", () => clearInterval(walkthrough.interval));
    $("#btn-manage-recipes").addEventListener("click", () => UI.openRecipesModal());
    $$("#library-filters [data-filter]").forEach(b => b.addEventListener("click", () => {
      filter.value = b.dataset.filter;
      try { localStorage.setItem("guide-filter", filter.value); } catch (e) { /* never mind */ }
      applyFilter();
    }));
    $$(".guide-tabs [data-guide]").forEach(a => a.addEventListener("click", ev => {
      ev.preventDefault();
      showGuide(a.getAttribute("href").slice(1));
    }));
    // At startup: the remembered tab, otherwise the Guide home (L5).
    let tab = "home";
    try { tab = localStorage.getItem("guide-tab") || "home"; } catch (e) { /* home */ }
    const panel = $("#gp-" + tab) || $("#gp-home");
    $("#guide-search").addEventListener("input", searchGuide);
    $("#guide-results").addEventListener("click", ev => {
      const b = ev.target.closest("[data-result]");
      if (b) goToResult(Number(b.dataset.result));
    });
    $("#guide-doors").addEventListener("click", ev => {
      const b = ev.target.closest("[data-door]");
      if (b) showGuide(b.dataset.door);
    });
    $("#guide-for-you").addEventListener("click", ev => {
      const b = ev.target.closest("[data-for-you]");
      if (b) showRecipe(b.dataset.forYou);
    });
    const heading = panel && panel.querySelector("h2");
    showGuide(heading && heading.id ? heading.id : null);

    // Copy buttons for the Vietnamese messages
    $$("[data-copy]").forEach(b => b.addEventListener("click", async () => {
      const block = document.getElementById(b.dataset.copy);
      const text = block ? block.textContent.trim() : "";
      try {
        await navigator.clipboard.writeText(text);
        toast(I18N.t("toast_copied"));
      } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        toast(I18N.t("toast_copied"));
      }
    }));
  }

  /* The Guide's figures drawn from the logbook (« Chez toi », the map, the
     table, the converter's own setting): followed when the Guide is shown and
     when a cup or a bag arrives (v10.01), not only when a recipe moves. Only
     when something moved, and never under a video being played. */
  let figuresFor = "";
  function refreshGuideFigures() {
    const s = DATA.state;
    const now = [s.extractions, s.coffees, s.purchases].map(signatureTable).join("|") + "|" + fallbacks.dial + "|" + I18N.locale();
    if (now === figuresFor || $("#grid-recipes iframe")) return;
    figuresFor = now;
    renderRecipes();
    renderConverter();
  }

  Object.assign(UI, { refreshGuideFigures, updateVideoAside, guideSearchIndex, goToGuideEntry, brewRecipe, startVideo,
    wireGuide, recipeCard, showBuy, renderBuyList, atHome, grindAdvice, showGuide, showRecipe, recipeProfiles, stepsFor, waterFactor, familySelection, openWalkthrough,
    walkthrough, startWalkthrough, nextWalkthroughStep, walkthroughTick, renderConverter, renderConverterDeferred,
    renderWalkthroughSteps, renderRecipes, renderGrindMarkers, renderRangeTable, renderTetsu,
    tetsuChoice, tetsuPours, variantCode, variantLabel, variantChipHtml, cupVariantChip, variantPickerHtml,
    variantAdvice, variantAdviceHtml, setVariant, wireVariants, usualVariant, pourStripHtml,
  });
})();
