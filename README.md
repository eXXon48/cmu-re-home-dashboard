# cmu-re-home-dashboard

A Home screen layout for the Mazda Connect CMU150 head unit with the Revised skin. Home becomes a
dashboard of four live tiles: Navigation, Today (clock and date), Now playing and Phone. Holding
the knob opens a menu with the five main-menu entries.

Requires the Revised skin with `revised-home` 2 or later. Only one Home layout can be installed at
a time; removing it brings the drum back.

## Controls

| Input | Action |
|---|---|
| Knob turn | Move the focus over the four tiles (wraps around) |
| Tilt left or right, down or up | Move the focus within the row or between the rows; up from the top row goes to the status bar |
| Knob press, tap | Open the tile's entry; on Today, open the menu |
| Hold the knob or a tile | Open or close the menu |
| In the menu: knob, press, back | Move, open the entry, close the menu |

## Live data on the tiles

The Navigation and Now playing tiles show the first installed Home widget of their entry that
supports the `wide` shape; the Phone tile shows one that supports the `small` shape. Without an
available widget a tile shows the entry name.

## Development

- Unit tests: `node test/dashboard.js`
- Preview check (local, needs the stock baseline and a built Revised skin project):
  `REVISED_SKIN=<skin project> sh test/sim.sh`. It installs the test widgets from `test/widgets`
  and this layout into the SDK preview, drives Home with knob keys and saves screenshots to
  `.revised/dashboard.png` and `.revised/dashboard-menu.png`.

Icons: [Tabler Icons](https://tabler.io/icons) (MIT).

## License

PolyForm Shield 1.0.0, see [LICENSE](LICENSE).
