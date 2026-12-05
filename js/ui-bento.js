/* v9.69: THE BENTO GRID OF THE ANALYSES PAGE.
 *
 * Chris: « le layout de toute la page analyse revu pour pas qu'il y ait de
 * gaps bizarres comme maintenant ». Until v9.68 the page was a grid of eight
 * tiles, then three cards and a card of seven drawings: a tile alone on its
 * row left half of it empty, the last drawing sat alone under the others.
 *
 * Now every block of the page is a tile of ONE grid of twelve columns (six
 * on a medium page, one on a phone), and this file places them:
 *
 *   - bentoPlace (pure) sets each tile at the lowest spot it fits, the
 *     leftmost on a tie, like a skyline. When a wide tile would leave a hole
 *     under it, a later tile that fits in the hole comes first, or the tile
 *     beside the hole widens over it (as does a tile beside a strip too
 *     narrow for any tile still to come); what is still open is taken by the
 *     tile above the hole, which grows down to its neighbours' foot. Two
 *     tiles that start level and end almost level end level, and the last
 *     tile of a column runs down to the foot of the grid unless it would
 *     more than double.
 *   - packBento measures every tile at its width, asks bentoPlace, measures
 *     again the tiles the placement widened, and writes
 *     the result as explicit grid lines over thin rows (ROW px): the grid
 *     itself draws it, nothing is positioned by hand.
 *   - watchBento packs again whenever a tile changes size.
 *
 * The widths are in twelfths (data-w on the tile). */
"use strict";

(() => {

  const ROW = 4, COLS = 12, MIN_W = 3;
  // A later tile fills a hole when it ends at most TOL rows past the hole's foot.
  const TOL = 14;

  // How many thin rows a tile of `height` px takes, the gap under it included.
  function bentoSpan(height, gap) {
    return Math.max(1, Math.ceil((Math.max(0, Number(height) || 0) + Math.max(0, Number(gap) || 0)) / ROW));
  }

  /* A width in twelfths, on a grid of `cols` columns: as it is on twelve,
     a half or the whole on six, the whole on one. */
  function bentoWidth(w, cols) {
    const n = Math.max(MIN_W, Math.min(COLS, Math.round(Number(w) || 4)));
    if (cols >= COLS) return n;
    if (cols >= 6) return n >= 7 ? 6 : 3;
    return Math.max(1, cols);
  }

  /* THE PLACEMENT (pure). `items`: { id, w, h, fixed } in their order, w in
     columns and h in rows. Returns { tiles: [{ id, x, y, w, h }], rows }. A
     `fixed` tile (its height was chosen) never grows. */
  function bentoPlace(items, cols, tol) {
    const n = Math.max(1, Number(cols) || 1), slack = tol === undefined ? TOL : tol;
    const heights = new Array(n).fill(0), tops = new Array(n).fill(null), out = [];
    const queue = items.map(it => ({ id: it.id, w: Math.max(1, Math.min(n, Number(it.w) || 1)), h: Math.max(1, Math.round(Number(it.h) || 1)), fixed: !!it.fixed }));
    const spot = t => {
      let best = null;
      for (let x = 0; x + t.w <= n; x++) {
        let y = 0;
        for (let c = x; c < x + t.w; c++) y = Math.max(y, heights[c]);
        if (!best || y < best.y) best = { x: x, y: y };
      }
      return best;
    };
    const holes = (t, p) => { let s = 0; for (let c = p.x; c < p.x + t.w; c++) s += p.y - heights[c]; return s; };
    // The top tile of a column can grow when nothing stands on any part of it.
    const free = top => { for (let k = top.x; k < top.x + top.w; k++) if (tops[k] !== top) return false; return true; };
    const grow = (top, to) => {
      top.h = to - top.y;
      for (let k = top.x; k < top.x + top.w; k++) heights[k] = to;
    };
    const put = (t, p) => {
      const tile = { id: t.id, x: p.x, y: p.y, w: t.w, h: t.h, fixed: t.fixed };
      for (let c = p.x; c < p.x + t.w; c++) {
        const top = tops[c];
        if (heights[c] < p.y && top && !top.fixed && free(top)) grow(top, p.y);
      }
      for (let c = p.x; c < p.x + t.w; c++) { heights[c] = p.y + t.h; tops[c] = tile; }
      out.push(tile);
      // A row: two tiles that start level and end almost level end level.
      [...new Set(tops)].forEach(o => {
        if (!o || o === tile || o.y !== tile.y) return;
        const a = o.y + o.h, b = tile.y + tile.h;
        if (a === b || Math.abs(a - b) > slack) return;
        const short = a < b ? o : tile;
        if (!short.fixed && free(short)) grow(short, Math.max(a, b));
      });
    };
    /* Nothing fits in the hole: the tile beside it, when it starts at the
       hole's floor, widens over it (a tile alone on its row takes the row). */
    const widen = (t, p) => {
      for (let c = p.x; c < p.x + t.w; c++) {
        if (heights[c] >= p.y) continue;
        let end = c;
        while (end + 1 < p.x + t.w && heights[end + 1] === heights[c]) end++;
        const floor = heights[c], sides = [c > 0 ? tops[c - 1] : null, end < n - 1 ? tops[end + 1] : null];
        const side = sides.find(o => o && !o.fixed && o.y === floor && o.y + o.h <= p.y && free(o));
        if (side) {
          side.x = Math.min(side.x, c);
          side.w += end - c + 1;
          for (let k = c; k <= end; k++) { heights[k] = side.y + side.h; tops[k] = side; }
        }
        c = end;
      }
    };
    /* A strip right of the tile about to be set, too narrow for any tile
       still to come (a tile resized to six beside one of four leaves two
       columns; a hidden tile leaves its place): the tile takes it, or the
       strip would stay empty. */
    const stretch = (t, p) => {
      if (t.fixed) return;
      let end = p.x + t.w;
      while (end < n && heights[end] <= p.y) end++;
      const run = end - (p.x + t.w);
      if (run > 0 && !queue.some(u => u.w <= run)) t.w += run;
    };
    while (queue.length) {
      const t = queue[0], p = spot(t);
      if (holes(t, p) > 0) {
        const i = queue.findIndex((u, k) => {
          if (!k) return false;
          const q = spot(u);
          return q.y < p.y && q.x >= p.x && q.x + u.w <= p.x + t.w && q.y + u.h <= p.y + slack;
        });
        if (i > 0) { const u = queue.splice(i, 1)[0], q = spot(u); stretch(u, q); put(u, q); continue; }
        widen(t, p);
      }
      queue.shift();
      stretch(t, p);
      put(t, p);
    }
    // The last row: a tile with nothing beside it, down to the foot, takes the room.
    [...new Set(tops)].forEach(top => {
      if (!top || top.fixed || !free(top)) return;
      // The tile above a column taken runs down to it first: no gap is left between them.
      const take = c => {
        const above = tops[c];
        if (above && above !== top && heights[c] < top.y && !above.fixed && free(above)) grow(above, top.y);
        heights[c] = top.y + top.h; tops[c] = top; top.w++;
      };
      while (top.x + top.w < n && heights[top.x + top.w] <= top.y) take(top.x + top.w);
      while (top.x > 0 && heights[top.x - 1] <= top.y) { take(top.x - 1); top.x--; }
    });
    // The foot: a column that ends a little short runs down to the lowest one.
    const rows = Math.max(0, ...heights);
    [...new Set(tops)].forEach(top => {
      if (!top || top.fixed || !free(top)) return;
      const short = rows - (top.y + top.h);
      if (short > 0 && short <= Math.max(slack, top.h)) grow(top, rows);
    });
    return { tiles: out.map(t => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h })), rows: rows };
  }

  // ---------- The grid, drawn ----------

  const tilesOf = grid => [...grid.children].filter(el => el.classList && el.classList.contains("an-tile") && !el.hidden);
  const colsOf = grid => Math.max(1, parseInt(getComputedStyle(grid).getPropertyValue("--cols"), 10) || COLS);
  // What a tile asks for: its width in twelfths (the one chosen on this device, or its own), and a height in px when one was chosen.
  const askedWidth = tile => Number(tile.dataset.chosenW) || Number(tile.dataset.w) || 4;
  const askedHeight = tile => Number(tile.dataset.chosenH) || 0;

  /* Measure, place, write. Each tile is first set at its width with no
     height of its own, so its content says how tall it is; then it gets its
     lines, and the height of its area as a minimum: a tile that grew to fill
     a hole is a taller card, never a card with a gap under it. An open tile
     takes the whole width; a chosen height holds only on the twelve columns
     it was chosen on. */
  function packBento(grid) {
    if (!grid || typeof getComputedStyle !== "function" || !grid.offsetWidth) return null;
    const tiles = tilesOf(grid);
    const cols = colsOf(grid);
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 18;
    grid.classList.add("packed");
    // What the styles and the arranging mode read: a size is chosen on twelve columns only.
    grid.dataset.cols = cols;
    const asked = tiles.map(t => {
      const open = t.classList.contains("open");
      const w = open ? cols : bentoWidth(askedWidth(t), cols);
      const h = !open && cols >= COLS ? askedHeight(t) : 0;
      t.style.gridColumn = "span " + w;
      t.style.gridRow = "auto";
      t.style.minHeight = "";
      t.style.height = h ? h + "px" : "";
      t.classList.toggle("sized", !!h);
      return { w: w, fixed: !!h };
    });
    // One reading of every height, after every write.
    const items = tiles.map((t, i) => ({ id: i, w: asked[i].w, h: bentoSpan(t.offsetHeight, gap), fixed: asked[i].fixed }));
    let placed = bentoPlace(items, cols);
    /* A tile the placement widened (over a hole, a strip, the last row) was
       measured too narrow: its content sits lower at its real width. It is
       measured again there, and the tiles are placed once more. */
    const widened = placed.tiles.filter(p => p.w !== items[p.id].w);
    if (widened.length) {
      widened.forEach(p => { tiles[p.id].style.gridColumn = "span " + p.w; items[p.id].w = p.w; });
      widened.forEach(p => { items[p.id].h = bentoSpan(tiles[p.id].offsetHeight, gap); });
      placed = bentoPlace(items, cols);
    }
    placed.tiles.forEach(p => {
      const t = tiles[p.id];
      // The width it really has, for the arranging mode's figure.
      t.dataset.placedW = p.w;
      t.style.gridColumn = (p.x + 1) + " / span " + p.w;
      t.style.gridRow = (p.y + 1) + " / span " + p.h;
      if (!asked[p.id].fixed) t.style.minHeight = (p.h * ROW - gap) + "px";
    });
    return placed;
  }

  /* Packed again whenever a tile changes size (its content, the page's
     width, the screen showing). A pack that changes nothing leaves every
     tile at its size, so it never loops. One observer for every grid
     (v9.70): a tile pinned to the home moves from one grid to the other, and
     it is the grid it stands in that is packed. Calling this again after
     tiles moved is how the new ones are watched. */
  let observer = null;
  function watchBento(grid) {
    if (!grid || typeof ResizeObserver !== "function") return;
    // At once, not on the next frame: the observer runs before the paint, so no frame shows the tiles unplaced.
    if (!observer) observer = new ResizeObserver(entries => {
      const grids = new Set();
      entries.forEach(en => {
        const el = en.target, g = el.classList.contains("an-tiles") ? el : el.parentElement;
        if (g && g.classList && g.classList.contains("an-tiles")) grids.add(g);
      });
      grids.forEach(g => packBento(g));
    });
    observer.observe(grid);
    [...grid.children].forEach(el => { if (el.classList.contains("an-tile")) observer.observe(el); });
  }

  Object.assign(UI, { bentoSpan, bentoWidth, bentoPlace, packBento, watchBento, BENTO_COLS: COLS });
})();
