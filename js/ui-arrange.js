/* v9.70: ARRANGING THE BENTO, AND PINNING ITS TILES TO THE HOME.
 *
 * Chris: « possibilité de les afficher sur l'accueil si je le choisis et
 * pouvoir les redimensionner sur mesure facilement un peu à la bento ».
 *
 * « Arranger », in the head of Analyses, puts the grid in arranging mode:
 * each tile gets a small bar (move by dragging its handle or one place at a
 * time, pin to the home, hide, back to its own size) and a corner to drag:
 * the width snaps to the twelve columns, the height to steps of 20 px. The
 * tiles hidden wait in a tray above the grid, one touch brings each back.
 *
 * What is chosen is kept on this device (localStorage `analytics-bento`):
 * a layout depends on the screen it was made on.
 *   { order: [ids], hidden: [ids], pinned: [ids], size: { id: { w, h } },
 *     homeSize: { id: { w, h } }, seeded: 1 }
 *
 * A pinned tile is the SAME node as in Analyses: when the home is drawn it
 * moves into the home's own grid (#home-pin-tiles, packed by the same
 * engine, js/ui-bento.js) and is drawn alone (UI.renderTiles); when Analyses
 * is drawn it comes back to its place. Nothing pinned: nothing is moved and
 * nothing of Analyses is computed on the home. */
"use strict";

(() => {
  const { $, $$ } = UI;
  const KEY = "analytics-bento";
  const WIDTHS = [3, 4, 6, 8, 12];
  const H_STEP = 20, H_MIN = 120, H_MAX = 900;
  /* v9.71, Chris: « chiffres clés, les 18 dernières semaines et l'horloge du
     café peuvent passer sur l'accueil mais sous tout ce qui est déjà là ».
     Pinned from the start, in the order that packs best: the calendar and
     the clock side by side, the key figures in one strip under them. Given
     once per device (`seeded` in the stored layout): unpinned, they stay so. */
  const HOME_DEFAULT = ["calendar", "clock", "figures"];
  const HOME_DEFAULT_SIZE = { figures: { w: 12 } };

  // ---------- The pure parts ----------

  /* The saved order, with every tile it does not know set right after the
     tile it follows in the page: a tile added by a later version lands where
     it was designed, not at the foot. */
  function mergeOrder(saved, ids) {
    const out = (Array.isArray(saved) ? saved : []).filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i);
    ids.forEach((id, i) => {
      if (out.includes(id)) return;
      const before = ids.slice(0, i).reverse().find(x => out.includes(x));
      out.splice(before ? out.indexOf(before) + 1 : 0, 0, id);
    });
    return out;
  }

  // Whatever was stored, a layout this version can use: known tiles only, sizes within bounds.
  function cleanLayout(raw, ids) {
    const o = raw && typeof raw === "object" ? raw : {};
    const list = v => (Array.isArray(v) ? v : []).map(String).filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i);
    const sizes = v => {
      const from = v && typeof v === "object" ? v : {}, size = {};
      ids.forEach(id => {
        const s = from[id] || {}, w = Math.round(Number(s.w)), h = Math.round(Number(s.h)), out = {};
        if (w >= WIDTHS[0] && w <= 12) out.w = w;
        if (h >= H_MIN && h <= H_MAX) out.h = h;
        if (out.w || out.h) size[id] = out;
      });
      return size;
    };
    // v9.71: a tile has one size in Analyses and another on the home (homeSize).
    return { order: mergeOrder(list(o.order), ids), hidden: list(o.hidden), pinned: list(o.pinned), size: sizes(o.size), homeSize: sizes(o.homeSize) };
  }

  // The pins a device starts with, after the ones already chosen there.
  const seedPins = (pinned, ids) => pinned.concat(HOME_DEFAULT.filter(id => ids.includes(id) && !pinned.includes(id)));

  // A width in px on a grid of `gridWidth` px: in twelfths, three at least.
  function snapWidth(px, gridWidth, gap) {
    const col = (Math.max(1, Number(gridWidth) || 1) + gap) / 12;
    return Math.max(WIDTHS[0], Math.min(12, Math.round((px + gap) / col)));
  }
  const snapHeight = px => Math.max(H_MIN, Math.min(H_MAX, Math.round((Number(px) || 0) / H_STEP) * H_STEP));
  // With the keyboard: one step narrower or wider, on the widths a bento likes.
  function stepWidth(w, dir) {
    if (dir > 0) return WIDTHS.find(x => x > w) || 12;
    return [...WIDTHS].reverse().find(x => x < w) || WIDTHS[0];
  }
  /* `id` one place earlier (-1) or later (1) in `list`, jumping over the ids
     of `skip` (the hidden tiles: moving past one would show nothing). The
     same list when there is nowhere to go. */
  function moveIn(list, id, dir, skip) {
    const i = list.indexOf(id);
    let j = i + dir;
    while (j >= 0 && j < list.length && (skip || []).includes(list[j])) j += dir;
    if (i < 0 || j < 0 || j >= list.length) return list;
    const out = list.filter(x => x !== id);
    out.splice(j, 0, id);
    return out;
  }

  // ---------- The layout of this device ----------

  let layout = null, ids = [], arranging = null;
  const tileOf = id => $('.an-tiles > .an-tile[data-tile="' + id + '"]');
  const titleOf = tile => { const h = tile.querySelector("h3"); return h ? h.textContent.trim() : tile.dataset.tile; };
  const isHome = grid => !!grid && grid.id === "home-pin-tiles";
  // The sizes chosen for the grid a tile stands in: the home has its own.
  const sizesOf = grid => (isHome(grid) ? layout.homeSize : layout.size);

  function ensure() {
    if (layout) return layout;
    // Read once, while every tile still stands in Analyses: the page's own order.
    ids = $$("#an-tiles > .an-tile").map(t => t.dataset.tile);
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; }
    layout = cleanLayout(raw, ids);
    // Nothing chosen here yet: a drawing hidden with the « Arranger » of v8.57 stays hidden.
    if (!raw) layout.hidden = UI.drawingOrder().filter(d => !d.visible && ids.includes(d.key)).map(d => d.key);
    if (!(raw && raw.seeded)) {
      const had = layout.pinned.slice();
      layout.pinned = seedPins(had, ids);
      layout.pinned.forEach(id => { if (!had.includes(id) && HOME_DEFAULT_SIZE[id] && !layout.homeSize[id]) layout.homeSize[id] = Object.assign({}, HOME_DEFAULT_SIZE[id]); });
    }
    layout.seeded = 1;
    return layout;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch (e) { /* kept for this visit */ } };

  const strip = root => root.querySelectorAll(".an-arr-el").forEach(el => el.remove());

  /* Every tile where it belongs: on the home, the pinned ones in the home's
     grid; anywhere else, all of them in Analyses, in the chosen order, with
     the chosen sizes, the hidden ones hidden. Only what is out of place
     moves. */
  function applyBento() {
    const grid = $("#an-tiles"), home = $("#home-pin-tiles");
    if (!grid) return;
    ensure();
    if (arranging && !arranging.closest(".screen.on")) setArranging(arranging, false);
    const pins = home && UI.nav.screenName === "dashboard" ? layout.pinned : [];
    const put = (parent, t, i) => {
      if (t.parentElement !== parent) {
        // A tile that changes grid arrives closed, without the tools of the grid it leaves.
        t.classList.remove("open");
        const b = t.querySelector(".an-tile-toggle");
        if (b) b.setAttribute("aria-expanded", "false");
        strip(t);
      }
      if (parent.children[i] !== t) parent.insertBefore(t, parent.children[i] || null);
    };
    let i = 0;
    layout.order.forEach(id => {
      const t = tileOf(id);
      if (!t) return;
      const s = (pins.includes(id) ? layout.homeSize : layout.size)[id] || {};
      if (s.w) t.dataset.chosenW = s.w; else delete t.dataset.chosenW;
      if (s.h) t.dataset.chosenH = s.h; else delete t.dataset.chosenH;
      t.classList.toggle("pinned", layout.pinned.includes(id));
      if (pins.includes(id)) return;
      put(grid, t, i++);
      t.hidden = layout.hidden.includes(id);
    });
    pins.forEach((id, k) => { const t = tileOf(id); if (t) { put(home, t, k); t.hidden = false; } });
  }

  // ---------- The home's pins ----------

  function renderHomePins(empty) {
    const box = $("#home-pins"), home = $("#home-pin-tiles");
    if (!box || !home) return;
    ensure();
    const pins = empty ? [] : layout.pinned;
    box.hidden = !pins.length;
    if (!pins.length) { if (arranging === home) setArranging(home, false); return; }
    applyBento();
    UI.renderTiles(pins);
    // The period these tiles follow is chosen in Analyses: said here, and one touch leads there.
    const period = $("#home-pins-period"), chosen = $('#an-period [data-period="' + UI.analyticsPeriod() + '"]');
    if (period) {
      period.hidden = !pins.some(id => { const t = tileOf(id); return t && t.hasAttribute("data-period-aware"); });
      period.textContent = chosen ? chosen.textContent : "";
    }
    UI.watchBento(home);
    UI.packBento(home);
    if (arranging === home) dress(home);
  }

  // ---------- Arranging ----------

  const svg = d => '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const ICON = {
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    prev: '<path d="m15 6-6 6 6 6"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
    pin: '<path d="M12 16v6"/><path d="M9 3h6l-1 6 3 4v3H7v-3l3-4z"/>',
    hide: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><path d="m4 4 16 16"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
    size: '<path d="M20 9 9 20"/><path d="M20 15l-5 5"/>',
    show: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  };
  const t = (key, vars) => I18N.t(key, vars);

  function toolsHtml(tile, grid) {
    const name = titleOf(tile);
    const b = (act, key) => '<button type="button" class="an-arr-b" data-arr="' + act + '" title="' + UI.titleAttr(t(key)) +
      '" aria-label="' + UI.titleAttr(t("arr_of", { action: t(key), name: name })) + '">' + svg(ICON[act]) + "</button>";
    return '<div class="an-arr an-arr-el" role="group" aria-label="' + UI.titleAttr(t("arr_of", { action: t("arr_start"), name: name })) + '">' +
      b("grip", "arr_grip") + b("prev", "arr_prev") + b("next", "arr_next") + b("pin", "arr_pin") +
      (isHome(grid) ? "" : b("hide", "arr_hide")) + b("reset", "arr_reset") + "</div>" +
      '<span class="an-arr-badge an-arr-el" aria-hidden="true"></span>' +
      '<button type="button" class="an-arr-size an-arr-el" data-arr="size" title="' + UI.titleAttr(t("arr_size")) +
      '" aria-label="' + UI.titleAttr(t("arr_of", { action: t("arr_size"), name: name })) + '">' + svg(ICON.size) + "</button>";
  }

  // What a tile's tools say of it: pinned or not, sized or not, and its size in figures.
  function paint(tile) {
    const id = tile.dataset.tile, s = sizesOf(tile.parentElement)[id] || {}, pinned = layout.pinned.includes(id);
    const pin = tile.querySelector('[data-arr="pin"]'), reset = tile.querySelector('[data-arr="reset"]'), badge = tile.querySelector(".an-arr-badge");
    if (pin) {
      const label = t(pinned ? "arr_unpin" : "arr_pin");
      pin.setAttribute("aria-pressed", String(pinned));
      pin.title = label;
      pin.setAttribute("aria-label", t("arr_of", { action: label, name: titleOf(tile) }));
    }
    if (reset) reset.hidden = !(s.w || s.h);
    // The width the grid really gave it (a tile alone on its row takes the row), the height when one was chosen.
    if (badge) badge.textContent = t("arr_badge", { w: Number(tile.dataset.placedW) || s.w || Number(tile.dataset.w) || 4, h: s.h ? t("arr_px", { h: s.h }) : t("arr_auto") });
  }

  function dress(grid) {
    [...grid.children].forEach(tile => {
      if (!tile.classList.contains("an-tile") || tile.hidden) return;
      if (!tile.querySelector(".an-arr")) tile.insertAdjacentHTML("beforeend", toolsHtml(tile, grid));
      paint(tile);
    });
  }

  // The two « Arranger » buttons, and the tray of the hidden tiles.
  function paintChrome() {
    [["#an-arrange", "#an-tiles"], ["#home-pins-arrange", "#home-pin-tiles"]].forEach(pair => {
      const b = $(pair[0]), on = !!arranging && arranging === $(pair[1]);
      if (!b) return;
      b.setAttribute("aria-pressed", String(on));
      b.textContent = t(on ? "arr_done" : "arr_start");
      b.classList.toggle("btn-primary", on);
    });
    const tray = $("#an-arr-tray");
    if (!tray) return;
    const on = !!arranging && !isHome(arranging);
    if (!on) { tray.hidden = true; tray.innerHTML = ""; return; }
    const hidden = layout.order.filter(id => layout.hidden.includes(id) && tileOf(id));
    const changed = hidden.length || Object.keys(layout.size).length || layout.order.join() !== ids.join();
    tray.innerHTML = (hidden.length ? '<span class="an-arr-label">' + t("arr_hidden") + "</span>" + hidden.map(id => {
      const name = titleOf(tileOf(id));
      return '<button type="button" class="an-arr-chip" data-arr-show="' + UI.titleAttr(id) + '" aria-label="' + UI.titleAttr(t("arr_show", { name: name })) + '">' +
        svg(ICON.show) + "<span>" + TOOLS.escapeHtml(name) + "</span></button>";
    }).join("") : (arranging.dataset.cols === "12" ? '<span class="an-arr-label">' + t("arr_hint") + "</span>" : "")) +
      (changed ? '<button type="button" class="btn btn-small an-arr-default" id="an-arr-default">' + t("arr_default") + "</button>" : "");
    // Two words on how, where a size can be chosen; nothing to say and nothing hidden: no tray.
    tray.hidden = !tray.innerHTML;
  }

  function setArranging(grid, on) {
    if (!grid) return;
    ensure();
    if (arranging && arranging !== grid) setArranging(arranging, false);
    arranging = on ? grid : null;
    if (on) { const open = grid.querySelector(".an-tile.open"); if (open) UI.toggleTile(open, false); }
    grid.classList.toggle("arranging", !!on);
    if (!on) strip(grid);
    paintChrome();
    UI.packBento(grid);
    if (on) dress(grid);
  }

  // The order read back from the grid, after a drag.
  function readOrder(grid) {
    const now = [...grid.children].filter(el => el.classList.contains("an-tile")).map(el => el.dataset.tile);
    if (isHome(grid)) layout.pinned = now; else layout.order = mergeOrder(now, ids);
  }

  // After a change of the layout: the tiles fly to their new places, the tools follow.
  function settle(grid, focus) {
    UI.flipTiles(() => applyBento(), grid);
    if (arranging === grid) dress(grid);
    paintChrome();
    if (focus) { const b = focus.tile.querySelector('[data-arr="' + focus.act + '"]'); if (b) b.focus(); }
  }

  function shift(tile, grid, dir, act) {
    const key = isHome(grid) ? "pinned" : "order";
    const next = moveIn(layout[key], tile.dataset.tile, dir, key === "order" ? layout.hidden : []);
    if (next === layout[key]) return;
    layout[key] = next;
    save();
    settle(grid, { tile: tile, act: act });
  }

  function togglePin(tile, grid) {
    const id = tile.dataset.tile, was = layout.pinned.includes(id);
    layout.pinned = was ? layout.pinned.filter(x => x !== id) : layout.pinned.concat(id);
    save();
    UI.toast(t(was ? "arr_unpinned_toast" : "arr_pinned_toast", { name: titleOf(tile) }));
    if (isHome(grid)) {
      // Off the home: the tile goes back to Analyses, the others close the gap.
      settle(grid);
      renderHomePins(false);
    } else {
      tile.classList.toggle("pinned", !was);
      paint(tile);
    }
  }

  function setHidden(id, hidden, grid) {
    layout.hidden = hidden ? layout.hidden.concat(id) : layout.hidden.filter(x => x !== id);
    save();
    settle(grid);
    // Shown again: drawn now (a hidden drawing was not computed, a hidden chart had no size).
    if (!hidden) { UI.renderTiles([id]); UI.packBento(grid); dress(grid); }
  }

  /* A size for a tile, live: the width only when it differs from the tile's
     own, the height only when one was asked. True when something changed. */
  function setSize(tile, grid, s) {
    const id = tile.dataset.tile, next = {};
    if (s.w && s.w !== Number(tile.dataset.w)) next.w = s.w;
    if (s.h) next.h = s.h;
    const sizes = sizesOf(grid);
    if (JSON.stringify(next) === JSON.stringify(sizes[id] || {})) return false;
    if (next.w || next.h) sizes[id] = next; else delete sizes[id];
    if (next.w) tile.dataset.chosenW = next.w; else delete tile.dataset.chosenW;
    if (next.h) tile.dataset.chosenH = next.h; else delete tile.dataset.chosenH;
    UI.packBento(grid);
    // Every tile: a neighbour may have widened or narrowed with it.
    dress(grid);
    return true;
  }

  function resetSize(tile, grid) {
    if (!sizesOf(grid)[tile.dataset.tile]) return;
    delete sizesOf(grid)[tile.dataset.tile];
    save();
    settle(grid, { tile: tile, act: "size" });
  }

  function resetAll(grid) {
    const back = layout.hidden.slice();
    layout = cleanLayout({ pinned: layout.pinned, homeSize: layout.homeSize }, ids);
    layout.seeded = 1;
    save();
    settle(grid);
    if (back.length) { UI.renderTiles(back); UI.packBento(grid); dress(grid); }
  }

  /* Dragging a tile by its handle: over another tile, it takes its place
     (before it when it came from after, after it otherwise) and the grid
     packs again. A swap is not undone until the pointer has left the tile it
     swapped with, or moved on: the tiles never flicker under a still hand. */
  function startMove(ev, tile, grid, grip) {
    if (ev.button) return;
    ev.preventDefault();
    try { grip.setPointerCapture(ev.pointerId); } catch (e) { /* the drag works without it */ }
    tile.classList.add("moving");
    let last = null, at = { x: ev.clientX, y: ev.clientY };
    const move = e => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const over = el && el.closest ? el.closest(".an-tile") : null;
      if (!over || over === tile || over.parentElement !== grid) { last = null; return; }
      if (over === last || Math.hypot(e.clientX - at.x, e.clientY - at.y) < 24) return;
      last = over;
      at = { x: e.clientX, y: e.clientY };
      const after = !!(tile.compareDocumentPosition(over) & 4);
      UI.flipTiles(() => grid.insertBefore(tile, after ? over.nextElementSibling : over), grid);
    };
    const end = () => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      tile.classList.remove("moving");
      readOrder(grid);
      save();
      paintChrome();
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  }

  /* Dragging a tile's corner: across, its width in columns; down, its
     height. A direction counts once the pointer has gone 12 px that way, so
     widening a tile does not freeze its height. */
  function startSize(ev, tile, grid, handle) {
    if (ev.button) return;
    ev.preventDefault();
    try { handle.setPointerCapture(ev.pointerId); } catch (e) { /* the drag works without it */ }
    const id = tile.dataset.tile, x0 = ev.clientX, y0 = ev.clientY;
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 18;
    let wide = false, tall = false;
    tile.classList.add("sizing");
    const move = e => {
      const r = tile.getBoundingClientRect(), s = Object.assign({ w: Number(tile.dataset.w) || 4 }, sizesOf(grid)[id]);
      wide = wide || Math.abs(e.clientX - x0) >= 12;
      tall = tall || Math.abs(e.clientY - y0) >= 12;
      if (wide) s.w = snapWidth(e.clientX - r.left, grid.clientWidth, gap);
      if (tall) s.h = snapHeight(e.clientY - r.top);
      setSize(tile, grid, s);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      tile.classList.remove("sizing");
      save();
      paintChrome();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  // ---------- Wiring ----------

  function wireGrid(grid) {
    grid.addEventListener("pointerdown", ev => {
      const b = ev.target.closest("[data-arr]");
      if (!b || arranging !== grid) return;
      if (b.dataset.arr === "grip") startMove(ev, b.closest(".an-tile"), grid, b);
      else if (b.dataset.arr === "size") startSize(ev, b.closest(".an-tile"), grid, b);
    });
    grid.addEventListener("click", ev => {
      const b = ev.target.closest("[data-arr]");
      if (!b || arranging !== grid) return;
      const tile = b.closest(".an-tile"), act = b.dataset.arr;
      if (act === "prev") shift(tile, grid, -1, act);
      else if (act === "next") shift(tile, grid, 1, act);
      else if (act === "pin") togglePin(tile, grid);
      else if (act === "hide") setHidden(tile.dataset.tile, true, grid);
      else if (act === "reset") resetSize(tile, grid);
    });
    // The corner, twice: back to the tile's own size.
    grid.addEventListener("dblclick", ev => {
      const b = ev.target.closest('[data-arr="size"]');
      if (b && arranging === grid) resetSize(b.closest(".an-tile"), grid);
    });
    // With the keyboard: the handle's arrows move the tile, the corner's arrows size it.
    grid.addEventListener("keydown", ev => {
      const b = ev.target.closest ? ev.target.closest("[data-arr]") : null;
      if (!b || arranging !== grid) return;
      const tile = b.closest(".an-tile"), k = ev.key;
      if (b.dataset.arr === "grip") {
        const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[k];
        if (!dir) return;
        ev.preventDefault();
        shift(tile, grid, dir, "grip");
      } else if (b.dataset.arr === "size") {
        const s = Object.assign({ w: Number(tile.dataset.w) || 4 }, sizesOf(grid)[tile.dataset.tile]);
        if (k === "ArrowRight") s.w = stepWidth(s.w, 1);
        else if (k === "ArrowLeft") s.w = stepWidth(s.w, -1);
        else if (k === "ArrowDown") s.h = snapHeight((s.h || tile.offsetHeight) + H_STEP);
        else if (k === "ArrowUp") s.h = snapHeight((s.h || tile.offsetHeight) - H_STEP);
        else return;
        ev.preventDefault();
        if (setSize(tile, grid, s)) { save(); paintChrome(); }
      }
    });
  }

  function wireArrange() {
    const grid = $("#an-tiles"), home = $("#home-pin-tiles");
    if (!grid) return;
    [grid, home].filter(Boolean).forEach(wireGrid);
    const start = $("#an-arrange"), startHome = $("#home-pins-arrange"), tray = $("#an-arr-tray");
    if (start) start.addEventListener("click", () => setArranging(grid, arranging !== grid));
    if (startHome && home) startHome.addEventListener("click", () => setArranging(home, arranging !== home));
    if (tray) tray.addEventListener("click", ev => {
      const show = ev.target.closest("[data-arr-show]");
      if (show) { setHidden(show.dataset.arrShow, false, grid); return; }
      if (ev.target.closest("#an-arr-default")) resetAll(grid);
    });
    document.addEventListener("keydown", ev => {
      if (ev.key !== "Escape" || !arranging || document.querySelector("dialog[open]")) return;
      setArranging(arranging, false);
    });
    // The words of the tools follow the language.
    I18N.subscribe(() => {
      if (arranging) { strip(arranging); dress(arranging); }
      paintChrome();
    });
    paintChrome();
  }

  Object.assign(UI, {
    arrangeOrder: mergeOrder, arrangeLayout: cleanLayout, arrangeSnapWidth: snapWidth, arrangeSnapHeight: snapHeight,
    arrangeStepWidth: stepWidth, arrangeMove: moveIn, arrangeSeed: seedPins,
    applyBento, renderHomePins, wireArrange,
  });
})();
