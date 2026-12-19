/* Home layout "Dashboard": two rows of Home widgets picked in the package settings. Each row is one
 * extra wide place, a wide and a small place, or three small places. Holding the knob opens a menu
 * overlay with the five main-menu entries.
 * ES5 for the Opera 12 (Presto) HMI browser. No animation but the swipe: a knob step restyles two cards.
 *
 * The settings come from `ui/settings.js`, rendered by the Store from `ui/settings.js.tpl`. The
 * file is loaded again on every mount and every Home event, so a change applied in the Store shows
 * on the next return to Home. Several widgets picked for one place flip by a swipe; a place with
 * nothing available is not drawn and the focus skips it.
 */
(function () {
  var KEY = "cmu-re-home-dashboard/dashboard";
  var HOLD_MS = 700, OPEN_MS = 250, FLIP_MS = 250, TAP_PX = 10, SWIPE_PX = 60;
  // rows below the skin's status icons, in the 800 x 452 layout root (screen y 32)
  var ROW_Y = [34, 238], ROW_H = 190, WT = 9, WH = 170;
  // [left, width, shape] of each place of a row, per row mode
  var MODES = {
    "xwide": [[19, 760, "xwide"]],
    "wide-small": [[19, 489, "wide"], [522, 257, "small"]],
    "three-small": [[19, 244, "small"], [277, 244, "small"], [535, 244, "small"]]
  };
  var WIDTH = { xwide: 760, wide: 400, small: 200 };   // nominal widget widths
  var PLACES = "abc";

  // Tabler Icons (MIT), outline paths
  var ICONS = {
    navigation: '<path d="M12 18.5l-3 -1.5l-6 3v-13l6 -3l6 3l6 -3v7.5"/><path d="M9 4v13"/><path d="M15 7v5.5"/>' +
      '<path d="M21.121 20.121a3 3 0 1 0 -4.242 0c.418 .419 1.125 1.045 2.121 1.879c1.051 -.89 1.759 -1.516 2.121 -1.879z"/><path d="M19 18v.01"/>',
    entertainment: '<path d="M3 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/><path d="M13 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>' +
      '<path d="M9 17v-13h10v13"/><path d="M9 8h10"/>',
    communication: '<path d="M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"/>',
    applications: '<path d="M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/>' +
      '<path d="M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/>' +
      '<path d="M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M14 7l6 0"/><path d="M17 4l0 6"/>',
    settings: '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37' +
      'a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37' +
      'a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37' +
      'a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37' +
      'c1 .608 2.296 .07 2.572 -1.065z"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>'
  };
  function svg(id, size) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[id] || "") + "</svg>";
  }
  function el(parent, css) {
    var e = document.createElement("div");
    e.style.cssText = css;
    parent.appendChild(e);
    return e;
  }
  function wrap(i, n) { return ((i % n) + n) % n; }

  var tf = 0, mf = 0;   // focused place and menu item, kept across mounts
  var view = null;
  var loads = 0;        // cache-busting counter for the settings script

  // ---- settings ----

  function keys(s) { return typeof s === "string" && s ? s.split(",") : []; }
  function read(o) {
    var s = {}, r, p, k;
    o = o || {};
    for (r = 1; r <= 2; r++) {
      k = o["row" + r];
      s["row" + r] = typeof k === "string" && MODES.hasOwnProperty(k) ? k : "wide-small";
      for (p = 0; p < PLACES.length; p++) s["row" + r + PLACES.charAt(p)] = keys(o["row" + r + PLACES.charAt(p)]);
    }
    return s;
  }
  var settings = read(null);
  window.RevisedDashboardSettings = function (o) {
    settings = read(o);
    if (view) syncWidgets(view);
  };
  // a new script element per load: Opera reads the file again for a new query
  function loadSettings(v) {
    if (v.script && v.script.parentNode) v.script.parentNode.removeChild(v.script);
    v.script = document.createElement("script");
    v.script.src = v.ctx.assets + "settings.js?" + (++loads);
    v.root.appendChild(v.script);
  }

  // ---- focus and menu ----

  function drawn(v, i) { return i >= 0 && i < v.places.length && v.places[i].cur >= 0; }
  function frame(e, on, pal) {
    e.style.borderColor = on ? pal.focus : e.dbIdle;
    e.style.boxShadow = on ? "0 0 14px 2px " + pal.glow : "none";
  }
  function paint(v) {
    var i;
    for (i = 0; i < v.places.length; i++) frame(v.places[i].box, !v.menuOpen && i === tf, v.pal);
    for (i = 0; i < v.items.length; i++) {
      frame(v.items[i], i === mf, v.pal);
      v.items[i].style.color = i === mf ? "#FFFFFF" : "#DDDDDD";
    }
    v.menu.style.display = v.menuOpen ? "block" : "none";
    v.menuName.textContent = v.ctx.coins[mf].label;
  }
  function setMenu(open) { view.menuOpen = open; paint(view); }
  function setFocus(v, i) { if (i >= 0) { tf = i; paint(v); } }
  // the next drawn place after the focused one in direction dir, over all places (wraps), or -1
  function step(v, dir) {
    for (var k = 1; k <= v.places.length; k++) {
      var j = wrap(tf + dir * k, v.places.length);
      if (drawn(v, j)) return j;
    }
    return -1;
  }
  // the focused place went away: the next drawn one takes the focus
  function refocus(v) { if (!drawn(v, tf)) setFocus(v, step(v, 1)); }
  function inRow(v, row) {
    var out = [];
    for (var i = 0; i < v.places.length; i++) if (v.places[i].row === row && drawn(v, i)) out.push(i);
    return out;
  }
  function tilt(v, dir) {
    var p = v.places[tf], list = p ? inRow(v, p.row) : [], at = list.indexOf(tf);
    if (at >= 0) setFocus(v, list[wrap(at + dir, list.length)]);
  }
  // up or down: the drawn place of the other row nearest to the focused one; false when there is none
  function vertical(v, row) {
    var p = v.places[tf], list = inRow(v, row), best = -1, bd = 0, c, d, q, i;
    if (!drawn(v, tf) || p.row === row) return false;
    c = p.geo[0] + p.geo[1] / 2;
    for (i = 0; i < list.length; i++) {
      q = v.places[list[i]];
      d = Math.abs(q.geo[0] + q.geo[1] / 2 - c);
      if (best < 0 || d < bd) { best = list[i]; bd = d; }
    }
    if (best < 0) return false;
    setFocus(v, best);
    return true;
  }

  // ---- places ----

  // the picked widgets each place can show: installed, with the place's shape, in the picked order;
  // a key picked in two places goes to the first only
  function plan(v) {
    var used = {}, out = [], r, i, j, mode, geo, list, have, src, picked;
    for (r = 0; r < 2; r++) {
      mode = MODES[settings["row" + (r + 1)]];
      for (i = 0; i < mode.length; i++) {
        geo = mode[i];
        list = v.ctx.widgets(geo[2]);
        have = {};
        for (j = 0; j < list.length; j++) have[list[j].key] = true;
        src = settings["row" + (r + 1) + PLACES.charAt(i)];
        picked = [];
        for (j = 0; j < src.length; j++) if (have[src[j]] && !used[src[j]]) { used[src[j]] = true; picked.push(src[j]); }
        out.push({ row: r, geo: geo, keys: picked });
      }
    }
    return out;
  }
  function dropPlaces(v) {
    for (var i = 0; i < v.places.length; i++) {
      var s = v.places[i];
      clearTimeout(s.flipT);
      for (var j = 0; j < s.ws.length; j++) {
        if (j === s.cur) s.ws[j].handle.hide();
        s.ws[j].handle.unmount();
      }
      v.cards.removeChild(s.box);
    }
    v.places = [];
  }
  // a widget that throws makes the host fire "home" from inside the build: finish it, then build again
  function syncWidgets(v) {
    if (v.syncing) { v.again = true; return; }
    v.syncing = true;
    try {
      do { v.again = false; build(v); } while (v.again && view === v);
    } finally { v.syncing = false; }
  }
  function build(v) {
    var p = plan(v), sig = settings.row1 + "|" + settings.row2, i, j, geo, s, w, ww;
    for (i = 0; i < p.length; i++) sig += "|" + p[i].keys.join(",");
    if (sig === v.sig) return;
    dropPlaces(v);
    v.sig = sig;
    for (i = 0; i < p.length; i++) {
      geo = p[i].geo;
      ww = WIDTH[geo[2]];
      s = { row: p[i].row, geo: geo, ws: [], cur: -1, flipT: null, out: null };
      s.box = el(v.cards, "position:absolute; left:" + geo[0] + "px; top:" + ROW_Y[s.row] + "px; width:" + (geo[1] - 2) + "px; height:" +
        (ROW_H - 2) + "px; background:#18181C; border:1px solid #2A2A2F; border-radius:14px; overflow:hidden; display:none");
      s.box.dbTile = i;
      s.box.dbIdle = "#2A2A2F";
      // the widget draws at its nominal size, centred in the card
      s.area = el(s.box, "position:absolute; left:" + Math.floor((geo[1] - 2 - ww) / 2) + "px; top:" + WT + "px; width:" + ww +
        "px; height:" + WH + "px; overflow:hidden");
      s.dots = el(s.box, "position:absolute; left:0px; top:" + (WT + WH + 2) + "px; width:" + (geo[1] - 2) +
        "px; height:6px; text-align:center; font-size:0px");
      s.box.dbDots = s.dots;
      for (j = 0; j < p[i].keys.length; j++) {
        w = bindWidget(v, s, p[i].keys[j]);
        if (w) s.ws.push(w);
      }
      if (s.ws.length > 1) for (j = 0; j < s.ws.length; j++) el(s.dots, "display:inline-block; width:6px; height:6px; margin:0px 4px; border-radius:3px; background:#444444");
      v.places.push(s);
    }
    for (i = 0; i < v.places.length; i++) showAt(v, v.places[i], next(v.places[i], -1, 1));
    refocus(v);
    paint(v);
  }
  function bindWidget(v, s, key) {
    var ww = WIDTH[s.geo[2]];
    var e = el(s.area, "position:absolute; left:0px; top:0px; width:" + ww + "px; height:" + WH + "px; display:none");
    var handle = v.ctx.mountWidget(key, e, s.geo[2]);
    if (!handle) { s.area.removeChild(e); return null; }
    var w = { key: key, el: e, handle: handle, avail: !!handle.available() };
    handle.onAvailable(function (on) {
      w.avail = !!on;
      if (view !== v) return;
      var idx = s.ws.indexOf(w);
      if (idx < 0) return;
      if (!on && idx === s.cur) showAt(v, s, next(s, idx, 1));
      else if (on && s.cur < 0) showAt(v, s, idx);
      else return;
      refocus(v);
      paint(v);
    });
    return w;
  }
  // the next available widget of place s after index `from` in direction dir (wraps), or -1
  function next(s, from, dir) {
    for (var k = 1; k <= s.ws.length; k++) {
      var j = wrap(from + dir * k, s.ws.length);
      if (s.ws[j].avail) return j;
    }
    return -1;
  }
  function settleFlip(s) {
    clearTimeout(s.flipT);
    s.flipT = null;
    if (s.out) { s.out.el.style.display = "none"; s.out.el.style.OTransition = ""; s.out.el.style.left = "0px"; s.out = null; }
  }
  function paintDots(v, s) {
    var d = s.dots.children;
    for (var i = 0; i < d.length; i++) d[i].style.background = i === s.cur ? v.pal.focus : "#444444";
  }
  // show widget i of place s at once (-1: none, the card is not drawn)
  function showAt(v, s, i) {
    settleFlip(s);
    if (i !== s.cur) {
      if (s.cur >= 0) { s.ws[s.cur].handle.hide(); s.ws[s.cur].el.style.display = "none"; }
      s.cur = i;
      if (i >= 0) { s.ws[i].el.style.left = "0px"; s.ws[i].el.style.display = "block"; s.ws[i].handle.show(); }
    }
    s.box.style.display = i >= 0 ? "block" : "none";
    paintDots(v, s);
  }
  // swipe: the visible widget slides out, the next available one slides in from the other side
  function flip(v, s, dir) {
    var i = s.cur < 0 ? -1 : next(s, s.cur, dir), from, to, wd = WIDTH[s.geo[2]] + "px";
    if (i < 0 || i === s.cur) return;
    settleFlip(s);
    from = s.ws[s.cur]; to = s.ws[i];
    from.handle.hide();
    to.el.style.OTransition = "";
    to.el.style.left = (dir > 0 ? "" : "-") + wd;
    to.el.style.display = "block";
    var force = to.el.offsetWidth;   // the start position applies before the transition
    to.el.style.OTransition = from.el.style.OTransition = "left " + FLIP_MS + "ms ease-out";
    to.el.style.left = "0px";
    from.el.style.left = (dir > 0 ? "-" : "") + wd;
    to.handle.show();
    s.cur = i;
    s.out = from;
    s.flipT = setTimeout(function () { settleFlip(s); }, FLIP_MS);
    paintDots(v, s);
    return force;
  }

  // ---- press and touch ----

  function pressPlace(i) {
    var s = view.places[i];
    if (s && s.cur >= 0) s.ws[s.cur].handle.press();
  }
  function openItem(j) {
    setMenu(false);
    view.ctx.coins[j].open();
  }

  // hold: a press held for HOLD_MS toggles the menu; its release is then ignored
  function holdStart(v) {
    clearTimeout(v.holdT);
    v.held = false;
    v.holdT = setTimeout(function () { v.held = true; setMenu(!v.menuOpen); }, HOLD_MS);
  }
  function holdEnd(v) { clearTimeout(v.holdT); var h = v.held; v.held = false; return h; }

  // a tap on another card focuses it first, so the highlight shows, then presses it
  function later(v, fn) {
    clearTimeout(v.openT);
    v.openT = setTimeout(function () { if (view === v) fn(); }, OPEN_MS);
  }

  function hit(v, e) {
    for (var n = e; n && n !== v.root; n = n.parentNode) {
      if (n.dbTile !== undefined) return { tile: n.dbTile };
      if (n.dbItem !== undefined) return { item: n.dbItem };
    }
    return {};
  }

  RevisedHMI.layout(KEY, {
    mount: function (ctx) {
      var v = { ctx: ctx, pal: ctx.palette || { focus: "#FFFFFF", glow: "#808080" }, places: [], items: [], menuOpen: false, sig: null };
      v.root = el(ctx.root, "position:absolute; left:0px; top:0px; width:800px; height:452px; overflow:hidden; font-family:sans-serif");
      v.cards = el(v.root, "position:absolute; left:0px; top:0px; width:800px; height:452px");
      v.menu = el(v.root, "position:absolute; left:0px; top:0px; width:800px; height:452px; display:none; background:rgba(5,5,7,0.92)");
      el(v.menu, "position:absolute; left:0px; top:74px; width:800px; text-align:center; color:#888888; font-size:15px").textContent = "Menu";
      for (var i = 0; i < ctx.coins.length; i++) {
        var it = el(v.menu, "position:absolute; left:" + (61 + i * 141) + "px; top:144px; width:111px; height:111px; background:#1C1C20; " +
          "border:1px solid #333333; border-radius:14px; text-align:center; line-height:0px; color:#DDDDDD");
        it.dbItem = i;
        it.dbIdle = "#333333";
        el(it, "position:absolute; left:32px; top:32px").innerHTML = svg(ctx.coins[i].id, 47);
        v.items.push(it);
      }
      v.menuName = el(v.menu, "position:absolute; left:0px; top:286px; width:800px; text-align:center; color:#FFFFFF; font-size:21px");
      view = v;
      syncWidgets(v);
      paint(v);
      v.onDown = function (e) {
        clearTimeout(v.openT);
        v.down = hit(v, e.target);
        v.gesture = !v.menuOpen && drawn(v, v.down.tile) ? { slot: v.places[v.down.tile], x0: e.clientX || 0, moved: false, flipped: false } : null;
        holdStart(v);
      };
      v.onMove = function (e) {
        var g = v.gesture, dx;
        if (!g || v.menuOpen) return;   // a hold opened the menu: the card behind it stays put
        dx = (e.clientX || 0) - g.x0;
        if (Math.abs(dx) >= TAP_PX && !g.moved) { g.moved = true; clearTimeout(v.holdT); }
        if (!g.flipped && Math.abs(dx) >= SWIPE_PX) { g.flipped = true; flip(v, g.slot, dx < 0 ? 1 : -1); }
      };
      v.onUp = function (e) {
        var g = v.gesture;
        v.gesture = null;
        if (holdEnd(v)) return;
        var h = hit(v, e.target), d = v.down || {};
        v.down = null;
        if (g && g.moved) return;
        if (v.menuOpen) {
          if (h.item === undefined) { if (d.item === undefined) setMenu(false); return; }
          if (h.item !== d.item) return;
          if (h.item === mf) { openItem(mf); return; }
          mf = h.item; paint(v);
          later(v, function () { openItem(h.item); });
        } else if (h.tile !== undefined && h.tile === d.tile) {
          if (h.tile === tf) { pressPlace(tf); return; }
          setFocus(v, h.tile);
          later(v, function () { pressPlace(h.tile); });
        }
      };
      v.root.addEventListener("mousedown", v.onDown, false);
      v.root.addEventListener("mousemove", v.onMove, false);
      v.root.addEventListener("mouseup", v.onUp, false);
      loadSettings(v);
    },
    key: function (ev) {
      var v = view;
      if (!v) return false;
      clearTimeout(v.openT); // the focus may move: a tap's pending open is dropped
      if (ev === "selectStart") { holdStart(v); return true; }
      if (ev === "select") {
        if (!holdEnd(v)) { if (v.menuOpen) openItem(mf); else pressPlace(tf); }
        return true;
      }
      if (v.menuOpen) {
        switch (ev) {
          case "cw": case "rightStart": mf = (mf + 1) % 5; paint(v); return true;
          case "ccw": case "leftStart": mf = (mf + 4) % 5; paint(v); return true;
          case "goBack": setMenu(false); return true;
          case "lostFocus": setMenu(false); return false;
          default: return true;   // the menu is modal
        }
      }
      switch (ev) {
        case "cw": setFocus(v, step(v, 1)); return true;
        case "ccw": setFocus(v, step(v, -1)); return true;
        case "rightStart": tilt(v, 1); return true;
        case "leftStart": tilt(v, -1); return true;
        case "downStart": vertical(v, 1); return true;
        case "upStart": return vertical(v, 0);
        case "left": case "right": case "down": case "up": return true;
        default: return false;
      }
    },
    unmount: function () {
      var v = view;
      view = null;
      if (!v) return;
      clearTimeout(v.holdT);
      clearTimeout(v.openT);
      dropPlaces(v);
      v.root.removeEventListener("mousedown", v.onDown, false);
      v.root.removeEventListener("mousemove", v.onMove, false);
      v.root.removeEventListener("mouseup", v.onUp, false);
      if (v.root.parentNode) v.root.parentNode.removeChild(v.root);
    }
  });

  // widgets register after their scripts load, and the Store may have applied new settings
  RevisedHMI.on("home", function () { if (view) { syncWidgets(view); loadSettings(view); } });
})();
