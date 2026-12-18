/* Home layout "Dashboard": four live tiles (Navigation, Today, Now playing, Phone). Holding the
 * knob opens a menu overlay with the five main-menu entries.
 * ES5 for the Opera 12 (Presto) HMI browser. No animation: a knob step restyles two tiles.
 */
(function () {
  var KEY = "cmu-re-home-dashboard/dashboard";
  var HOLD_MS = 700, CLOCK_MS = 10000, OPEN_MS = 250;
  // the demo's 680 px screen scaled to 800 in x; in y the rows sit below the skin's status icons
  // (as the grid layout), in the 800 x 452 layout root (screen y 32)
  var TILES = [
    { coin: "navigation", shape: "wide", x: 19, y: 34, w: 489, h: 190 },
    { today: true, x: 522, y: 34, w: 259, h: 190 },
    { coin: "entertainment", shape: "wide", x: 19, y: 238, w: 489, h: 190 },
    { coin: "communication", shape: "small", x: 522, y: 238, w: 259, h: 190 }
  ];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
      'c1 .608 2.296 .07 2.572 -1.065z"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>',
    today: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 7v5l3 3"/>'
  };
  function svg(id, size) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICONS[id] + "</svg>";
  }
  function el(parent, css) {
    var e = document.createElement("div");
    e.style.cssText = css;
    parent.appendChild(e);
    return e;
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function find(list, test) { for (var i = 0; i < list.length; i++) if (test(list[i])) return list[i]; return null; }

  var tf = 0, mf = 0;   // focused tile and menu item, kept across mounts
  var view = null;

  function frame(e, on, pal) {
    e.style.borderColor = on ? pal.focus : e.dbIdle;
    e.style.boxShadow = on ? "0 0 14px 2px " + pal.glow : "none";
  }
  function paint(v) {
    var i;
    for (i = 0; i < v.tiles.length; i++) frame(v.tiles[i].box, !v.menuOpen && i === tf, v.pal);
    for (i = 0; i < v.items.length; i++) {
      frame(v.items[i], i === mf, v.pal);
      v.items[i].style.color = i === mf ? "#FFFFFF" : "#DDDDDD";
    }
    v.menu.style.display = v.menuOpen ? "block" : "none";
    v.menuName.textContent = v.ctx.coins[mf].label;
  }
  function setMenu(open) { view.menuOpen = open; paint(view); }

  function tick(v) {
    var d = new Date();
    v.clock.textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
    v.date.textContent = DAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()];
    v.clockT = setTimeout(function () { tick(v); }, CLOCK_MS);
  }

  // widgets: per entry tile the first widget of its coin that supports its shape
  function sync(v) {
    for (var i = 0; i < v.tiles.length; i++) {
      var t = v.tiles[i];
      if (!t.spec.coin) continue;
      var w = find(v.ctx.widgets(t.spec.shape), function (x) { return x.coin === t.spec.coin; });
      if (t.widget && (!w || w.key !== t.widget.key)) drop(t);
      if (w && !t.widget) bind(v, t, w);
      fallback(t);
    }
  }
  function bind(v, t, w) {
    var e = document.createElement("div");
    var handle = v.ctx.mountWidget(w.key, e, t.spec.shape);
    if (!handle) return;
    t.area.appendChild(e);
    var b = t.widget = { key: w.key, handle: handle, el: e, avail: handle.available() };
    var show = function (on) { b.avail = on; e.style.display = on ? "block" : "none"; fallback(t); };
    show(b.avail);
    handle.onAvailable(show);
    handle.show();
  }
  function drop(t) {
    if (!t.widget) return;
    t.widget.handle.hide();
    t.widget.handle.unmount();
    if (t.widget.el.parentNode) t.widget.el.parentNode.removeChild(t.widget.el);
    t.widget = null;
  }
  // the entry name stands in while the tile has no available widget
  function fallback(t) { t.big.style.display = t.widget && t.widget.avail ? "none" : "block"; }

  function pressTile(i) {
    var t = view.tiles[i];
    if (t.coin) t.coin.open();
    else setMenu(true);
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

  // a tap on another entry focuses it first, so the highlight shows, then opens it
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
      var v = { ctx: ctx, pal: ctx.palette || { focus: "#FFFFFF", glow: "#808080" }, tiles: [], items: [], menuOpen: false };
      var coin = function (id) { return find(ctx.coins, function (c) { return c.id === id; }); };
      v.root = el(ctx.root, "position:absolute; left:0px; top:0px; width:800px; height:452px; overflow:hidden; font-family:sans-serif");
      for (var i = 0; i < TILES.length; i++) {
        var s = TILES[i], c = s.coin ? coin(s.coin) : null;
        var box = el(v.root, "position:absolute; left:" + s.x + "px; top:" + s.y + "px; width:" + (s.w - 2) + "px; height:" + (s.h - 2) +
          "px; background:#18181C; border:1px solid #2A2A2F; border-radius:14px; overflow:hidden");
        box.dbTile = i;
        box.dbIdle = "#2A2A2F";
        var t = { spec: s, coin: c, box: box, widget: null };
        var label = el(box, "position:absolute; left:19px; top:16px; height:18px; white-space:nowrap; color:#888888; font-size:14px; line-height:18px");
        label.innerHTML = '<span style="position:relative; top:3px">' + svg(s.today ? "today" : s.coin, 16) + "</span> ";
        label.appendChild(document.createTextNode(s.today ? "Today" : c.label));
        if (s.today) {
          v.clock = el(box, "position:absolute; left:19px; top:40px; color:#FFFFFF; font-size:52px; font-weight:500; line-height:64px");
          v.date = el(box, "position:absolute; left:19px; top:112px; color:#AAAAAA; font-size:16px; line-height:22px");
        } else {
          t.big = el(box, "position:absolute; left:19px; top:52px; width:" + (s.w - 40) + "px; white-space:nowrap; overflow:hidden; " +
            "color:#FFFFFF; font-size:26px; font-weight:500");
          t.big.textContent = c.label;
          t.area = el(box, "position:absolute; left:19px; top:44px; width:" + (s.w - 40) + "px; height:" + (s.h - 60) + "px; " +
            "overflow:hidden; color:#DDDDDD; font-size:18px; line-height:26px");
        }
        v.tiles.push(t);
      }
      v.menu = el(v.root, "position:absolute; left:0px; top:0px; width:800px; height:452px; display:none; background:rgba(5,5,7,0.92)");
      el(v.menu, "position:absolute; left:0px; top:74px; width:800px; text-align:center; color:#888888; font-size:15px").textContent = "Menu";
      for (i = 0; i < ctx.coins.length; i++) {
        var it = el(v.menu, "position:absolute; left:" + (61 + i * 141) + "px; top:144px; width:111px; height:111px; background:#1C1C20; " +
          "border:1px solid #333333; border-radius:14px; text-align:center; line-height:0px; color:#DDDDDD");
        it.dbItem = i;
        it.dbIdle = "#333333";
        el(it, "position:absolute; left:32px; top:32px").innerHTML = svg(ctx.coins[i].id, 47);
        v.items.push(it);
      }
      v.menuName = el(v.menu, "position:absolute; left:0px; top:286px; width:800px; text-align:center; color:#FFFFFF; font-size:21px");
      view = v;
      tick(v);
      sync(v);
      paint(v);
      v.onDown = function (e) { v.down = hit(v, e.target); holdStart(v); };
      v.onUp = function (e) {
        if (holdEnd(v)) return;
        var h = hit(v, e.target), d = v.down || {};
        v.down = null;
        if (v.menuOpen) {
          if (h.item === undefined) { if (d.item === undefined) setMenu(false); return; }
          if (h.item !== d.item) return;
          if (h.item === mf) { openItem(mf); return; }
          mf = h.item; paint(v);
          later(v, function () { openItem(h.item); });
        } else if (h.tile !== undefined && h.tile === d.tile) {
          if (h.tile === tf) { pressTile(tf); return; }
          tf = h.tile; paint(v);
          later(v, function () { pressTile(h.tile); });
        }
      };
      v.root.addEventListener("mousedown", v.onDown, false);
      v.root.addEventListener("mouseup", v.onUp, false);
    },
    key: function (ev) {
      var v = view;
      if (!v) return false;
      if (ev === "selectStart") { holdStart(v); return true; }
      if (ev === "select") {
        if (!holdEnd(v)) { if (v.menuOpen) openItem(mf); else pressTile(tf); }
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
        case "cw": tf = (tf + 1) % 4; paint(v); return true;
        case "ccw": tf = (tf + 3) % 4; paint(v); return true;
        case "rightStart": case "leftStart": tf = tf ^ 1; paint(v); return true;
        case "downStart": if (tf < 2) { tf += 2; paint(v); } return true;
        case "upStart": if (tf >= 2) { tf -= 2; paint(v); return true; } return false;
        case "left": case "right": case "down": case "up": return true;
        default: return false;
      }
    },
    unmount: function () {
      var v = view, i;
      view = null;
      if (!v) return;
      clearTimeout(v.clockT);
      clearTimeout(v.holdT);
      clearTimeout(v.openT);
      for (i = 0; i < v.tiles.length; i++) drop(v.tiles[i]);
      v.root.removeEventListener("mousedown", v.onDown, false);
      v.root.removeEventListener("mouseup", v.onUp, false);
      if (v.root.parentNode) v.root.parentNode.removeChild(v.root);
    }
  });

  RevisedHMI.on("home", function () { if (view) sync(view); });
})();
