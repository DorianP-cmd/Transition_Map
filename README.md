# Transitions · web tool

Browser tool for the Transitions seminar (ETS 4, 2026/7, Michael Weinstock and Dorian Prattes).
Students import the region package they were given, place ecosystems, species, hazards, human assets, flows and
interventions on the terrain block, and connect them with justified relations across three periods (1981–2010, 2041–2070, 2071–2100)
under an IPCC scenario (SSP1-2.6, SSP3-7.0 or SSP5-8.5; the worst one a region has opens first).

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
3. After new regions were generated: push this folder again (GitHub Desktop).

## Files

| File | What it is |
|---|---|
| `index.html`, `css/style.css` | page and styles |
| `js/library.js` | vocabulary: IUCN functional groups, drivers, relation types, icons, the seminar's sessions (edit `SESSIONS` to change the Progress tab) |
| `js/core.js` | the report, saving, value lookup, climate check, risk, progress |
| `js/store.js` | importing a region package, storage in the browser, the demo |
| `js/view.js` | the block: elements, relations, selecting, layers, exploded view |
| `js/panels.js` | library, species, layers, progress, inspector, field report, data and references |
| `js/guide.js` | the guide *How it works* (start screen and the ⋯ menu): its pages and texts |
| `js/main.js` | start-up, time slider, scenario, screenshot, wiring |
| `assets/transitions.jpg` | the title page shown while the tool starts |
| `assets/guide/` | the pictures of the guide (taken from the demo) |
| `demo/pfalz/` | the demo region and its example report |
| `regions/` | the regions students choose from, and their list `index.json` |

Region packages are made with the scripts in `../Region generator/`.

## Working on the block

- **Time:** the slider at the top moves through the three periods; while dragging, the climate maps blend, and it settles on the nearest period. Keys `1` `2` `3`. The scenario is chosen left of it.
- **Select several:** Shift-click, or draw a box on the background. Drag one of them to move all; `Delete` removes them.
- **Move the view:** Space + drag, or drag with the middle or right mouse button. **Zoom:** scroll or pinch, − / + at the bottom right, keys `+` `-` `0`.
- **Isolate:** greys out everything that is not part of the cascade around the selected element (what it depends on and what it affects).
- **Risk** colours what is at risk.
- **Terrain** (Layers): one white model of the excerpt and its surroundings; switch it off to see only the network. *Clay* or *Landscape*. Choosing *Landscape* switches off Ecosystems and Vegetation (they would colour over it); they come back with *Clay*.
- **Colour only in the excerpt:** the landscape and every map layer fade into the white over the last 6 km inside the edge of the 100 × 75 km excerpt (packages from generator 1.9 on; older ones show a block with sides).
- **Grid:** grey, every 5 km on the UTM grid, over excerpt and surroundings, with the excerpt's edges continued as stronger lines. Fixed at 40 %, not switchable. Surroundings and grid fade out at the edges of the map.
- **Exploded view** (Layers): the layers lifted apart, with the network on top as lines of flow; the vertical slider sets their distance.
- **Screenshot** (camera icon): the block or the exploded view as a PNG, without any buttons.
- **Field report:** every element and relation as tables. Dropdowns (states, evidence, relation type, strength, threat status, vulnerability) and texts (reasoning, because, sources, notes) can be changed there directly. The author is typed in at the top; what is still open is listed first.
  **Print** makes two pictures first (the block with the network in 2071–2100, and the exploded view), then prints on A4 landscape: the pictures, then the tables, with page numbers; the list of what is still open is left out.
- **How it works:** a short guide with pictures, from the start screen or the ⋯ menu.
- **Data and references:** bottom right of the legend; every source and note about the data is there.
- **Elements S / M / L** sets the size of the boxes; it and the spread of the exploded view are remembered in this browser.

## What students can and cannot change

- **Given:** ecosystems (IUCN Global Ecosystem Typology 2.0, filter by biome) and species (GBIF records inside the block). A species is shown as flora (tree) or fauna (bird).
- **Presets plus their own:** hazards, human assets, flows and interventions. *Add your own* in the library; own entries are saved with the report.
- Every element has a free **Notes** field (thoughts, further sources). Notes appear in the field report.

## Checked

- Codes and names of the functional groups in `js/library.js` match the IUCN report (Keith et al. 2020, Global Ecosystem Typology 2.0).
- The demo is the real Pfalz block (100 × 75 km, Blender render, CHELSA climate). Its network is an example, not a study.

## Still open

- The climate ranges behind the climate check are teaching defaults, not IUCN values.
- Risk counts direct threats only: an element does not inherit risk from what it depends on.
- The demo network lives in `demo/pfalz/demo.js`.
- Regions made before generator 1.6 only have SSP3-7.0; running the QGIS script once more adds SSP1-2.6 and SSP5-8.5.
