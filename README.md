# cmu-re-home-dashboard

A Home screen layout for the Mazda Connect CMU150 head unit with the Revised skin. Home becomes a
dashboard of Home widgets in two rows. Holding the knob opens a menu with the five main-menu entries.

Requires the Revised skin with `revised-home` 2 or later and the Revised Store 1.20.0 or later. Only one Home layout can be installed at
a time; removing it brings the drum back.

## Controls

| Input | Action |
|---|---|
| Knob turn | Move the focus over the cards in reading order (wraps around) |
| Tilt left or right, down or up | Move the focus within the row or to the nearest card of the other row; up from the top row goes to the status bar |
| Knob press, tap | Press the widget on the card; a tap on another card focuses it first |
| Swipe on a card | Show the next widget picked for that place |
| Hold the knob or a card | Open or close the menu |
| In the menu: knob, press, back | Move, open the entry, close the menu |

## Widgets

Each row is set up in the Store settings: one extra wide place, a wide and a small place, or three
small places. Each place shows the widgets picked for it (field "Top row 1" and so on) that
support the shape the place needs. Presets: the top row has Now playing (`cmu-re-data-bridge`) and
the Today clock (`cmu-re-widget-clock`), the bottom row has Calls (`cmu-re-data-bridge`).

With several widgets picked for one place, a swipe flips between them and dots show which one is
on screen. A widget that is not installed, already shown in an earlier place, or reports itself
unavailable is skipped. A place with nothing to show is not drawn and the focus skips it. Settings
applied in the Store show on the next return to Home.

## Development

- Unit tests: `node test/dashboard.js`
- Preview check (local, needs the stock baseline and a built Revised skin project):
  `REVISED_SKIN=<skin project> sh test/sim.sh`. It installs the test widgets from `test/widgets`
  and this layout into the SDK preview, drives Home with knob keys and saves screenshots to
  `.revised/dashboard.png` and `.revised/dashboard-menu.png`.

Icons: [Tabler Icons](https://tabler.io/icons) (MIT).

## License

PolyForm Shield 1.0.0, see [LICENSE](LICENSE).
