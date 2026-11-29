# Transitions · web tool

Browser tool for the Transitions seminar (ETS 4, 2026/7, Michael Weinstock and Dorian Prattes).
Students import the region package they were given, place ecosystems, species, hazards, human assets, flows and
interventions on the terrain block, and connect them with justified relations across three periods under SSP3-7.0.

## Open it

- **The website:** one link for everyone. On GitHub it is the repository `Transition_Map`, served by GitHub Pages.
- **On this computer:** double-click `index.html` (demo, and regions imported from a folder or zip).
- **Demo straight away:** add `?demo` to the address. **One region straight away:** add `?r=<id>`, for example `?r=garda`.

## How it behaves

- On the website the start screen lists the **regions** in `regions/`. A student picks theirs once; nobody imports a zip.
  The region is downloaded once and then kept in the browser, so it also opens without a connection.
- Coming back to the link opens **the same region with the work as it was left**. Everything is saved automatically while working.
- Each visitor works in a **private copy inside their own browser on their own computer**. Nothing is uploaded and nobody sees anyone else's work.
  The work does not follow a student to another computer or another browser: for that, *Save* writes a file and *Open* reads it there.
- When a region is rebuilt and published again, browsers fetch the new copy the next time the page opens. The student's work stays.
- Chrome, Edge or Firefox. Safari deletes a site's data after seven days without a visit.
- The **demo** (Pfalz) keeps its own report and never touches the student's.

## Regions on the website

`regions/<id>/` holds one region each, and `regions/index.json` is the list the start screen shows. Both are written by the
scripts in `../Region generator/` every time they finish (QGIS and Blender). To publish new or changed regions, put this folder
online again (push it to the GitHub repository). The list shows the region name and, when the Excel list had one, the student's name:
the website is public, so anyone with the link can read those names.

## Publishing

The repository is `DorianP-cmd/Transition_Map` on GitHub, with this folder as its content.

1. Once: repository › Settings › Pages › Source *Deploy from a branch*, branch `main`, folder `/ (root)`.
   With a free GitHub account the repository has to be public for this.
2. The website is then at `https://dorianp-cmd.github.io/Transition_Map/`. A change is online a minute or two after it is pushed.
3. After new regions were generated: push this folder again (GitHub Desktop, or ask Claude to do it).

## Files

| File | What it is |
|---|---|
| `index.html`, `css/style.css` | page and styles |
| `js/library.js` | vocabulary: IUCN functional groups, drivers, relation types, icons, the seminar's sessions (edit `SESSIONS` to change the Progress tab) |
| `js/core.js` | the report, saving, value lookup, climate check, risk, progress |
| `js/store.js` | importing a region package, storage in the browser, the demo |
| `js/view.js` | the block: elements, relations, layers, exploded view |
| `js/panels.js` | library, species, layers, progress, inspector, field report, data and references |
| `js/main.js` | start-up and wiring |
| `demo/pfalz/` | the demo region and its example report |
| `regions/` | the regions students choose from, and their list `index.json` |

Region packages are made with the scripts in `../Region generator/`.

## Zoom and element size

- **Zoom:** scroll or pinch over the block, or use − / + at the bottom right (keys `+` `-` `0`). Drag the background to move. The percentage button shows the whole block again.
- Elements keep their size on screen while you zoom, so zooming in also untangles a dense network; zoomed in, they show their full names.
- **Elements S / M / L** sets the size of the boxes. It is remembered in this browser.

## What students can and cannot change

- **Given:** ecosystems (IUCN Global Ecosystem Typology 2.0, filter by biome) and species (GBIF records inside the block).
- **Presets plus their own:** hazards, human assets, flows and interventions. *Add your own* in the library; own entries are saved with the report.
- Every element has a free **Notes** field (thoughts, further sources). Notes appear in the field report.

## Checked

- Codes and names of the functional groups in `js/library.js` match the IUCN report (Keith et al. 2020, Global Ecosystem Typology 2.0).
- The demo is the real Pfalz block (100 × 75 km, Blender render, CHELSA climate). Its network is an example, not a study.

## Still open

- The climate ranges behind the climate check are teaching defaults, not IUCN values.
- Risk counts direct threats only: an element does not inherit risk from what it depends on.
- The demo network lives in `demo/pfalz/demo.js`.
