/* The coffees to buy, drawn (v10.06, taken out of js/ui-guide.js): the block
 * of each recipe card, and the whole buying guide of « Boutiques et achats »
 * with its search, its filters and its sort. The coffees are js/buy-*.js, the
 * logic js/buy-list.js.
 *
 * Several hundred coffees: NOTHING is drawn before it is looked at. A type, a
 * recipe's block or a list of results starts with its ten first coffees (eight
 * on a recipe) and « Voir la suite » adds the next ones, so that opening the
 * Guide costs the same with 200 coffees or 1,000. */
"use strict";

(() => {
  const { $, $$, titleAttr, fmtDecimal, fallbacks, liveRecipes, setPressed, signatureTable } = UI;
  const attr = TOOLS.escapeHtml;
  const stripAccents = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d");

  const BUY_FIRST = 8;  // a recipe shows its best ones, the others on demand
  const KIND_FIRST = 10; // a type of the buying guide, and a list of results
  const STATE_KEY = "guide-open-buy";
  const openBlocks = new Set();
  try { JSON.parse(localStorage.getItem(STATE_KEY) || "[]").forEach(id => openBlocks.add(id)); } catch (e) { /* folded */ }
  const hasBuyList = () => typeof BUY_LIST !== "undefined" && BUY_LIST.length > 0;
  const plural = n => (n > 1 ? "s" : "");
  const dong = n => Math.round(n).toLocaleString(I18N.locale()) + " ₫";

  // ---------- One coffee ----------

  // The coffee of the logbook this entry already is, if any.
  function logbookCoffee(c) {
    if (!c.logbook) return null;
    const key = stripAccents(c.logbook);
    return DATA.state.coffees.find(x => stripAccents(x.name).includes(key)) || null;
  }
  /* A prize in a few words, « Amazing Cup 2026 · n°2 ». `full`: the contest's
     whole name, what was judged and the score. */
  function awardText(a, full) {
    const place = a.rank ? I18N.t("aw_rank", { n: a.rank }) : a.medal ? I18N.t("aw_" + a.medal) : a.top ? I18N.t("aw_top", { n: a.top }) :
      a.stars ? I18N.t("aw_stars", { n: a.stars, s: a.stars > 1 ? "s" : "" }) : "";
    const score = a.score ? I18N.t("aw_score", { n: fmtDecimal(a.score, 2) }) : "";
    const head = (full ? BUY_CONTESTS : BUY_CONTESTS_SHORT)[a.contest] + (a.year ? " " + a.year : "");
    return [head, full ? [place, a.on].filter(Boolean).join(" ") : place || score, full ? score : ""].filter(Boolean).join(" · ");
  }
  // Every prize of a list, each leading to where it was read.
  const awardsHtml = list => list.map(a => '<a class="buy-award" href="' + attr(a.url) + '" target="_blank" rel="noopener">' +
    attr([awardText(a, true), a.note, a.said ? I18N.t("aw_said") : ""].filter(Boolean).join(", ")) + " ↗</a>").join("");
  function badgesHtml(c) {
    const out = [];
    const badge = (cls, text) => out.push('<span class="buy-badge' + cls + '">' + attr(text) + "</span>");
    if (c.state === "ordered") badge(" own", I18N.t("buy_ordered"));
    const own = logbookCoffee(c);
    if (own) {
      const s = own.active !== 0 ? DATA.bagStock(own.id, fallbacks.dose) : null;
      badge(" own", s && s.remaining > 0 ? I18N.t("buy_left", { g: fmtDecimal(s.remaining, s.remaining < 10 ? 1 : 0) }) : I18N.t("buy_in_logbook"));
    } else if (c.state === "tried") badge("", I18N.t("buy_tried"));
    if (c.top) badge(" top", I18N.t("buy_top", { n: c.top }));
    const prize = buyAwards(c)[0];
    if (prize) badge(" award", awardText(prize));
    if (c.verdict === "pick") badge(" pick", I18N.t("buy_pick"));
    if (c.verdict === "risky") badge(" risky", I18N.t("buy_risky"));
    if (c.out) badge(" out", I18N.t("buy_out"));
    if (c.verdict === "avoid") badge(" avoid", I18N.t("buy_avoid"));
    return out.join("");
  }
  const readDay = iso => new Date(iso + "T12:00:00").toLocaleDateString(I18N.locale(), { day: "numeric", month: "long" });
  function factsHtml(c) {
    const roast = c.roast === null ? I18N.t("buy_roast_unknown") : I18N.tr(ROAST_LEVELS[c.roast]);
    const per100 = buyPer100(c), delivery = buyDelivery(c);
    const more = [per100 ? I18N.t("buy_per100", { p: dong(per100) }) : "", c.stock === "in" && !c.out ? I18N.t("buy_in_stock") : "",
      delivery.text, I18N.t("buy_read", { d: readDay(buyReadOn(c)) })].filter(Boolean).join(" · ");
    return '<p class="buy-facts">' + attr([c.origin, c.process || I18N.t("buy_process_unknown"), roast].filter(Boolean).join(" · ")) +
      (c.notes ? '<span class="buy-notes"> · ' + attr(c.notes) + "</span>" : "") + "</p>" +
      '<p class="buy-where"><b class="buy-price">' + attr(buyPriceText(c) || I18N.t("buy_price_unknown")) + "</b>" +
      c.links.map(([label, url]) => '<a href="' + attr(url) + '" target="_blank" rel="noopener">' + attr(label) + " ↗</a>").join("") +
      '<span class="buy-beans beans-' + c.beans + '">' + attr(I18N.t("buy_beans_" + c.beans)) + "</span></p>" +
      '<p class="buy-more-facts">' + attr(more) + "</p>";
  }
  const whyHtml = c => (c.why ? '<p class="buy-why">' + attr(c.why) + "</p>" : "");
  // In a recipe's block: the name opens the entry in the buying guide.
  function rowHtml(c) {
    return '<li class="buy-row v-' + c.verdict + '"><p class="buy-head"><button type="button" class="buy-name" data-buy="' + attr(c.id) + '" title="' +
      titleAttr(I18N.t("buy_open_in_guide")) + '">' + attr(c.name) + '</button><span class="buy-roaster">' + attr(c.roaster) + "</span>" + badgesHtml(c) + "</p>" +
      factsHtml(c) + whyHtml(c) + "</li>";
  }
  // The recipes a coffee goes with, as links back to their cards.
  function recipeLinks(c) {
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
  const awardsLine = c => (buyAwards(c).length ? '<p class="buy-awards">' + awardsHtml(buyAwards(c)) + "</p>" : "");
  // In the buying guide. `anchored` only in the types: the results repeat them.
  function itemHtml(c, anchored) {
    return '<li class="buy-row buy-item v-' + c.verdict + '"' + (anchored ? ' id="buy-' + attr(c.id) + '"' : "") + '><h4 class="buy-head"><span class="buy-title">' +
      attr(c.name) + '</span><span class="buy-roaster">' + attr(c.roaster) + "</span>" + badgesHtml(c) + "</h4>" + factsHtml(c) + whyHtml(c) + awardsLine(c) + recipeLinks(c) + "</li>";
  }

  // ---------- Lists drawn ten by ten ----------

  /* key -> { list, html, step }. The page holds a <ul data-buy-rows="key">,
     empty until it shows; its button « Voir la suite » follows it. */
  const lists = new Map();
  function listHtml(key, list, html, step) {
    lists.set(key, { list, html, step });
    return '<ul class="buy-rows" data-buy-rows="' + attr(key) + '"></ul><button type="button" class="btn btn-small btn-subtle buy-next" data-buy-next="' +
      attr(key) + '" hidden></button>';
  }
  function drawRows(ul, upTo) {
    const x = lists.get(ul.dataset.buyRows);
    if (!x) return;
    const from = ul.children.length;
    if (upTo > from) ul.insertAdjacentHTML("beforeend", x.list.slice(from, upTo).map(x.html).join(""));
    const left = x.list.length - ul.children.length;
    const next = ul.nextElementSibling;
    next.hidden = left <= 0;
    next.textContent = I18N.t("buy_next", { n: left });
  }
  // The first rows of every list visible in this element.
  function drawBuyRows(root) {
    root.querySelectorAll("[data-buy-rows]").forEach(ul => {
      const folded = ul.closest("details:not([open])");
      if (!ul.children.length && !(folded && root.contains(folded))) drawRows(ul, lists.get(ul.dataset.buyRows).step);
    });
  }

  // ---------- On a recipe card ----------

  /* THE COFFEES TO BUY (v9.99, Chris: « que tous les cafés de nos
     recommandations d'achat apparaissent dans chaque recette »): the coffees
     advised for the recipe (by the research, or by the coffee and recipe
     table for their profile), then, folded, the ones that suit it by roast
     and process. A family speaks with one voice, a Brikka recipe also for
     the classic one. */
  function coffeesOf(r) {
    const family = r.family ? liveRecipes().filter(x => x.family === r.family) : [r];
    const members = family.length ? family : [r];
    const ids = members.map(x => x.id);
    if (r.method === "Brikka" && !ids.includes("brikka-classique")) ids.push("brikka-classique");
    const mapId = RECIPE_MAP[r.id] ? r.id : r.family && RECIPE_MAP[r.family] ? r.family
      : r.method === "Brikka" ? "brikka-classique" : members.map(x => x.id).find(id => RECIPE_MAP[id]) || r.id;
    return buyForRecipe(ids, mapId);
  }
  function recipeBuyBlock(r) {
    if (!hasBuyList()) return "";
    const { advised, suits } = coffeesOf(r);
    if (!advised.length && !suits.length) return "";
    const key = r.family || r.id;
    return '<details class="recipe-buy" data-buy-block="' + attr(key) + '"' + (openBlocks.has(key) ? " open" : "") + ">" +
      '<summary><span class="rbuy-title">' + attr(I18N.t("buy_recipe_title")) + '</span><span class="rbuy-count">' +
      attr([advised.length ? I18N.t("buy_recipe_advised", { a: advised.length, s: plural(advised.length) }) : "",
        suits.length ? I18N.t("buy_recipe_more", { b: suits.length }) : ""].filter(Boolean).join(" · ")) + "</span></summary>" +
      (advised.length ? listHtml("advised:" + key, advised, rowHtml, BUY_FIRST) : '<p class="buy-none">' + attr(I18N.t("buy_advised_none")) + "</p>") +
      (suits.length ? '<details class="buy-more"><summary>' + attr(I18N.t("buy_suits", { n: suits.length })) + "</summary>" +
        listHtml("suits:" + key, suits, rowHtml, BUY_FIRST) + "</details>" : "") +
      '<button type="button" class="btn btn-small btn-subtle buy-all" data-buy-for="' + attr(r.id) + '">' + attr(I18N.t("buy_see_for_recipe")) + "</button></details>";
  }
  function setBlockOpen(key, open) {
    if (openBlocks.has(key) === open) return;
    if (open) openBlocks.add(key); else openBlocks.delete(key);
    try { localStorage.setItem(STATE_KEY, JSON.stringify([...openBlocks])); } catch (e) { /* never mind */ }
  }

  // ---------- The buying guide ----------

  const NO_FILTER = { q: "", recipe: "", roaster: "", roast: "", price: "", sort: "", stock: false, beans: false, fast: false, decaf: false };
  const filters = { ...NO_FILTER };
  const filterCount = () => Object.keys(NO_FILTER).filter(k => k !== "q" && filters[k] !== NO_FILTER[k]).length;
  const isFiltering = () => filterCount() > 0 || filters.q.trim() !== "";

  // Everything the search box reads in a coffee, its type included.
  const haystacks = new Map();
  function haystack(c) {
    if (!haystacks.has(c.id)) {
      const kind = BUY_KINDS.find(k => k.id === c.kind);
      haystacks.set(c.id, stripAccents([c.name, c.roaster, c.species, c.origin, c.process, c.notes, c.why, kind && kind.name].filter(Boolean).join(" ")));
    }
    return haystacks.get(c.id);
  }
  function results() {
    const words = stripAccents(filters.q).split(/\s+/).filter(Boolean);
    let base = BUY_LIST.slice().sort(buyOrder);
    if (filters.recipe) {
      const r = DATA.state.recipes.find(x => x.id === filters.recipe);
      if (r) base = coffeesOf(r).advised;
    }
    const list = base.filter(c => {
      if (filters.roaster && c.roaster !== filters.roaster) return false;
      if (filters.roast !== "" && (filters.roast === "none" ? c.roast !== null : c.roast !== Number(filters.roast))) return false;
      if (filters.price && !(buyPer100(c) > 0 && buyPer100(c) <= Number(filters.price))) return false;
      if (filters.stock && (c.out || c.stock !== "in")) return false;
      if (filters.beans && c.beans !== "yes" && c.beans !== "choose") return false;
      if (filters.fast && !buyDelivery(c).fast) return false;
      if (filters.decaf && c.kind !== "decaf") return false;
      return words.every(w => haystack(c).includes(w));
    });
    if (filters.sort) {
      const way = filters.sort === "cheap" ? 1 : -1;
      // Without a price per 100 g, a coffee cannot be ranked: last, both ways.
      list.sort((a, b) => (Number(!buyPer100(a)) - Number(!buyPer100(b))) || way * (buyPer100(a) - buyPer100(b)));
    }
    return list;
  }
  function applyFilters() {
    const zone = $("#buy-list");
    const on = isFiltering();
    const found = zone.querySelector(".buy-results");
    zone.querySelector(".buy-top").hidden = on;
    zone.querySelectorAll(".buy-kind").forEach(d => { d.hidden = on; });
    found.hidden = !on;
    const list = on ? results() : [];
    zone.querySelector(".buy-found").textContent = on ? I18N.t("buy_found", { n: list.length, s: plural(list.length) }) : "";
    found.innerHTML = !on ? "" : list.length ? listHtml("results", list, c => itemHtml(c, false), KIND_FIRST) : '<p class="buy-none">' + attr(I18N.t("buy_none_found")) + "</p>";
    if (on) drawBuyRows(found);
    const n = filterCount();
    zone.querySelector(".buy-filter-count").textContent = n ? "(" + n + ")" : "";
    zone.querySelector("[data-buy-clear]").hidden = !on;
  }
  // The controls say what the filters are, wherever they were set from.
  function syncControls() {
    const zone = $("#buy-list");
    zone.querySelector("#buy-search").value = filters.q;
    zone.querySelectorAll("[data-buy-filter]").forEach(s => { s.value = filters[s.dataset.buyFilter]; });
    zone.querySelectorAll("[data-buy-toggle]").forEach(b => setPressed(b, filters[b.dataset.buyToggle]));
  }
  function setFilters(changes) {
    Object.assign(filters, NO_FILTER, changes);
    syncControls();
    applyFilters();
  }

  function selectHtml(name, label, options) {
    return '<label class="buy-field"><span>' + attr(label) + '</span><select data-buy-filter="' + name + '">' +
      options.map(([value, text]) => '<option value="' + attr(value) + '">' + attr(text) + "</option>").join("") + "</select></label>";
  }
  function filtersHtml() {
    const all = I18N.t("buy_all");
    const seen = new Set();
    const recipes = liveRecipes().filter(r => {
      const k = r.family || r.id;
      if (seen.has(k)) return false;
      seen.add(k);
      return coffeesOf(r).advised.length > 0;
    }).map(r => [r.id, r.family && UI.familyMembers(r).length > 1 ? UI.familyName(r) : I18N.tr(r.name)]);
    const perRoaster = new Map();
    BUY_LIST.forEach(c => perRoaster.set(c.roaster, (perRoaster.get(c.roaster) || 0) + 1));
    const roasters = [...perRoaster].sort((a, b) => a[0].localeCompare(b[0], "vi")).map(([name, n]) => [name, name + " (" + n + ")"]);
    const open = window.matchMedia && window.matchMedia("(min-width: 900px)").matches;
    return '<p class="buy-search"><input type="search" id="buy-search" autocomplete="off" aria-label="' + titleAttr(I18N.t("buy_search")) + '" placeholder="' +
      titleAttr(I18N.t("buy_search")) + '"><span class="buy-found" role="status"></span></p>' +
      '<details class="buy-filters"' + (open ? " open" : "") + "><summary>" + attr(I18N.t("buy_filters")) + ' <span class="buy-filter-count"></span></summary>' +
      '<div class="buy-fields">' +
      selectHtml("recipe", I18N.t("buy_f_recipe"), [["", all], ...recipes]) +
      selectHtml("roaster", I18N.t("buy_f_roaster"), [["", I18N.t("buy_all_m")], ...roasters]) +
      selectHtml("roast", I18N.t("buy_f_roast"), [["", all], ...ROAST_LEVELS.map((r, i) => [String(i), I18N.tr(r)]), ["none", I18N.t("buy_roast_unknown")]]) +
      selectHtml("price", I18N.t("buy_f_price"), [["", I18N.t("buy_all_m")], ...[60000, 100000, 150000, 250000].map(p => [String(p), I18N.t("buy_up_to", { p: dong(p) })])]) +
      selectHtml("sort", I18N.t("buy_f_sort"), [["", I18N.t("buy_sort_best")], ["cheap", I18N.t("buy_sort_cheap")], ["dear", I18N.t("buy_sort_dear")]]) +
      '</div><div class="buy-toggles">' +
      [["stock", "buy_f_stock"], ["beans", "buy_f_beans"], ["fast", "buy_f_fast"], ["decaf", "buy_f_decaf"]].map(([k, label]) =>
        '<button type="button" class="pill" aria-pressed="false" data-buy-toggle="' + k + '">' + attr(I18N.t(label)) + "</button>").join("") +
      '<button type="button" class="btn btn-small btn-subtle" data-buy-clear hidden>' + attr(I18N.t("buy_clear")) + "</button></div></details>";
  }

  /* The top 10, then every type, folded, one entry per coffee
     with its anchor « buy-<id> ». Drawn again with the recipes, only when the
     logbook, the recipes or the language moved: the grams left stay true. */
  let drawnFor = "";
  function renderBuyList() {
    const zone = $("#buy-list");
    if (!zone || !hasBuyList()) return;
    const s = DATA.state;
    const now = [s.coffees, s.purchases, s.extractions, s.recipes].map(signatureTable).join("|") + "|" + fallbacks.dose + "|" + I18N.locale();
    if (now === drawnFor) return;
    const openKinds = new Map($$("#buy-list details.buy-kind[open]").map(d => [d.dataset.kind, d.querySelectorAll(".buy-item").length]));
    if (!drawnFor) openKinds.set("ordered", 0);
    drawnFor = now;
    const top = BUY_LIST.filter(c => c.top).sort((a, b) => a.top - b.top);
    zone.innerHTML = '<p class="ref-intro">' + attr(I18N.t("buy_list_intro", { n: BUY_LIST.length })) + "</p>" + filtersHtml() +
      '<div class="card buy-results" hidden></div>' +
      '<div class="card buy-top"><h3>' + attr(I18N.t("buy_top_title")) + '</h3><ol class="buy-top-list">' + top.map(c =>
        '<li><button type="button" class="buy-name" data-buy="' + attr(c.id) + '">' + attr(c.name) + '</button><span class="buy-roaster">' + attr(c.roaster) +
        "</span><small>" + attr(c.process + " · " + buyPriceText(c)) + "</small></li>").join("") + "</ol></div>" +
      BUY_KINDS.map(k => {
        const list = BUY_LIST.filter(c => c.kind === k.id).sort(buyOrder);
        if (!list.length) return "";
        return '<details class="card buy-kind" data-kind="' + attr(k.id) + '"' + (openKinds.has(k.id) ? " open" : "") + ">" +
          "<summary><b>" + attr(k.name) + "</b>" + (k.note ? '<span class="buy-kind-note">' + attr(k.note) + "</span>" : "") +
          '<span class="rbuy-count">' + attr(I18N.t("buy_count", { n: list.length, s: plural(list.length) })) + "</span></summary>" + (k.intro ? '<p class="buy-kind-intro">' + attr(k.intro) + "</p>" : "") +
          listHtml("kind:" + k.id, list, c => itemHtml(c, true), KIND_FIRST) + "</details>";
      }).join("");
    openKinds.forEach((n, id) => {
      const ul = zone.querySelector('[data-buy-rows="kind:' + id + '"]');
      if (ul) drawRows(ul, Math.max(n, KIND_FIRST));
    });
    syncControls();
    applyFilters();
  }

  // Opens one coffee of the buying guide (its type unfolded), or its top.
  function showBuy(id) {
    const c = id && hasBuyList() ? BUY_LIST.find(x => x.id === id) : null;
    if (!c) { UI.showGuide("gd-buy"); return; }
    renderBuyList();
    // Asked for by name: filters that hide it give way.
    if (isFiltering()) setFilters({});
    const ul = $('#buy-list [data-buy-rows="kind:' + c.kind + '"]');
    ul.closest("details").open = true;
    drawRows(ul, Math.max(KIND_FIRST, lists.get("kind:" + c.kind).list.indexOf(c) + 1));
    const el = document.getElementById("buy-" + id);
    UI.showGuide("buy-" + id);
    el.classList.add("recipe-revealed");
    setTimeout(() => el.classList.remove("recipe-revealed"), 1800);
  }
  // The buying guide, filtered on one recipe.
  function showBuyFor(recipeId) {
    renderBuyList();
    const r = DATA.state.recipes.find(x => x.id === recipeId);
    // The menu names a family by its first member.
    const option = r && liveRecipes().find(x => (x.family || x.id) === (r.family || r.id));
    setFilters({ recipe: option ? option.id : "" });
    UI.showGuide("gd-buy");
  }
  // For the Guide search and the palette: a coffee is found before it is drawn.
  function buySearchEntries() {
    return hasBuyList() ? BUY_LIST.map(c => ({ type: "guide_type_coffee", title: c.name, buy: c.id,
      detail: [c.roaster, c.process, c.notes].filter(Boolean).join(" · ").slice(0, 110) })) : [];
  }

  /* On the document: a recipe card is redrawn often, and also sits in the
     side panel. `toggle` does not bubble, it is caught on the way down. */
  function wireBuy() {
    document.addEventListener("toggle", ev => {
      const d = ev.target;
      if (!d.matches || !d.matches(".recipe-buy, .buy-more, .buy-kind")) return;
      if (d.open) drawBuyRows(d);
      if (d.dataset.buyBlock) setBlockOpen(d.dataset.buyBlock, d.open);
    }, true);
    document.addEventListener("click", ev => {
      const next = ev.target.closest("[data-buy-next]");
      if (next) {
        const ul = next.previousElementSibling, first = ul.children.length;
        drawRows(ul, first + KIND_FIRST);
        // The keyboard goes on from the first new coffee.
        if (next.hidden && ul.children[first]) { ul.children[first].tabIndex = -1; ul.children[first].focus({ preventScroll: true }); }
      }
    });
    $("#grid-recipes").addEventListener("click", ev => {
      const b = ev.target.closest("[data-buy], [data-buy-for]");
      if (b) { if (b.dataset.buy) showBuy(b.dataset.buy); else showBuyFor(b.dataset.buyFor); }
    });
    const zone = $("#buy-list");
    zone.addEventListener("input", ev => {
      if (ev.target.id === "buy-search") { filters.q = ev.target.value; applyFilters(); }
    });
    zone.addEventListener("change", ev => {
      const name = ev.target.dataset && ev.target.dataset.buyFilter;
      if (name) { filters[name] = ev.target.value; applyFilters(); }
    });
    zone.addEventListener("click", ev => {
      const r = ev.target.closest("[data-buy-recipe]");
      if (r) { UI.showRecipe(r.dataset.buyRecipe); return; }
      const b = ev.target.closest("[data-buy]");
      if (b) { showBuy(b.dataset.buy); return; }
      const t = ev.target.closest("[data-buy-toggle]");
      if (t) { filters[t.dataset.buyToggle] = !filters[t.dataset.buyToggle]; setPressed(t, filters[t.dataset.buyToggle]); applyFilters(); return; }
      if (ev.target.closest("[data-buy-clear]")) { setFilters({}); $("#buy-search").focus(); }
    });
  }

  // What « Cafés à acheter » (js/ui-market.js) draws the same way.
  const buyParts = { badgesHtml, awardText, awardsHtml, recipeLinks, dong, readDay };
  Object.assign(UI, { buyParts, wireBuy, recipeBuyBlock, renderBuyList, showBuy, showBuyFor, buySearchEntries, drawBuyRows });
})();
