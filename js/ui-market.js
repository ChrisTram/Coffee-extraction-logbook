/* CAFÉS À ACHETER (v10.17): every coffee of the purchase research, browsed by
 * house. Chris: « un menu accessible depuis le menu principal qui me permet
 * de parcourir tous les cafés que tu as trouvés, bien trié par maison ».
 *
 *   - on top, the search and the tags (js/buy-facets.js). Each tag says how
 *     many coffees it would leave, with the other groups as they are;
 *   - on the left, the houses, by letter, with what is left of each;
 *   - on the right, the coffees of the chosen house, or of all of them.
 *
 * On a phone the houses fill the screen, and a tap opens the coffees over
 * them, with a way back. The recipe side (« quel café pour cette recette »)
 * stays in the Guide, js/ui-buy.js.
 *
 * 2,000 coffees and more: the cards come by 24, never all at once. */
"use strict";

(() => {

  const { $, titleAttr, fmtDecimal, setPressed, signatureTable } = UI;
  const { badgesHtml, recipeLinks, dong, readDay } = UI.buyParts;
  const attr = TOOLS.escapeHtml;
  const STEP = 24;
  const SORTS = [["house", "mk_sort_house"], ["best", "buy_sort_best"], ["cheap", "buy_sort_cheap"], ["dear", "buy_sort_dear"], ["crowd", "mk_sort_crowd"], ["mark", "mk_sort_mark"], ["new", "mk_sort_new"]];

  // `house`: "" is all of them.
  const state = { q: "", chosen: {}, sort: "house", house: "", shown: STEP, list: [] };
  BUY_FACETS.forEach(g => { state.chosen[g.id] = new Set(); });

  // Inside the screen: drawn by this file, so looked up in it.
  const at = sel => $("#market-content").querySelector(sel);
  const all = sel => [...$("#market-content").querySelectorAll(sel)];
  const count = n => I18N.t("buy_count", { n: n.toLocaleString(I18N.locale()), s: n > 1 ? "s" : "" });
  const chosenCount = () => BUY_FACETS.reduce((n, g) => n + state.chosen[g.id].size, 0);

  // ---------- What is found ----------

  const texts = new Map();
  function textOf(c) {
    if (!texts.has(c)) texts.set(c, buyPlain([c.name, c.roaster, c.species, c.origin, c.process, c.notes, c.why].filter(Boolean).join(" ")));
    return texts.get(c);
  }
  function found() {
    const words = buyPlain(state.q).split(/\s+/).filter(Boolean);
    const said = words.length ? BUY_LIST.filter(c => words.every(w => textOf(c).includes(w))) : BUY_LIST;
    return { said, list: said.filter(c => buyFacetsHold(c, state.chosen)) };
  }
  function sorted(list) {
    const by = { house: buyOrder, best: buyOrder,
      cheap: (a, b) => (Number(!buyPer100(a)) - Number(!buyPer100(b))) || buyPer100(a) - buyPer100(b),
      dear: (a, b) => buyPer100(b) - buyPer100(a),
      // Not read on Shopee, a coffee has nothing to rank: last (js/buy-list.js, buyCrowd).
      crowd: (a, b) => buyCrowd(b).month - buyCrowd(a).month || buyCrowd(b).sold - buyCrowd(a).sold || buyOrder(a, b),
      // Five stars from three buyers say little: the marks with some sales behind them come first.
      mark: (a, b) => (buyCrowd(b).proven - buyCrowd(a).proven) || buyCrowd(b).mark - buyCrowd(a).mark || buyCrowd(b).month - buyCrowd(a).month || buyOrder(a, b),
      new: (a, b) => buyReadOn(b).localeCompare(buyReadOn(a)) || buyOrder(a, b) }[state.sort];
    return list.slice().sort(by);
  }

  /* Where a house sells: its own site and its Shopee shop, read from the
     links of its coffees. A shop that carries several houses is a reseller,
     not theirs: left out. */
  let places = null;
  function placesOf(house) {
    if (!places) {
      places = new Map();
      const owners = new Map();
      BUY_LIST.forEach(c => c.links.forEach(([, url]) => {
        const shop = url.match(/shopee\.vn\/product\/(\d+)\//);
        const key = shop ? "https://shopee.vn/shop/" + shop[1] : /shopee\.vn|lazada\.vn|tiki\.vn/.test(url) ? "" : url.split("/").slice(0, 3).join("/");
        if (!key) return;
        if (!owners.has(key)) owners.set(key, new Set());
        owners.get(key).add(c.roaster);
        if (!places.has(c.roaster)) places.set(c.roaster, new Map());
        const m = places.get(c.roaster);
        m.set(key, (m.get(key) || 0) + 1);
      }));
      places.forEach(m => [...m.keys()].forEach(k => { if (owners.get(k).size > 1) m.delete(k); }));
    }
    const all = [...(places.get(house) || new Map())].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    return { site: all.find(u => !u.includes("shopee.vn")) || "", shopee: all.find(u => u.includes("shopee.vn")) || "" };
  }

  // ---------- The drawings ----------

  const link = (label, url, cls) => '<a class="btn btn-small mk-link' + (cls || "") + '" href="' + attr(url) + '" target="_blank" rel="noopener">' + attr(label) + " ↗</a>";

  // The tags of a card act: a tap adds them to the filters.
  function cardTags(c) {
    const f = buyFacets(c);
    const tag = (group, id, text) => {
      const g = BUY_FACETS.find(x => x.id === group), o = g.options.find(x => x[0] === id);
      return '<button type="button" class="mk-tag" data-mk-add="' + group + ":" + id + '" title="' + titleAttr(I18N.t("mk_tag_filter")) + '">' + attr(text || I18N.tr(o[1])) + "</button>";
    };
    return [f.caffeine[0] !== "full" ? tag("caffeine", f.caffeine[0]) : "", f.type[0] !== "none" ? tag("type", f.type[0]) : "",
      ...f.process.filter(p => p !== "none").map(p => tag("process", p)), ...f.origin.filter(o => o !== "none").slice(0, 3).map(o => tag("origin", o)),
      f.roast[0] !== "none" ? tag("roast", f.roast[0]) : ""].join("");
  }
  // What the buyers say on Shopee, what was not read left out.
  function crowdHtml(c) {
    if (!c.crowd) return "";
    const n = x => x.toLocaleString(I18N.locale()) + (x >= 1000 ? "+" : ""), k = buyCrowd(c);
    const facts = [["mk_crowd_month", k.month], ["mk_crowd_reviews", k.reviews], ["mk_crowd_sold", k.month ? 0 : k.sold]].filter(x => x[1] > 0).map(x => I18N.t(x[0], { n: n(x[1]) }));
    return '<p class="mk-crowd"><b>★ ' + attr(fmtDecimal(k.mark, 1)) + "</b> " + attr([I18N.t("mk_crowd"), ...facts].join(" · ")) + "</p>";
  }
  function cardHtml(c, withHouse) {
    const per100 = buyPer100(c);
    const facts = [c.origin, c.process].filter(Boolean).join(" · ");
    return '<li class="card mk-card v-' + c.verdict + (c.out ? " is-out" : "") + '">' +
      '<div class="mk-card-head"><h4 class="mk-name">' + attr(c.name) + "</h4>" +
      (per100 ? '<span class="mk-per100"><b>' + attr(dong(Math.round(per100 / 100) * 100)) + "</b><small>" + attr(I18N.t("mk_per100")) + "</small></span>" : "") + "</div>" +
      (withHouse ? '<button type="button" class="mk-house-link" data-mk-house="' + attr(c.roaster) + '">' + attr(c.roaster) + "</button>" : "") +
      '<p class="mk-tags">' + badgesHtml(c) + cardTags(c) + "</p>" +
      (facts ? '<p class="mk-facts">' + attr(facts) + "</p>" : "") +
      (c.notes ? '<p class="mk-notes">' + attr(c.notes) + "</p>" : "") +
      crowdHtml(c) + (c.why ? '<p class="mk-why">' + attr(c.why) + "</p>" : "") + recipeLinks(c) +
      '<div class="mk-foot"><p class="mk-price">' + attr(buyPriceText(c) || I18N.t("buy_price_unknown")) + "<small>" +
      attr([I18N.t("buy_beans_" + c.beans), I18N.t("buy_read", { d: readDay(buyReadOn(c)) })].join(" · ")) + "</small></p>" +
      '<p class="mk-links">' + c.links.map(([label, url]) => link(label, url, /shopee\.vn/.test(url) ? " is-shopee" : "")).join("") + "</p></div></li>";
  }

  function housesHtml(houses, total) {
    let letter = "";
    const row = (name, label, n, from) => '<button type="button" class="mk-house' + (state.house === name ? " on" : "") + '" data-mk-house="' + attr(name) + '"' +
      (state.house === name ? ' aria-current="true"' : "") + '><span class="mk-house-name">' + attr(label) + '</span><span class="mk-house-n">' + n.toLocaleString(I18N.locale()) + "</span>" +
      (from ? '<small class="mk-house-from">' + attr(I18N.t("mk_from", { p: dong(Math.round(from / 100) * 100) })) + "</small>" : "") + "</button>";
    return row("", I18N.t("mk_all_houses"), total, 0) + houses.map(h => {
      const l = buyLetter(h.name), head = l !== letter ? '<h3 class="mk-letter">' + l + "</h3>" : "";
      letter = l;
      return head + row(h.name, h.name, h.coffees.length, h.from);
    }).join("");
  }
  // The head of a house, over its coffees.
  function houseHead(name, n) {
    const p = placesOf(name), shop = BUY_SHOPS[name];
    return '<div class="mk-group-head"><h3>' + attr(name) + '</h3><span class="mk-group-n">' + attr(count(n)) + "</span>" +
      '<span class="mk-group-links">' + (p.site ? link(I18N.t("mk_site"), p.site) : "") + (p.shopee ? link(I18N.t("mk_shopee"), p.shopee, " is-shopee") : "") + "</span>" +
      (shop && shop.delivery ? '<p class="mk-delivery">' + attr(shop.delivery) + "</p>" : "") + "</div>";
  }

  // The cards up to state.shown: under their house, or in one go when sorted by price.
  function drawCards() {
    const zone = at("#mk-cards");
    const grouped = !state.house && state.sort === "house";
    const cut = state.list.slice(0, state.shown);
    if (!state.list.length) {
      zone.innerHTML = '<div class="card mk-none"><p>' + attr(I18N.t(state.house ? "mk_none_house" : "buy_none_found", { h: state.house })) + "</p>" +
        (state.house ? '<button type="button" class="btn btn-small" data-mk-house="">' + attr(I18N.t("mk_all_houses")) + "</button>" : "") + "</div>";
    } else if (grouped) {
      const totals = new Map();
      state.list.forEach(c => totals.set(c.roaster, (totals.get(c.roaster) || 0) + 1));
      const groups = new Map();
      cut.forEach(c => { if (!groups.has(c.roaster)) groups.set(c.roaster, []); groups.get(c.roaster).push(c); });
      zone.innerHTML = [...groups].map(([name, cs]) => '<section class="mk-group">' + houseHead(name, totals.get(name)) +
        '<ul class="mk-grid">' + cs.map(c => cardHtml(c, false)).join("") + "</ul></section>").join("");
    } else {
      zone.innerHTML = (state.house ? houseHead(state.house, state.list.length) : "") +
        '<ul class="mk-grid">' + cut.map(c => cardHtml(c, !state.house)).join("") + "</ul>";
    }
    const left = state.list.length - cut.length, more = at("#mk-more");
    more.hidden = left <= 0;
    more.textContent = I18N.t("buy_next", { n: left.toLocaleString(I18N.locale()) });
  }

  // The tags: which are on, how many coffees each would leave; and what each menu holds.
  function paintTags(said) {
    BUY_FACETS.forEach(g => {
      const n = {};
      said.filter(c => buyFacetsHold(c, state.chosen, g.all ? "" : g.id)).forEach(c => buyFacets(c)[g.id].forEach(t => { n[t] = (n[t] || 0) + 1; }));
      all('[data-mk-tag^="' + g.id + ':"]').forEach(b => {
        const id = b.dataset.mkTag.split(":")[1], on = state.chosen[g.id].has(id);
        setPressed(b, on);
        b.querySelector(".mk-n").textContent = (n[id] || 0).toLocaleString(I18N.locale());
        // Nothing left behind this tag: out of its menu, dimmed in the row that is always in sight.
        const none = !on && !n[id];
        b.classList.toggle("is-none", none);
        b.hidden = none && !!b.closest(".mk-menu");
      });
      const menu = at('[data-mk-group="' + g.id + '"]');
      if (!menu) return;
      if (g.needs) menu.hidden = !state.chosen[g.needs[0]].has(g.needs[1]);
      const on = g.options.filter(o => state.chosen[g.id].has(o[0])).map(o => I18N.tr(o[1]));
      menu.classList.toggle("has-choice", on.length > 0);
      menu.querySelector(".mk-chosen").textContent = on.length > 2 ? on[0] + " +" + (on.length - 1) : on.join(", ");
    });
  }

  function update() {
    // A region without its country would filter unseen.
    BUY_FACETS.forEach(g => { if (g.needs && !state.chosen[g.needs[0]].has(g.needs[1])) state.chosen[g.id].clear(); });
    const { said, list } = found();
    paintTags(said);
    const houses = buyHouses(list);
    const order = new Map(houses.map((h, i) => [h.name, i]));
    let own = sorted(state.house ? list.filter(c => c.roaster === state.house) : list);
    if (!state.house && state.sort === "house") own = own.sort((a, b) => order.get(a.roaster) - order.get(b.roaster));
    state.list = own;
    at("#mk-houses").innerHTML = housesHtml(houses, list.length);
    at("#mk-found").textContent = I18N.t("mk_found", { c: count(list.length), h: houses.length, s: houses.length > 1 ? "s" : "" });
    at("#mk-clear").hidden = !chosenCount() && !state.q;
    drawCards();
  }
  function changed() { state.shown = STEP; update(); }

  // A phone shows the houses or the coffees, a wide screen both (css/market.css).
  function openCoffees(open) {
    at("#mk-body").classList.toggle("coffees-open", open);
  }
  function chooseHouse(name) {
    state.house = name;
    changed();
    openCoffees(true);
    const top = at("#mk-body").getBoundingClientRect().top + window.scrollY - 12;
    // On a phone the coffees take the place of the list: straight to them.
    if (window.scrollY > top || window.matchMedia("(max-width: 1023px)").matches) window.scrollTo({ top });
  }

  // ---------- The screen ----------

  function skeletonHtml() {
    const totals = {};
    BUY_LIST.forEach(c => { const f = buyFacets(c); BUY_FACETS.forEach(g => f[g.id].forEach(t => { totals[g.id + ":" + t] = (totals[g.id + ":" + t] || 0) + 1; })); });
    const pill = (g, o) => '<button type="button" class="pill mk-pill" aria-pressed="false" data-mk-tag="' + g.id + ":" + o[0] + '">' + attr(I18N.tr(o[1])) + ' <span class="mk-n"></span></button>';
    const menu = g => {
      let options = g.options.filter(o => totals[g.id + ":" + o[0]]);
      // The most frequent countries first, « Non écrite » last.
      if (g.id === "origin") options = options.slice().sort((a, b) => (Number(a[0] === "none") - Number(b[0] === "none")) || totals[g.id + ":" + b[0]] - totals[g.id + ":" + a[0]]);
      return '<details class="mk-menu" name="mk-menu" data-mk-group="' + g.id + '"><summary>' + attr(I18N.tr(g.label)) + ' <b class="mk-chosen"></b></summary><div class="mk-menu-tags">' +
        options.map(o => pill(g, o)).join("") + "</div></details>";
    };
    const decaf = BUY_FACETS.find(g => g.id === "caffeine");
    const quick = BUY_FACETS.find(g => g.all);
    return '<div class="card mk-filters"><div class="mk-search-row"><input type="search" id="mk-search" autocomplete="off" enterkeyhint="search" aria-label="' + titleAttr(I18N.t("mk_search")) +
      '" placeholder="' + titleAttr(I18N.t("mk_search")) + '"><label class="mk-sort"><span>' + attr(I18N.t("buy_f_sort")) + '</span><select id="mk-sort">' +
      SORTS.map(([v, k]) => '<option value="' + v + '">' + attr(I18N.t(k)) + "</option>").join("") + "</select></label></div>" +
      '<div class="mk-menus" role="group" aria-label="' + titleAttr(I18N.t("mk_filters")) + '">' + BUY_FACETS.filter(g => !g.all).map(menu).join("") + "</div>" +
      '<div class="mk-quick">' + pill(decaf, decaf.options[0]) + quick.options.map(o => pill(quick, o)).join("") + "</div>" +
      '<div class="mk-status"><span id="mk-found" role="status"></span><button type="button" class="btn btn-small btn-subtle" id="mk-clear" hidden>' + attr(I18N.t("buy_clear")) + "</button></div></div>" +
      '<div class="mk-body" id="mk-body"><nav class="card mk-houses" id="mk-houses" aria-label="' + titleAttr(I18N.t("mk_houses")) + '"></nav>' +
      '<div class="mk-coffees"><button type="button" class="btn btn-small mk-back" id="mk-back">← ' + attr(I18N.t("mk_houses")) + '</button><div id="mk-cards"></div>' +
      '<button type="button" class="btn mk-more" id="mk-more" hidden></button></div></div>';
  }

  let drawnFor = "";
  function renderMarket() {
    const zone = $("#market-content");
    if (!zone || typeof BUY_LIST === "undefined" || !BUY_LIST.length) return;
    // The badges say what is in the logbook: drawn again when it moved.
    const now = [DATA.state.coffees, DATA.state.purchases, DATA.state.extractions, DATA.state.recipes].map(signatureTable).join("|") + "|" + I18N.locale();
    if (now === drawnFor) return;
    const locale = drawnFor.split("|").pop();
    drawnFor = now;
    if (locale !== I18N.locale()) {
      zone.innerHTML = skeletonHtml();
      at("#mk-search").value = state.q;
      at("#mk-sort").value = state.sort;
    }
    update();
  }

  /* Opens the screen on something: a house, words, tags ({ caffeine: "decaf" }).
     The filters start from scratch. */
  function showMarket(on) {
    const o = on || {};
    BUY_FACETS.forEach(g => { state.chosen[g.id] = new Set(o.tags && o.tags[g.id] ? [o.tags[g.id]] : []); });
    state.q = o.q || "";
    state.house = o.house || "";
    state.shown = STEP;
    drawnFor = "";
    UI.activateScreen("market");
    renderMarket();
    openCoffees(!!(o.house || o.tags || o.q));
  }

  function wireMarket() {
    const zone = $("#market-content");
    if (!zone) return;
    zone.addEventListener("input", UI.debounce(ev => {
      if (ev.target.id === "mk-search") { state.q = ev.target.value; changed(); }
    }, 120));
    zone.addEventListener("change", ev => {
      if (ev.target.id === "mk-sort") { state.sort = ev.target.value; changed(); }
    });
    zone.addEventListener("click", ev => {
      const from = sel => ev.target.closest(sel);
      const house = from("[data-mk-house]");
      if (house) { chooseHouse(house.dataset.mkHouse); return; }
      const tag = from("[data-mk-tag]");
      if (tag) {
        const [g, id] = tag.dataset.mkTag.split(":");
        if (!state.chosen[g].delete(id)) state.chosen[g].add(id);
        changed();
        return;
      }
      const add = from("[data-mk-add]");
      if (add) {
        const [g, id] = add.dataset.mkAdd.split(":");
        state.chosen[g].add(id);
        // One coffee's tag asks for the others like it, at every house.
        chooseHouse("");
        return;
      }
      if (from("#mk-more")) {
        const before = all("#mk-cards .mk-card").length;
        state.shown += STEP;
        drawCards();
        // The keyboard goes on from the first new coffee.
        const next = all("#mk-cards .mk-card")[before];
        if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); }
        return;
      }
      if (from("#mk-back")) { openCoffees(false); return; }
      if (from("#mk-clear")) {
        BUY_FACETS.forEach(g => state.chosen[g.id].clear());
        state.q = "";
        at("#mk-search").value = "";
        changed();
        return;
      }
      const recipe = from("[data-buy-recipe]");
      if (recipe) { UI.activateScreen("guide"); UI.showRecipe(recipe.dataset.buyRecipe); }
    });
    // An open menu closes on a tap elsewhere and on Escape; the buying guide leads here (index.html).
    document.addEventListener("keydown", ev => {
      const open = ev.key === "Escape" && at(".mk-menu[open]");
      if (open) { open.open = false; open.querySelector("summary").focus(); }
    });
    document.addEventListener("click", ev => {
      all(".mk-menu[open]").forEach(d => { if (!d.contains(ev.target)) d.open = false; });
      if (ev.target.closest && ev.target.closest("[data-open-market]")) showMarket();
    });
  }

  Object.assign(UI, { renderMarket, showMarket, wireMarket });
})();
