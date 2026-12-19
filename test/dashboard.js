// Checks for ui/dashboard.js against a tiny DOM stub with fake timers. Run: node test/dashboard.js
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

function el(tag) {
  return { tagName: tag, style: {}, textContent: "", innerHTML: "", children: [], on: {},
    appendChild: function (c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild: function (c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; },
    addEventListener: function (t, fn) { this.on[t] = fn; },
    removeEventListener: function (t) { delete this.on[t]; } };
}

var PAL = { focus: "#00AA00", glow: "#005500" };
var IDS = ["applications", "entertainment", "communication", "navigation", "settings"];

function load() {
  var reg = {}, homeFns = [], timers = {}, seq = 0;
  var ctx = {
    document: { createElement: el, createTextNode: function (s) { var n = el("#text"); n.textContent = s; return n; } },
    RevisedHMI: { layout: function (k, impl) { reg[k] = impl; }, on: function (n, fn) { if (n === "home") homeFns.push(fn); } },
    setTimeout: function (fn, ms) { timers[++seq] = { fn: fn, ms: ms }; return seq; },
    clearTimeout: function (id) { delete timers[id]; }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "ui", "dashboard.js"), "utf8"), ctx);
  var impl = reg["cmu-re-home-dashboard/dashboard"];
  assert.ok(impl, "layout registered under its key");
  return {
    impl: impl, timers: timers,
    home: function () { homeFns.forEach(function (f) { f({}); }); },
    set: function (o) { ctx.RevisedDashboardSettings(o); },
    fire: function (ms) {   // run the pending timers of that delay
      Object.keys(timers).forEach(function (id) { var t = timers[id]; if (t && t.ms === ms) { delete timers[id]; t.fn(); } });
    }
  };
}

// widget sizes by key name: x = xwide, w = wide, s = small
function W(key, sizes) { return { key: key, sizes: sizes }; }
var ALL = [W("p/x", ["xwide"]), W("p/w", ["wide"]), W("p/w2", ["wide"]), W("p/s1", ["small"]), W("p/s2", ["small"]), W("p/s3", ["small"])];

function host(widgets) {
  var h = { opened: [], mounted: {}, count: {}, root: el("div"), widgets: widgets || ALL.slice() };
  h.ctx = {
    root: h.root, palette: PAL, assets: "A/",
    coins: IDS.map(function (id) { return { id: id, label: id.toUpperCase(), icon: "", open: function () { h.opened.push(id); } }; }),
    widgets: function (shape) { return h.widgets.filter(function (w) { return w.sizes.indexOf(shape) >= 0; }); },
    mountWidget: function (key, e, shape) {
      var m = { key: key, el: e, shape: shape, shown: 0, hidden: 0, pressed: 0, dead: false, avail: true, fns: [] };
      h.mounted[key] = m;
      h.count[key] = (h.count[key] || 0) + 1;
      return { available: function () { return m.avail; }, onAvailable: function (fn) { m.fns.push(fn); },
        show: function () { m.shown++; }, hide: function () { m.hidden++; }, unmount: function () { m.dead = true; },
        title: function () { return key; }, press: function () { m.pressed++; } };
    },
    focusUp: function () {}
  };
  return h;
}
function root(h) { return h.root.children[0]; }
function cards(h) { return root(h).children[0].children; }
function drawn(h) { return cards(h).filter(function (c) { return c.style.display === "block"; }); }
function menu(h) { return root(h).children[1]; }
function items(h) { return menu(h).children.slice(1, 6); }
function scripts(h) { return root(h).children.filter(function (c) { return c.tagName === "script"; }); }
function box(c) { return c.style.cssText.match(/left:(-?\d+)px; top:(\d+)px; width:(\d+)px; height:(\d+)px/).slice(1).join(","); }
function focusedIn(list) {
  var f = list.filter(function (t) { return t.style.borderColor === PAL.focus; });
  return f.length === 1 ? list.indexOf(f[0]) : -1;
}
function shownIn(h, key) { var m = h.mounted[key]; return m && !m.dead && m.el.style.display === "block" ? m : null; }
function setAvail(m, on) { m.avail = on; m.fns.forEach(function (f) { f(on); }); }
function hold(L) { L.impl.key("selectStart"); L.fire(700); L.impl.key("select"); }
function press(L) { L.impl.key("selectStart"); L.impl.key("select"); }
function mountWith(L, h, o) { L.impl.mount(h.ctx); if (o) L.set(o); }
function swipe(h, card, dx) {
  var r = root(h);
  r.on.mousedown({ target: card, clientX: 300 }); r.on.mousemove({ target: card, clientX: 300 + dx }); r.on.mouseup({ target: card, clientX: 300 + dx });
}

var tests = [];
function test(n, fn) { tests.push([n, fn]); }

test("settings: a script per mount and per Home event", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var s1 = scripts(h)[0].src;
  assert.ok(s1.indexOf("A/settings.js?") === 0, s1);
  L.home();
  assert.strictEqual(scripts(h).length, 1, "the old script element is replaced");
  assert.ok(scripts(h)[0].src !== s1);
});

test("no or broken settings: nothing drawn, the menu still works", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  assert.strictEqual(drawn(h).length, 0);
  assert.strictEqual(menu(h).style.display, "none");
  L.set({ row1: "toString", row1a: 7, row2: 3 });
  assert.strictEqual(drawn(h).length, 0);
  L.set(null);
  assert.strictEqual(drawn(h).length, 0);
  assert.deepStrictEqual(Object.keys(h.mounted), []);
  hold(L);
  assert.strictEqual(menu(h).style.display, "block");
});

test("row geometry per mode; each place mounts its shape at the nominal size, centred", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "xwide", row1a: "p/x", row2: "three-small", row2a: "p/s1", row2b: "p/s2", row2c: "p/s3" });
  assert.deepStrictEqual(drawn(h).map(box), ["19,34,758,188", "19,238,242,188", "277,238,242,188", "535,238,242,188"]);
  assert.deepStrictEqual(["p/x", "p/s1", "p/s2", "p/s3"].map(function (k) { return h.mounted[k].shape; }), ["xwide", "small", "small", "small"]);
  assert.strictEqual(box(drawn(h)[1].children[0]), "21,9,200,170");
  L.set({ row1: "wide-small", row1a: "p/w", row1b: "p/s1" });
  assert.deepStrictEqual(drawn(h).map(box), ["19,34,487,188", "522,34,255,188"]);
  assert.strictEqual(box(drawn(h)[0].children[0]), "43,9,400,170");
  assert.strictEqual(box(drawn(h)[1].children[0]), "27,9,200,170");
  assert.strictEqual(h.mounted["p/x"].dead, true);
});

test("a picked widget that is not installed or lacks the place's shape leaves the place empty", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "gone/x,p/s1", row1b: "p/w" });
  assert.strictEqual(drawn(h).length, 0);
  assert.deepStrictEqual(Object.keys(h.mounted), []);
});

test("the same key in two places shows in the first only", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "three-small", row1a: "p/s1", row1b: "p/s1,p/s2", row2: "three-small", row2a: "p/s1" });
  assert.strictEqual(h.count["p/s1"], 1);
  assert.ok(shownIn(h, "p/s1") && shownIn(h, "p/s2"));
  assert.strictEqual(drawn(h).length, 2);
});

test("swipe flips the picked widgets with wrap; a short slide and a tap do not", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w,p/w2" });
  var c = drawn(h)[0];
  assert.ok(shownIn(h, "p/w") && !shownIn(h, "p/w2"));
  swipe(h, c, -80); L.fire(250);
  assert.ok(shownIn(h, "p/w2") && !shownIn(h, "p/w"));
  swipe(h, c, -80); L.fire(250);
  assert.ok(shownIn(h, "p/w"), "wraps");
  swipe(h, c, 40); L.fire(250);
  assert.ok(shownIn(h, "p/w"), "40 px is not a swipe");
  assert.strictEqual(h.mounted["p/w"].pressed, 0, "a slide is not a tap");
  assert.strictEqual(c.dbDots.children.length, 2);
  assert.strictEqual(menu(h).style.display, "none");
});

test("a mode change unmounts the widgets of places the new mode does not have", function () {
  var L = load(), h = host();
  var o = { row1: "three-small", row1a: "p/s1", row1b: "p/s2", row1c: "p/s3" };
  mountWith(L, h, o);
  assert.strictEqual(drawn(h).length, 3);
  o.row1 = "xwide"; o.row1a = "p/x";
  L.set(o);
  assert.ok(h.mounted["p/s2"].dead && h.mounted["p/s3"].dead && h.mounted["p/s1"].dead);
  assert.ok(shownIn(h, "p/x"));
  assert.strictEqual(drawn(h).length, 1);
});

test("focus walks the drawn places: knob in reading order, tilt in the row, up and down to the nearest", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w", row2: "three-small", row2a: "p/s1", row2c: "p/s3" });
  var all = cards(h);   // 0 top wide, 1 top small (empty), 2..4 bottom small (3 empty)
  assert.strictEqual(focusedIn(all), 0);
  L.impl.key("cw"); assert.strictEqual(focusedIn(all), 2);
  L.impl.key("cw"); assert.strictEqual(focusedIn(all), 4);
  L.impl.key("cw"); assert.strictEqual(focusedIn(all), 0, "wraps");
  L.impl.key("ccw"); assert.strictEqual(focusedIn(all), 4);
  L.impl.key("leftStart"); assert.strictEqual(focusedIn(all), 2, "skips the empty place");
  L.impl.key("rightStart"); assert.strictEqual(focusedIn(all), 4);
  assert.strictEqual(L.impl.key("upStart"), true); assert.strictEqual(focusedIn(all), 0);
  assert.strictEqual(L.impl.key("upStart"), false, "up from the top row leaves the layout");
  L.impl.key("downStart"); assert.strictEqual(focusedIn(all), 2, "nearest below");
  setAvail(h.mounted["p/s1"], false);
  assert.strictEqual(all[2].style.display, "none");
  assert.strictEqual(focusedIn(all), 4, "focus leaves the place that went away");
  setAvail(h.mounted["p/s1"], true);
  assert.strictEqual(all[2].style.display, "block");
  assert.strictEqual(L.impl.key("goBack"), false);
});

test("all places empty: the knob does nothing, hold opens the menu, select opens the entry", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  assert.strictEqual(L.impl.key("cw"), true);
  assert.strictEqual(L.impl.key("upStart"), false);
  press(L);
  assert.deepStrictEqual(h.opened, []);
  hold(L);
  assert.strictEqual(menu(h).style.display, "block");
  press(L);
  assert.deepStrictEqual(h.opened, ["applications"]);
});

test("press and tap press the shown widget; a tap on another card focuses it first", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w", row1b: "p/s1" });
  press(L);
  assert.strictEqual(h.mounted["p/w"].pressed, 1);
  var r = root(h), c = drawn(h);
  r.on.mousedown({ target: c[1].children[0] }); r.on.mouseup({ target: c[1] });
  assert.strictEqual(focusedIn(c), 1);
  assert.strictEqual(h.mounted["p/s1"].pressed, 0, "highlight first");
  L.fire(250);
  assert.strictEqual(h.mounted["p/s1"].pressed, 1);
  r.on.mousedown({ target: c[1] }); r.on.mouseup({ target: c[1] });
  assert.strictEqual(h.mounted["p/s1"].pressed, 2, "focused: at once");
  assert.deepStrictEqual(h.opened, []);
});

test("a knob turn before the delayed press cancels it", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w", row1b: "p/s1" });
  var r = root(h), c = drawn(h);
  r.on.mousedown({ target: c[1] }); r.on.mouseup({ target: c[1] });
  L.impl.key("ccw");
  L.fire(250);
  assert.strictEqual(h.mounted["p/s1"].pressed, 0, "the focus moved on: nothing is pressed");
  assert.deepStrictEqual(h.opened, []);
});

test("hold opens the menu, the release is ignored; menu knob, press, back", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  hold(L);
  assert.strictEqual(menu(h).style.display, "block");
  assert.deepStrictEqual(h.opened, []);
  assert.strictEqual(focusedIn(items(h)), 0);
  assert.strictEqual(menu(h).children[6].textContent, "APPLICATIONS");
  L.impl.key("ccw"); assert.strictEqual(focusedIn(items(h)), 4);
  assert.strictEqual(L.impl.key("upStart"), true, "the menu is modal");
  assert.strictEqual(L.impl.key("goBack"), true);
  assert.strictEqual(menu(h).style.display, "none");
  hold(L); L.impl.key("cw");   // the menu item focus is kept: 4 -> 0
  press(L);
  assert.deepStrictEqual(h.opened, ["applications"]);
  assert.strictEqual(menu(h).style.display, "none");
  hold(L); hold(L);
  assert.strictEqual(menu(h).style.display, "none", "a second hold closes it");
});

test("touch: hold on a card opens the menu, tap an item opens it, tap outside closes", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w" });
  var r = root(h), c = drawn(h)[0];
  r.on.mousedown({ target: c }); L.fire(700); r.on.mouseup({ target: c });
  assert.strictEqual(menu(h).style.display, "block");
  assert.strictEqual(h.mounted["p/w"].pressed, 0);
  r.on.mousedown({ target: menu(h) }); r.on.mouseup({ target: menu(h) });
  assert.strictEqual(menu(h).style.display, "none");
  hold(L);
  var it = items(h)[3];
  r.on.mousedown({ target: it.children[0] }); r.on.mouseup({ target: it });
  assert.deepStrictEqual(h.opened, [], "item highlight first");
  L.fire(250);
  assert.deepStrictEqual(h.opened, ["navigation"]);
  assert.strictEqual(menu(h).style.display, "none");
});

test("a slide after a hold opened the menu does not flip the card behind it", function () {
  var L = load(), h = host();
  mountWith(L, h, { row1: "wide-small", row1a: "p/w,p/w2" });
  var r = root(h), c = drawn(h)[0];
  r.on.mousedown({ target: c, clientX: 300 }); L.fire(700);
  assert.strictEqual(menu(h).style.display, "block");
  r.on.mousemove({ target: c, clientX: 200 }); r.on.mouseup({ target: c, clientX: 200 }); L.fire(250);
  assert.ok(shownIn(h, "p/w") && !shownIn(h, "p/w2"), "no flip behind the menu");
  assert.strictEqual(menu(h).style.display, "block");
});

test("home re-sync follows the installed widgets; unmount cleans up", function () {
  var L = load(), h = host([]);
  mountWith(L, h, { row1: "wide-small", row1a: "p/w,p/w2" });
  assert.strictEqual(drawn(h).length, 0);
  h.widgets.push(W("p/w", ["wide"]), W("p/w2", ["wide"]));
  L.home();
  assert.ok(shownIn(h, "p/w"));
  swipe(h, drawn(h)[0], -80);   // a flip in progress at unmount
  h.widgets.splice(0, 1);
  L.home();
  assert.strictEqual(h.mounted["p/w"].dead, true);
  assert.ok(shownIn(h, "p/w2"));
  L.impl.key("selectStart");
  L.impl.unmount();
  assert.strictEqual(h.mounted["p/w2"].dead, true);
  assert.strictEqual(h.root.children.length, 0);
  assert.strictEqual(Object.keys(L.timers).length, 0);
  L.set({ row1a: "p/w2" });   // a late settings script: no throw
  L.home();
});

test("Home fired from inside a rebuild mounts each widget once", function () {
  var L = load(), h = host(), all = [];
  var mw = h.ctx.mountWidget;
  h.ctx.mountWidget = function (k, e, sh) {
    var r = mw(k, e, sh), m = h.mounted[k], show = r.show;
    all.push(m);
    if (k === "p/w") r.show = function () { show(); h.widgets = h.widgets.filter(function (w) { return w.key !== "p/w"; }); L.home(); };
    return r;
  };
  mountWith(L, h, { row1: "wide-small", row1a: "p/w,p/w2" });
  var live = all.filter(function (m) { return !m.dead; }).map(function (m) { return m.key; });
  assert.deepStrictEqual(live, ["p/w2"]);
  assert.ok(shownIn(h, "p/w2"));
});

test("focus kept across mounts; no palette is a neutral frame", function () {
  var L = load(), h = host();
  var o = { row1: "three-small", row1a: "p/s1", row1b: "p/s2", row1c: "p/s3" };
  mountWith(L, h, o);
  L.impl.key("cw"); L.impl.key("cw");
  L.impl.unmount();
  var h2 = host();
  h2.ctx.palette = null;
  L.impl.mount(h2.ctx);
  assert.strictEqual(cards(h2)[2].style.borderColor, "#FFFFFF");
});

var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log("ok   " + t[0]); }
  catch (e) { failed++; console.log("FAIL " + t[0] + "\n     " + (e && e.message)); }
});
if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log(tests.length + " passed");
