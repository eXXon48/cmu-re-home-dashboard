#!/bin/sh
# Dashboard check in the SDK preview, on the Revised skin, against the stock baseline.
# Starts the preview from the skin project ($REVISED_SKIN, default ../cmu-re-skin-revised, built:
# its dist/ holds the skin package), installs the test widgets (test/widgets) and this layout
# from a fake USB stick, then drives Home with knob keys and reads the page through
# `revised-sdk preview eval`. Every check prints PASS or FAIL; exits 1 if any failed.
# Usage, from the project directory, after `revised-sdk build`: sh test/sim.sh
# Running it means accepting the Opera 12.10 EULA on this machine (--accept-opera-license).
# REVISED_SDK / REVISED_ENGINE: the SDK binary and the container engine (default: on PATH, podman).
set -u
sdk=${REVISED_SDK:-revised-sdk}
engine=${REVISED_ENGINE:-podman}
skin=${REVISED_SKIN:-../cmu-re-skin-revised}
box=revised-sdk-preview
usb=/tmp/mnt/sda1   # the daemon scans <usb root>/sd*/ for packages
ver=$(sed -n 's/^version: //p' mod.yaml)
shots=$(pwd)/.revised
failed=0

die() { echo "FAIL: $*"; exit 1; }
pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1${2:+ ($2)}"; failed=1; }
check() { if [ "$2" = "$3" ]; then pass "$1"; else fail "$1" "got $2, want $3"; fi; }
inbox() { "$engine" exec "$box" "$@"; }
store() { inbox node /opt/revised/preview/wsclient.js 2777 "{\"control\":\"store\",$1}" "$2"; }

# page helpers, defined again before every expression (a restarted HMI forgets them)
P='var R = document.querySelector(".MainMenuCtrlLayoutRoot"), db = R && R.firstChild;
function tiles() { return db ? Array.prototype.slice.call(db.childNodes, 0, 4) : []; }
function menu() { return db && db.childNodes[4]; }
function menuOpen() { return !!menu() && getComputedStyle(menu(), null).display !== "none"; }
/* the focused element = the one whose frame colour differs from the others */
function odd(list) {
  var c = list.map(function (t) { return getComputedStyle(t, null).borderTopColor; }), n = c.length, i;
  for (i = 0; i < n; i++) if (c[i] !== c[(i + 1) % n] && c[i] !== c[(i + 2) % n]) return i;
  return -1;
}
function foc() { return odd(tiles()); }
function mfoc() { return odd(Array.prototype.slice.call(menu().childNodes, 1, 6)); }
function txt(i) { var t = tiles()[i]; return t ? t.textContent : ""; }
function key1(type, k) {
  var t = document.activeElement || document.body, e = document.createEvent("Events");
  e.initEvent(type, true, true); e.keyCode = k; e.which = k; t.dispatchEvent(e);
}
function key(k) { key1("keydown", k); key1("keyup", k); }
function mouse(type, x, y) {
  var e = document.createEvent("MouseEvents");
  e.initMouseEvent(type, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null);
  (document.elementFromPoint(x, y) || document.body).dispatchEvent(e);
}
function tap(i) { var r = tiles()[i].getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
  mouse("mousedown", x, y); mouse("mouseup", x, y); }
'
J() { "$sdk" preview eval "$P
$1" 2>/dev/null; }
# keys: 77 cw, 78 ccw, 13 press
K() { J "key($1); 0" >/dev/null; sleep "${2:-0.5}"; }
until_js() {
  end=$(( $(date +%s) + ${2:-10} ))
  until [ "$(J "$1")" = true ]; do
    [ "$(date +%s)" -lt "$end" ] || return 1
    sleep 0.5
  done
}
home() { "$sdk" preview key home >/dev/null 2>&1; until_js 'framework.getCurrCtxtId() === "HomeScreen" && !!db' 30; }
restart_hmi() {
  "$sdk" preview key home >/dev/null 2>&1
  inbox /opt/revised/preview/opera.sh restart || die "opera.sh restart"
  until_js 'framework.getCurrCtxtId() === "HomeScreen"' 60 || die "the HMI did not come back after the restart"
}
install_usb() {   # <rvp> <package name>
  inbox mkdir -p $usb
  "$engine" cp "$1" "$box:$usb/"
  store '"action":"usb-scan"' '"t":"usb"' | grep -q "\"name\":\"$2\"" || die "usb scan does not list $2"
  r=$(store "\"action\":\"install-usb\",\"value\":{\"path\":\"$usb/$(basename "$1")\",\"unsigned\":true}" '"op":"install-usb"')
  case $r in *'"ok":true'*) ;; *) die "install $2: $r" ;; esac
}
uninstall() {
  r=$(store "\"action\":\"uninstall\",\"value\":{\"name\":\"$1\"}" '"op":"uninstall"')
  case $r in *'"ok":true'*) ;; *) fail "uninstall $1" "$r" ;; esac
}

[ -f "dist/cmu-re-home-dashboard-$ver.rvp" ] || die "run revised-sdk build first"
(cd test/widgets && "$sdk" build --json >/dev/null) || die "build the test widgets"
skin=$(cd "$skin" && pwd) || die "no skin project at $skin"
mkdir -p "$shots"
(cd "$skin" && "$sdk" preview up --accept-opera-license --stock --json >/dev/null) || die "preview up from $skin"
trap '(cd "$skin" && "$sdk" preview down >/dev/null 2>&1) || true' EXIT
install_usb test/widgets/dist/cmu-re-test-dashboard-widgets-0.1.0.rvp cmu-re-test-dashboard-widgets
install_usb "dist/cmu-re-home-dashboard-$ver.rvp" cmu-re-home-dashboard
restart_hmi
until_js '!!db && tiles().length === 4' 20 || die "the dashboard did not mount"
pass dashboard_mounts

check focus_starts_on_navigation "$(J 'foc()')" 0
until_js 'txt(0).indexOf("Turn right") >= 0 && txt(2).indexOf("Radio One") >= 0 && txt(3).indexOf("2 missed calls") >= 0' 10   && pass widgets_on_their_tiles || fail widgets_on_their_tiles "$(J 'txt(0) + "|" + txt(2) + "|" + txt(3)')"
check clock_shows_time "$(J '/[0-9][0-9]:[0-9][0-9]/.test(txt(1))')" true
# the SDK writes shots inside the previewed project (the skin): take it there, move it here
"$sdk" preview shot .revised/home-dashboard.png --json >/dev/null && mv "$skin/.revised/home-dashboard.png" "$shots/dashboard.png" || fail shot

K 77; check knob_cw "$(J 'foc()')" 1
K 78; K 78; check knob_ccw_wraps "$(J 'foc()')" 3

# hold the knob: the menu opens and the release opens nothing
J 'key1("keydown", 13); 0' >/dev/null; sleep 1.2; J 'key1("keyup", 13); 0' >/dev/null; sleep 0.5
check hold_opens_menu "$(J 'menuOpen() && framework.getCurrCtxtId() === "HomeScreen"')" true
"$sdk" preview shot .revised/home-dashboard-menu.png --json >/dev/null && mv "$skin/.revised/home-dashboard-menu.png" "$shots/dashboard-menu.png" || fail shot_menu
K 77; check menu_knob "$(J 'mfoc()')" 1
K 8; check back_closes_menu "$(J 'menuOpen()')" false

# press opens the focused tile (Phone); Home again keeps the focus
K 13
until_js 'framework.getCurrCtxtId() !== "HomeScreen"' 10 && pass press_opens || fail press_opens "still on Home"
home || fail home_again "the dashboard did not come back"
check focus_kept_after_app "$(J 'foc()')" 3

# tap another tile: it is focused at once and opens a moment later
check tap_focuses_first "$(J 'tap(0); foc() + "/" + framework.getCurrCtxtId()')" 0/HomeScreen
until_js 'framework.getCurrCtxtId() !== "HomeScreen"' 10 && pass tap_then_opens || fail tap_then_opens "still on Home"
home || fail home_after_tap "the dashboard did not come back"

uninstall cmu-re-home-dashboard
restart_hmi
check drum_back_after_removal "$(J '!db && !!document.querySelector("[class*=MainMenuCtrl]")')" true
uninstall cmu-re-test-dashboard-widgets

[ $failed = 0 ] && echo "dashboard sim PASS (screenshots: $shots/dashboard.png, dashboard-menu.png)" || { echo "dashboard sim FAIL"; exit 1; }
