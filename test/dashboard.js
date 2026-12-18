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
    clearTimeout: function (id) { delete timers[id]; },
    Date: Date
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "ui", "dashboard.js"), "utf8"), ctx);
  var impl = reg["cmu-re-home-dashboard/dashboard"];
  assert.ok(impl, "layout registered under its key");
  return {
    impl: impl, timers: timers,
    home: function () { homeFns.forEach(function (f) { f({}); }); },
    fire: function (ms) {   // run the pending timers of that delay
      Object.keys(timers).forEach(function (id) { var t = timers[id]; if (t && t.ms === ms) { delete timers[id]; t.fn(); } });
    }
  };
}

function host(widgets) {
  var h = { opened: [], mounted: {}, root: el("div"), widgets: widgets || [] };
  h.ctx = {
    root: h.root, palette: PAL, assets: "",
    coins: IDS.map(function (id) { return { id: id, label: id.toUpperCase(), icon: "", open: function () { h.opened.push(id); } }; }),
    widgets: function (shape) { return h.widgets.filter(function (w) { return w.sizes.indexOf(shape) >= 0; }); },
    mountWidget: function (key, e, shape) {
      var m = { key: key, el: e, shape: shape, shown: 0, hidden: 0, dead: false, avail: true, fns: [] };
      h.mounted[key] = m;
      return { available: function () { return m.avail; }, onAvailable: function (fn) { m.fns.push(fn); },
        show: function () { m.shown++; }, hide: function () { m.hidden++; }, unmount: function () { m.dead = true; },
        title: function () { return key; }, press: function () {} };
    },
    focusUp: function () {}
  };
  return h;
}
function root(h) { return h.root.children[0]; }
function tiles(h) { return root(h).children.slice(0, 4); }
function menu(h) { return root(h).children[4]; }
function items(h) { return menu(h).children.slice(1, 6); }
function label(t) { return t.children[0].children[0].textContent; }
function focusedIn(list) {
  var f = list.filter(function (t) { return t.style.borderColor === PAL.focus; });
  return f.length === 1 ? list.indexOf(f[0]) : -1;
}
function hold(L) { L.impl.key("selectStart"); L.fire(700); L.impl.key("select"); }
function press(L) { L.impl.key("selectStart"); L.impl.key("select"); }

var tests = [];
function test(n, fn) { tests.push([n, fn]); }

test("mount: four tiles as the demo, Navigation focused, menu hidden", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var pos = tiles(h).map(function (t) { return t.style.cssText.match(/left:(\d+)px; top:(\d+)px; width:(\d+)px; height:(\d+)px/).slice(1).join(","); });
  assert.deepStrictEqual(pos, ["19,34,487,188", "522,34,257,188", "19,238,487,188", "522,238,257,188"]);
  assert.deepStrictEqual(tiles(h).map(label), ["NAVIGATION", "Today", "ENTERTAINMENT", "COMMUNICATION"]);
  assert.strictEqual(focusedIn(tiles(h)), 0);
  assert.ok(tiles(h)[0].style.boxShadow.indexOf("#005500") >= 0);
  assert.strictEqual(menu(h).style.display, "none");
  assert.strictEqual(items(h).length, 5);
});

test("Today shows HH:MM and a short date, refreshed by a 10 s timer cleared at unmount", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var today = tiles(h)[1];
  assert.ok(/^\d\d:\d\d$/.test(today.children[1].textContent), today.children[1].textContent);
  assert.ok(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), \d{1,2} [A-Z][a-z]{2}$/.test(today.children[2].textContent), today.children[2].textContent);
  today.children[1].textContent = "";
  L.fire(10000);
  assert.ok(/^\d\d:\d\d$/.test(today.children[1].textContent));
  L.impl.unmount();
  assert.strictEqual(Object.keys(L.timers).length, 0);
});

test("knob over four tiles with wrap, tilt in rows and between rows", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  L.impl.key("cw"); assert.strictEqual(focusedIn(tiles(h)), 1);
  L.impl.key("cw"); L.impl.key("cw"); L.impl.key("cw"); assert.strictEqual(focusedIn(tiles(h)), 0);
  L.impl.key("ccw"); assert.strictEqual(focusedIn(tiles(h)), 3);
  L.impl.key("leftStart"); assert.strictEqual(focusedIn(tiles(h)), 2);
  assert.strictEqual(L.impl.key("upStart"), true); assert.strictEqual(focusedIn(tiles(h)), 0);
  assert.strictEqual(L.impl.key("upStart"), false);
  L.impl.key("downStart"); L.impl.key("rightStart"); assert.strictEqual(focusedIn(tiles(h)), 3);
  assert.strictEqual(L.impl.key("goBack"), false);
});

test("press opens the entry; on Today it opens the menu", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  press(L);
  assert.deepStrictEqual(h.opened, ["navigation"]);
  L.impl.key("cw"); press(L);
  assert.strictEqual(menu(h).style.display, "block");
  assert.strictEqual(focusedIn(tiles(h)), -1, "no tile frame under the menu");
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

test("widgets: per tile coin and shape; unavailable shows the entry name", function () {
  var L = load(), h = host([
    { key: "p/route", coin: "navigation", sizes: ["line", "wide"] },
    { key: "p/music", coin: "entertainment", sizes: ["small"] },
    { key: "p/phone", coin: "communication", sizes: ["line", "small"] },
    { key: "p/clock", sizes: ["small"] }
  ]);
  L.impl.mount(h.ctx);
  assert.deepStrictEqual(Object.keys(h.mounted).sort(), ["p/phone", "p/route"]);
  assert.strictEqual(h.mounted["p/route"].shape, "wide");
  assert.strictEqual(h.mounted["p/phone"].shape, "small");
  var nav = tiles(h)[0], m = h.mounted["p/route"];
  assert.strictEqual(m.el.parentNode, nav.children[2]);
  assert.strictEqual(nav.children[1].style.display, "none");
  assert.strictEqual(tiles(h)[2].children[1].style.display, "block", "no wide music widget: name");
  m.avail = false; m.fns.forEach(function (f) { f(false); });
  assert.strictEqual(nav.children[1].style.display, "block");
  assert.strictEqual(m.el.style.display, "none");
});

test("home re-sync and unmount cleanup", function () {
  var L = load(), h = host([]);
  L.impl.mount(h.ctx);
  h.widgets.push({ key: "p/music", coin: "entertainment", sizes: ["wide"] });
  L.home();
  assert.ok(h.mounted["p/music"]);
  h.widgets.length = 0;
  L.home();
  assert.strictEqual(h.mounted["p/music"].dead, true);
  h.widgets.push({ key: "p/music2", coin: "entertainment", sizes: ["wide"] });
  L.home();
  L.impl.unmount();
  assert.strictEqual(h.mounted["p/music2"].hidden, 1);
  assert.strictEqual(h.mounted["p/music2"].dead, true);
  assert.strictEqual(h.root.children.length, 0);
  L.home();
});

test("touch: tap focuses then opens, hold opens the menu, tap an item opens it, tap outside closes", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var r = root(h), t = tiles(h);
  r.on.mousedown({ target: t[3].children[0] }); r.on.mouseup({ target: t[3] });
  assert.strictEqual(focusedIn(tiles(h)), 3);
  assert.deepStrictEqual(h.opened, [], "highlight first");
  L.fire(250);
  assert.deepStrictEqual(h.opened, ["communication"]);
  r.on.mousedown({ target: t[3] }); r.on.mouseup({ target: t[3] });   // focused: opens at once
  assert.deepStrictEqual(h.opened, ["communication", "communication"]);
  h.opened.length = 1;
  r.on.mousedown({ target: t[2] }); L.fire(700); r.on.mouseup({ target: t[2] });
  assert.strictEqual(menu(h).style.display, "block");
  assert.deepStrictEqual(h.opened, ["communication"]);
  r.on.mousedown({ target: menu(h) }); r.on.mouseup({ target: menu(h) });
  assert.strictEqual(menu(h).style.display, "none");
  r.on.mousedown({ target: t[1] }); r.on.mouseup({ target: t[1] }); L.fire(250);   // Today: menu
  var it = items(h)[3];
  r.on.mousedown({ target: it.children[0] }); r.on.mouseup({ target: it });
  assert.deepStrictEqual(h.opened, ["communication"], "item highlight first");
  L.fire(250);
  assert.deepStrictEqual(h.opened, ["communication", "navigation"]);
  assert.strictEqual(menu(h).style.display, "none");
});

test("focus kept across mounts; no palette is a neutral frame", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  L.impl.key("cw"); L.impl.key("cw");
  L.impl.unmount();
  var h2 = host();
  h2.ctx.palette = null;
  L.impl.mount(h2.ctx);
  assert.strictEqual(tiles(h2)[2].style.borderColor, "#FFFFFF");
});

var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log("ok   " + t[0]); }
  catch (e) { failed++; console.log("FAIL " + t[0] + "\n     " + (e && e.message)); }
});
if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log(tests.length + " passed");
