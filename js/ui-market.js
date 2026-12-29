/* CAFÉS À ACHETER (v10.17, redrawn in v10.23): every coffee of the purchase
 * research. Chris: « un menu accessible depuis le menu principal qui me permet
 * de parcourir tous les cafés que tu as trouvés, bien trié par maison », then
 * « améliore bien le catalogue, qu'il soit intuitif, pratique ».
 *
 *   - three tabs: the coffees, the houses, the coffees put aside (synced, the
 *     settings column buy_saved), which compare in a table;
 *   - the ways in (BUY_MOODS, js/buy-facets.js): one tap for a set of tags;
 *   - then the menus of tags, each saying how many coffees it would leave,
 *     and what is chosen, each with its cross.
 *
 * The recipe side (« quel café pour cette recette ») stays in the Guide,
 * js/ui-buy.js. 2,500 coffees: the cards come by 24, never all at once. */
"use strict";

(() => {

  const { $, titleAttr, fmtDecimal, setPressed, signatureTable } = UI;
  const { badgesHtml, awardText, awardsHtml, recipeLinks, dong, readDay } = UI.buyParts;
  const attr = TOOLS.escapeHtml;
  const STEP = 24;
  const SORTS = [["best", "buy_sort_best"], ["award", "mk_sort_award"], ["cheap", "buy_sort_cheap"], ["dear", "buy_sort_dear"], ["crowd", "mk_sort_crowd"], ["mark", "mk_sort_mark"], ["new", "mk_sort_new"]];
  const HOUSE_SORTS = [["az", "mk_hs_az"], ["many", "mk_hs_many"], ["award", "mk_sort_award"], ["cheap", "buy_sort_cheap"]];
  const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.6-9.2-8.7C1 8 2.7 4.6 6.1 4.6c2.300 0 4.100 1.300 5.900 3.600 1.800-2.300 3.600-3.600 5.900-3.600 3.400 0 5.100 3.400 3.300 6.700C19 15.400 12 20 12 20z"/></svg>';

  /* `view`: "coffees", "houses" or "aside". `house`: "" is all of them, only
     among the coffees. `table`: how the coffees put aside show, null until
     Chris says (a table on a wide screen, cards on a phone). `back`: where the
     page was when a house was opened, to come back to the same place. */
  const state = { view: "coffees", q: "", chosen: {}, sort: "best", houseSort: "az", house: "", table: null, shown: STEP, list: [], back: null };
  BUY_FACETS.forEach(g => { state.chosen[g.id] = new Set(); });

  // Inside the screen: drawn by this file, so looked up in it.
  const at = sel => $("#market-content").querySelector(sel);
  const all = sel => [...$("#market-content").querySelectorAll(sel)];
  const count = n => I18N.t("buy_count", { n: n.toLocaleString(I18N.locale()), s: n > 1 ? "s" : "" });
  const chosenCount = () => BUY_FACETS.reduce((n, g) => n + state.chosen[g.id].size, 0);

  // ---------- The coffees put aside ----------

  const savedIds = () => DATA.currentSettings().buy_saved.split(",").filter(Boolean);
  // What the drawing depends on: the badges speak of the logbook, the hearts of what is put aside.
  const signature = saved => [DATA.state.coffees, DATA.state.purchases, DATA.state.extractions, DATA.state.recipes].map(signatureTable).join("|") + "|" + saved.join() + "|" + I18N.locale();
  function toggleSaved(id) {
    const had = savedIds(), next = had.includes(id) ? had.filter(x => x !== id) : had.concat(id);
    // Already painted here: the write does not draw the screen again, the open details stay open.
    drawnFor = signature(next);
    DATA.updateSettings({ buy_saved: next.join() });
    if (state.view === "aside") {
      update();
      // The row is gone at once: one tap brings it back.
      if (had.includes(id)) {
        UI.toastAction(I18N.t("mk_unsaved", { c: BUY_LIST.find(c => c.id === id).name }), I18N.t("toast_undo"), () => {
          if (savedIds().includes(id)) return;
          DATA.updateSettings({ buy_saved: had.filter(x => x === id || savedIds().includes(x)).concat(savedIds().filter(x => !had.includes(x))).join() });
          drawnFor = signature(savedIds());
          update();
        });
      }
      return;
    }
    paintSaved();
  }
  function paintSaved() {
    const ids = new Set(savedIds());
    all("[data-mk-save]").forEach(b => {
      // One label, pressed or not: a reader that says both would contradict itself.
      setPressed(b, ids.has(b.dataset.mkSave));
      b.title = I18N.t("mk_save", { c: BUY_LIST.find(x => x.id === b.dataset.mkSave).name });
      b.setAttribute("aria-label", b.title);
    });
    at("#mk-n-aside").textContent = BUY_LIST.filter(c => ids.has(c.id)).length || "";
  }

  // ---------- What is found ----------

  const texts = new Map();
  function textOf(c) {
    if (!texts.has(c)) texts.set(c, buyPlain([c.name, c.roaster, c.species, c.origin, c.process, c.notes, c.why, ...buyAwards(c).map(a => BUY_CONTESTS[a.contest] + " " + BUY_CONTESTS_SHORT[a.contest] + " " + (a.year || ""))].filter(Boolean).join(" ")));
    return texts.get(c);
  }
  function found() {
    const words = buyPlain(state.q).split(/\s+/).filter(Boolean);
    const said = words.length ? BUY_LIST.filter(c => words.every(w => textOf(c).includes(w))) : BUY_LIST;
    return { said, list: said.filter(c => buyFacetsHold(c, state.chosen)) };
  }
  function sorted(list) {
    const by = { best: buyOrder,
      // The lots a contest rewarded, then the other coffees of the houses that won.
      award: (a, b) => (Number(!!a.out) - Number(!!b.out)) || (Number(a.verdict === "avoid") - Number(b.verdict === "avoid")) || buyAwardOf(buyAwards(a)) - buyAwardOf(buyAwards(b)) || buyAwardOf(buyHouseAwards(a.roaster)) - buyAwardOf(buyHouseAwards(b.roaster)) || buyOrder(a, b),
      cheap: (a, b) => (Number(!buyPer100(a)) - Number(!buyPer100(b))) || buyPer100(a) - buyPer100(b),
      dear: (a, b) => buyPer100(b) - buyPer100(a),
      // Not read on Shopee, a coffee has nothing to rank: last (js/buy-list.js, buyCrowd).
      crowd: (a, b) => buyCrowd(b).month - buyCrowd(a).month || buyCrowd(b).sold - buyCrowd(a).sold || buyOrder(a, b),
      // Five stars from three buyers say little: the marks with some sales behind them come first.
      mark: (a, b) => (buyCrowd(b).proven - buyCrowd(a).proven) || buyCrowd(b).mark - buyCrowd(a).mark || buyCrowd(b).month - buyCrowd(a).month || buyOrder(a, b),
      new: (a, b) => (b.added || "").localeCompare(a.added || "") || buyReadOn(b).localeCompare(buyReadOn(a)) || buyOrder(a, b) }[state.sort];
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
  const prizes = list => (list.length ? '<p class="buy-awards">' + awardsHtml(list) + "</p>" : "");
  function cardHtml(c, withHouse) {
    const per100 = buyPer100(c);
    const facts = [c.origin, c.process].filter(Boolean).join(" · ");
    const why = c.why ? '<p class="mk-why">' + attr(c.why) + "</p>" : "";
    // Without tasting notes, the reason is all there is to read: in sight.
    const more = (facts ? '<p class="mk-facts">' + attr(facts) + "</p>" : "") + (c.notes ? why : "") + prizes(buyAwards(c)) + recipeLinks(c) +
      '<p class="mk-facts">' + attr([I18N.t("buy_beans_" + c.beans), I18N.t("buy_read", { d: readDay(buyReadOn(c)) }), buyDelivery(c).text].filter(Boolean).join(" · ")) + "</p>";
    return '<li class="card mk-card v-' + c.verdict + (c.out ? " is-out" : "") + '">' +
      '<div class="mk-card-head"><h4 class="mk-name">' + attr(c.name) + "</h4>" +
      '<button type="button" class="mk-save" aria-pressed="false" data-mk-save="' + attr(c.id) + '">' + HEART + "</button></div>" +
      (withHouse ? '<button type="button" class="mk-house-link" data-mk-house="' + attr(c.roaster) + '">' + attr(c.roaster) + "</button>" : "") +
      (c.notes ? '<p class="mk-notes">' + attr(c.notes) + "</p>" : why) +
      '<p class="mk-tags">' + badgesHtml(c) + cardTags(c) + "</p>" + crowdHtml(c) +
      '<div class="mk-foot"><p class="mk-price">' + (per100 ? "<b>" + attr(dong(Math.round(per100 / 100) * 100)) + "</b> " + attr(I18N.t("mk_per100")) : "") +
      "<small>" + attr(buyPriceText(c) || I18N.t("buy_price_unknown")) + "</small></p>" +
      '<p class="mk-links">' + linksHtml(c) + "</p></div>" +
      '<details class="mk-detail"><summary>' + attr(I18N.t("mk_details")) + "</summary>" + more + "</details></li>";
  }
  const linksHtml = c => c.links.map(([label, url]) => link(label, url, /shopee\.vn/.test(url) ? " is-shopee" : "")).join("");

  /* The coffees put aside, side by side. The lowest price per 100 g and the
     best mark are said in bold: what one compares first. */
  function tableHtml(list) {
    const cheapest = Math.min(...list.map(buyPer100).filter(Boolean)), best = Math.max(...list.map(c => buyCrowd(c).mark));
    const mark = (on, text) => (on && list.length > 1 ? "<b>" + text + "</b>" : text);
    const none = '<span class="mk-unsaid">?</span>';
    const heads = ["coffee", "per100", "bag", "roast", "taste", "mark"].map(k => '<th scope="col">' + attr(I18N.t("mk_c_" + k)) + "</th>").join("");
    return '<div class="card mk-table-wrap" tabindex="0" role="region" aria-label="' + titleAttr(I18N.t("mk_tab_aside")) + '"><table class="mk-table"><thead><tr>' + heads + "</tr></thead><tbody>" + list.map(c => {
      const per100 = buyPer100(c), crowd = buyCrowd(c);
      return '<tr><th scope="row"><button type="button" class="mk-save" aria-pressed="true" data-mk-save="' + attr(c.id) + '">' + HEART + "</button>" + '<span class="mk-t-name">' + attr(c.name) + '</span><button type="button" class="mk-house-link" data-mk-house="' + attr(c.roaster) + '">' + attr(c.roaster) + "</button>" +
        (buyAwards(c).length ? '<span class="buy-badge award">' + attr(awardText(buyAwards(c)[0])) + "</span>" : "") +
        (c.out ? '<span class="buy-badge out">' + attr(I18N.t("buy_out")) + "</span>" : "") +
        '<span class="mk-links">' + linksHtml(c) + "</span></th>" +
        "<td>" + (per100 ? mark(per100 === cheapest, attr(dong(Math.round(per100 / 100) * 100))) : none) + "</td><td class=\"mk-t-bags\">" + (c.price ? attr(c.price) : buyPriceText(c).split(", ").map(attr).join("<br>") || none) + "</td>" +
        "<td>" + (c.roast === null || c.roast === undefined ? none : attr(I18N.tr(ROAST_LEVELS[c.roast]))) + (c.process ? '<span class="mk-t-process">' + attr(c.process) + "</span>" : "") + "</td><td>" + (attr(c.notes || "") || none) + "</td>" +
        "<td>" + (crowd.mark > 0 ? mark(crowd.mark === best, "★ " + attr(fmtDecimal(crowd.mark, 1))) : none) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }

  // The houses, as a directory: by letter with its row of letters, or by size, or by price.
  function housesHtml(houses) {
    const tile = h => {
      const delivery = (BUY_SHOPS[h.name] || {}).delivery || "", won = buyHouseAwards(h.name);
      return '<li><button type="button" class="card mk-tile" data-mk-house="' + attr(h.name) + '"><span class="mk-tile-name">' + attr(h.name) + '</span><span class="mk-tile-n">' + attr(count(h.coffees.length)) +
        (h.from ? " · " + attr(I18N.t("mk_from", { p: dong(Math.round(h.from / 100) * 100) })) : "") + "</span>" + (won.length ? '<span class="mk-tile-award">' + attr(awardText(won[0])) + "</span>" : "") + (delivery ? '<span class="mk-tile-more">' + attr(delivery) + "</span>" : "") + "</button></li>";
    };
    const grid = list => '<ul class="mk-tiles">' + list.map(tile).join("") + "</ul>";
    if (state.houseSort !== "az") {
      return grid(houses.slice().sort(state.houseSort === "many" ? (a, b) => b.coffees.length - a.coffees.length :
        state.houseSort === "award" ? (a, b) => buyAwardOf(buyHouseAwards(a.name)) - buyAwardOf(buyHouseAwards(b.name)) : (a, b) => (Number(!a.from) - Number(!b.from)) || a.from - b.from));
    }
    const letters = new Map();
    houses.forEach(h => { const l = buyLetter(h.name); if (!letters.has(l)) letters.set(l, []); letters.get(l).push(h); });
    return '<div class="mk-letters">' + [...letters.keys()].map(l => '<button type="button" class="mk-letter-go" data-mk-letter="' + l + '">' + l + "</button>").join("") + "</div>" +
      [...letters].map(([l, list]) => '<section><h3 class="mk-letter" id="mk-letter-' + l + '">' + l + "</h3>" + grid(list) + "</section>").join("");
  }
  // The head of a house, over its coffees.
  function houseHead(name, n) {
    const p = placesOf(name), shop = BUY_SHOPS[name];
    return '<button type="button" class="btn btn-small mk-back" data-mk-view="houses">← ' + attr(I18N.t("mk_all_houses")) + "</button>" +
      '<div class="mk-group-head"><h3>' + attr(name) + '</h3><span class="mk-group-n">' + attr(count(n)) + "</span>" +
      '<span class="mk-group-links">' + (p.site ? link(I18N.t("mk_site"), p.site) : "") + (p.shopee ? link(I18N.t("mk_shopee"), p.shopee, " is-shopee") : "") + "</span>" +
      (shop && shop.delivery ? '<p class="mk-delivery">' + attr(shop.delivery) + "</p>" : "") + prizes(buyHouseAwards(name)) + "</div>";
  }
  // The houses whose name holds the words searched: straight to them.
  function matchHtml() {
    const q = buyPlain(state.q).trim();
    if (q.length < 2 || state.house || state.view !== "coffees") return "";
    const hits = buyHouses(BUY_LIST).filter(h => buyPlain(h.name).includes(q)).slice(0, 5);
    return !hits.length ? "" : '<p class="mk-match"><span>' + attr(I18N.t("mk_tab_houses")) + "</span>" + hits.map(h =>
      '<button type="button" class="pill mk-pill" data-mk-house="' + attr(h.name) + '">' + attr(h.name) + ' <span class="mk-n">' + h.coffees.length + "</span></button>").join("") + "</p>";
  }

  const asTable = () => (state.table === null ? window.matchMedia("(min-width: 1024px)").matches : state.table) && state.list.length > 1;
  // What the chosen view shows, the cards up to state.shown.
  function drawCards() {
    const zone = at("#mk-cards"), more = at("#mk-more"), aside = state.view === "aside";
    const cut = state.list.slice(0, state.shown);
    more.hidden = true;
    if (state.view === "houses" && state.houses.length) { zone.innerHTML = housesHtml(state.houses); return; }
    if (!state.list.length) {
      const nothing = aside && !savedIds().length;
      zone.innerHTML = (state.house ? houseHead(state.house, 0) : "") + '<div class="card mk-none"><p>' + attr(I18N.t(nothing ? "mk_aside_none" : state.house ? "mk_none_house" : "buy_none_found", { h: state.house })) + "</p>" +
        (nothing ? '<button type="button" class="btn btn-small" data-mk-view="coffees">' + attr(I18N.t("mk_tab_coffees")) + "</button>" : "") + "</div>";
      return;
    }
    const table = aside && asTable();
    zone.innerHTML = (state.house ? houseHead(state.house, state.list.length) : matchHtml()) +
      (aside && state.list.length > 1 ? '<p class="mk-aside-bar"><button type="button" class="btn btn-small" id="mk-as-table">' + attr(I18N.t(table ? "mk_as_cards" : "mk_as_table")) + "</button></p>" : "") +
      (table ? tableHtml(state.list) : '<ul class="mk-grid">' + cut.map(c => cardHtml(c, !state.house)).join("") + "</ul>");
    const left = table ? 0 : state.list.length - cut.length;
    more.hidden = left <= 0;
    more.textContent = I18N.t("buy_next", { n: left.toLocaleString(I18N.locale()) });
    paintSaved();
  }

  // The tags: which are on, how many coffees each would leave; and what each menu holds.
  function paintTags(said) {
    BUY_FACETS.forEach(g => {
      const n = {};
      said.filter(c => buyFacetsHold(c, state.chosen, g.all ? "" : g.id)).forEach(c => buyFacets(c)[g.id].forEach(t => { n[t] = (n[t] || 0) + 1; }));
      all('.mk-menu [data-mk-tag^="' + g.id + ':"]').forEach(b => {
        const id = b.dataset.mkTag.split(":")[1], on = state.chosen[g.id].has(id);
        setPressed(b, on);
        b.querySelector(".mk-n").textContent = (n[id] || 0).toLocaleString(I18N.locale());
        // Nothing left behind this tag: out of its menu.
        b.hidden = !on && !n[id];
      });
      const menu = at('[data-mk-group="' + g.id + '"]');
      if (!menu) return;
      if (g.needs) menu.hidden = !state.chosen[g.needs[0]].has(g.needs[1]);
      const on = state.chosen[g.id].size;
      menu.classList.toggle("has-choice", on > 0);
      menu.querySelector(".mk-chosen").textContent = on || "";
    });
    const mood = BUY_MOODS.find(m => buyMoodOn(m, state.chosen, state.sort));
    all("[data-mk-mood]").forEach(b => setPressed(b, !!mood && mood.id === b.dataset.mkMood));
    // What is chosen, each with its cross; a mood says it by itself.
    at("#mk-chips").innerHTML = mood ? "" : BUY_FACETS.map(g => g.options.filter(o => state.chosen[g.id].has(o[0])).map(o =>
      '<button type="button" class="mk-chip" data-mk-tag="' + g.id + ":" + o[0] + '" title="' + titleAttr(I18N.t("mk_drop")) + '">' + attr(I18N.tr(o[1])) + ' <span aria-hidden="true">×</span></button>').join("")).join("");
  }

  function update() {
    // A region without its country would filter unseen.
    BUY_FACETS.forEach(g => { if (g.needs && !state.chosen[g.needs[0]].has(g.needs[1])) state.chosen[g.id].clear(); });
    const ids = savedIds(), aside = state.view === "aside";
    // Put aside, all of them show: what was searched and chosen waits for the other tabs. At a house, everything counts its coffees only.
    const f = aside ? null : found(), mine = c => (aside ? ids.includes(c.id) : !state.house || c.roaster === state.house);
    const said = (aside ? BUY_LIST : f.said).filter(mine), list = aside ? said : f.list.filter(mine);
    paintTags(said);
    state.houses = buyHouses(list);
    state.list = sorted(list);
    // A handful of coffees put aside: nothing to look for among them.
    at(".mk-moods").hidden = at(".mk-menus").hidden = at("#mk-search").hidden = at("#mk-chips").hidden = aside;
    all("[data-mk-tab]").forEach(b => setPressed(b, b.dataset.mkTab === state.view));
    const houses = state.view === "houses", sort = at("#mk-sort"), h = state.houses.length;
    const options = (houses ? HOUSE_SORTS : SORTS).map(([v, k]) => '<option value="' + v + '">' + attr(I18N.t(k)) + "</option>").join("");
    if (sort.dataset.of !== state.view) { sort.innerHTML = options; sort.dataset.of = state.view; }
    sort.value = houses ? state.houseSort : state.sort;
    at("#mk-found").textContent = state.house ? count(list.length) : I18N.t("mk_found", { c: count(list.length), h: h, s: h > 1 ? "s" : "" });
    at("#mk-clear").hidden = aside || (!chosenCount() && !state.q);
    drawCards();
    paintSaved();
  }
  function changed() { state.shown = STEP; update(); }
  function clearTags() { BUY_FACETS.forEach(g => state.chosen[g.id].clear()); }

  // Another view, or a house: from its top when the page was further down.
  function go(view, house) {
    const left = state.house, back = state.back;
    if (house && !left) state.back = { view: state.view, y: window.scrollY, shown: state.shown };
    else if (!house) state.back = null;
    state.view = view;
    state.house = house || "";
    // Back from a house: the same place in the list, the same house under the finger.
    if (left && !house && back && back.view === view) {
      state.shown = back.shown;
      update();
      const same = all("[data-mk-house]").find(b => b.dataset.mkHouse === left);
      if (same) same.focus({ preventScroll: true });
      window.scrollTo({ top: back.y, behavior: "instant" });
      return;
    }
    changed();
    if (house) at(".mk-back").focus({ preventScroll: true });
    const top = at("#mk-body").getBoundingClientRect().top + window.scrollY - 12;
    if (window.scrollY > top || house) window.scrollTo({ top: Math.min(top, document.documentElement.scrollHeight) });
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
    const tab = (id, n) => '<button type="button" class="mk-tab" aria-pressed="false" data-mk-tab="' + id + '" data-mk-view="' + id + '">' + attr(I18N.t("mk_tab_" + id)) + ' <span class="mk-n"' + (id === "aside" ? ' id="mk-n-aside"' : "") + ">" + n + "</span></button>";
    return '<div class="card mk-filters"><div class="mk-search-row"><div class="mk-tabs" role="group" aria-label="' + titleAttr(I18N.t("mk_views")) + '">' + tab("coffees", BUY_LIST.length.toLocaleString(I18N.locale())) + tab("houses", buyHouses(BUY_LIST).length) + tab("aside", "") + "</div>" +
      '<input type="search" id="mk-search" autocomplete="off" enterkeyhint="search" aria-label="' + titleAttr(I18N.t("mk_search")) +
      '" placeholder="' + titleAttr(I18N.t("mk_search")) + '"></div>' +
      '<div class="mk-moods" role="group" aria-label="' + titleAttr(I18N.t("mk_moods")) + '">' + BUY_MOODS.map(m => '<button type="button" class="pill mk-pill" aria-pressed="false" data-mk-mood="' + m.id + '">' + attr(I18N.tr(m.label)) + "</button>").join("") + "</div>" +
      '<div class="mk-menus" role="group" aria-label="' + titleAttr(I18N.t("mk_filters")) + '">' + BUY_FACETS.map(menu).join("") + "</div>" +
      '<div class="mk-status"><span id="mk-found" role="status"></span><span class="mk-chips" id="mk-chips"></span><button type="button" class="btn btn-small btn-subtle" id="mk-clear" hidden>' + attr(I18N.t("buy_clear")) + "</button>" +
      '<label class="mk-sort"><span>' + attr(I18N.t("buy_f_sort")) + '</span><select id="mk-sort"></select></label></div></div>' +
      '<div id="mk-body"><div id="mk-cards"></div><button type="button" class="btn mk-more" id="mk-more" hidden></button></div>';
  }

  let drawnFor = "";
  function renderMarket() {
    const zone = $("#market-content");
    if (!zone || typeof BUY_LIST === "undefined" || !BUY_LIST.length) return;
    const now = signature(savedIds());
    if (now === drawnFor) return;
    const locale = drawnFor.split("|").pop();
    drawnFor = now;
    if (locale !== I18N.locale()) {
      zone.innerHTML = skeletonHtml();
      at("#mk-search").value = state.q;
    }
    update();
  }

  /* Opens the screen on something: a tab, a house, words, tags ({ caffeine: "decaf" }).
     The filters start from scratch. */
  function showMarket(on) {
    const o = on || {};
    BUY_FACETS.forEach(g => { state.chosen[g.id] = new Set(o.tags && o.tags[g.id] ? [o.tags[g.id]] : []); });
    state.q = o.q || "";
    state.house = o.house || "";
    state.view = o.view || "coffees";
    state.back = null;
    state.sort = "best";
    state.shown = STEP;
    drawnFor = "";
    UI.activateScreen("market");
    renderMarket();
  }

  function wireMarket() {
    const zone = $("#market-content");
    if (!zone) return;
    zone.addEventListener("input", UI.debounce(ev => {
      if (ev.target.id === "mk-search") { state.q = ev.target.value; changed(); }
    }, 120));
    zone.addEventListener("change", ev => {
      if (ev.target.id === "mk-sort") { state[state.view === "houses" ? "houseSort" : "sort"] = ev.target.value; changed(); }
    });
    zone.addEventListener("click", ev => {
      const from = sel => ev.target.closest(sel);
      const save = from("[data-mk-save]");
      if (save) { toggleSaved(save.dataset.mkSave); return; }
      const house = from("[data-mk-house]");
      if (house) { go("coffees", house.dataset.mkHouse); return; }
      const view = from("[data-mk-view]");
      if (view) { go(view.dataset.mkView); return; }
      const letter = from("[data-mk-letter]");
      if (letter) { at("#mk-letter-" + letter.dataset.mkLetter).scrollIntoView({ block: "start" }); return; }
      const mood = from("[data-mk-mood]");
      if (mood) {
        const m = BUY_MOODS.find(x => x.id === mood.dataset.mkMood), was = mood.getAttribute("aria-pressed") === "true";
        clearTags();
        state.sort = was ? "best" : m.sort;
        if (!was) Object.entries(m.tags).forEach(([g, ids]) => { state.chosen[g] = new Set(ids); });
        // Among the houses, the mood says which ones have some.
        go(state.view === "houses" ? "houses" : "coffees");
        return;
      }
      if (from("#mk-as-table")) { state.table = !asTable(); drawCards(); at("#mk-as-table").focus(); return; }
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
        go("coffees");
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
      if (from("#mk-clear")) {
        // The sort of a way in goes with it; one chosen by hand stays.
        if (all("[data-mk-mood]").some(b => b.getAttribute("aria-pressed") === "true")) state.sort = "best";
        clearTags();
        state.q = "";
        at("#mk-search").value = "";
        changed();
        // The button just hid: the keyboard goes back to the search.
        at("#mk-search").focus({ preventScroll: true });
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
      if (ev.target.closest && ev.target.closest("[data-open-market]")) showMarket({ view: "houses" });
    });
  }

  Object.assign(UI, { renderMarket, showMarket, wireMarket });
})();
