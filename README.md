# Polonnaruwa Vatadage, then and now

An interactive 3D reconstruction of the [Polonnaruwa Vatadage](https://en.wikipedia.org/wiki/Polonnaruwa_Vatadage) (පොලොන්නරුව වටදාගෙය), a circular Buddhist relic house built in Sri Lanka in the 12th century.

It shows two versions of the building in the same place:

- **Today**: the ruin, based on published measurements, a plan and photographs.
- **When built**: an imagined version of the finished building, built up from what survives.

This is an early model. It is not a survey, and it has not been reviewed by archaeologists.

## What you can do

- Drag the divider to compare the two versions, or show only one.
- Jump between six viewpoints, or turn and zoom freely.
- Switch the original's roof between a cone, a dome and no roof. Scholars disagree about it.
- Change the time of day.
- Press **Show what is known** to colour every part by its evidence.

| Colour | Meaning |
|---|---|
| Teal | Survives in place |
| Pale green | Original stone, put back in 1906–07 |
| Gold | Worked out from remains or a similar site |
| Pink | Imagined |

## Run it

There is nothing to install or build, but the page has to come from a local web server. With Python 3:

```
python -m http.server 8137
```

Then open http://localhost:8137. You need a browser with WebGL 2, and an internet connection, because three.js and the font load from the web.

## How sure is it?

- **Published:** the main diameters, platform heights, column counts, wall thickness and statue sizes.
- **Estimated from photos:** the brick wall's height, the stupa's surviving height, the parapet, and the pattern of damage to the wall.
- **Borrowed:** the heights of the lost inner columns come from the Vatadage at Medirigiriya, which has the same 16, 20 and 32 column rings.
- **Imagined:** the roof shapes, wall paintings, doors, lamps and the top of the stupa.
- **Sculpted by eye:** the guardstones, lions, dwarfs and Buddha statues follow photos of the real carvings. They are not scans, and the repeated figures use only a few designs.

Every measurement, its source and how far to trust it is in [docs/measurements.md](docs/measurements.md). Corrections are welcome, especially from surveys or site reports.

## How it is made

Everything is generated in the browser from code, with no photo textures or downloaded models.

| File | What it does |
|---|---|
| `js/measurements.js` | Every size and position. Change a number here and the building changes. |
| `js/model.js` | Builds both versions of the monument |
| `js/sculpt.js` | The carved figures |
| `js/solids.js` | The sculpting tools they are made with |
| `js/carver.js` | Carves the figures in background threads, so the page loads faster |
| `js/materials.js` | Stone, brick, plaster and tile surfaces |
| `js/textures.js` | Moonstone, flower panels and wall painting |
| `js/geo.js` | Shape helpers |
| `js/app.js` | Camera, light, comparison view and controls |

## Credits

- Built with [three.js](https://threejs.org) (MIT) and the [Yaldevi](https://fonts.google.com/specimen/Yaldevi) typeface.
- Photos on Wikimedia Commons were used as visual reference only. None are included here.
- Made with [Claude Code](https://claude.com/claude-code).

## Licence

[MIT](LICENSE)
