/* Transitions Atlas — regions: importing a region package, keeping it on this computer, the demo.

   A region package is a folder (or a zip of it) of pre-named PNGs plus region.json:
     layer_terrain.png · layer_hydrology.png · layer_vegetation.png · layer_temperature_1981-2010.png (… 2041-2070, 2071-2100)
     data_temperature.png · data_rain_year.png · data_rain_summer.png · data_landcover.png · species.json
   The tool recognises each file by its name, so nothing has to be assigned by hand. */

/* ---------- storage: images in IndexedDB, reports in localStorage, both private to this browser ---------- */
const DB_NAME = "transitions-atlas", DB_STORE = "regions";
function idb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(DB_STORE, { keyPath: "id" });
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function dbOp(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, mode), rq = fn(tx.objectStore(DB_STORE));
    tx.oncomplete = () => { db.close(); res(rq && rq.result); };
    tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
  });
}
const dbPut = rec => dbOp("readwrite", s => s.put(rec));
const dbGet = id => dbOp("readonly", s => s.get(id));
const dbAll = () => dbOp("readonly", s => s.getAll()).catch(() => []);
const dbDel = id => dbOp("readwrite", s => s.delete(id));

const CUR_KEY = "atlas:v3:current";
const getCurrent = () => { try { return JSON.parse(localStorage.getItem(CUR_KEY)); } catch (_) { return null; } };
const setCurrent = c => { try { c ? localStorage.setItem(CUR_KEY, JSON.stringify(c)) : localStorage.removeItem(CUR_KEY); } catch (_) {} };

/* ---------- reading what the user dropped or chose ---------- */
/* A minimal zip reader (stored and deflated entries), so no library is needed. */
async function unzip(file) {
  const buf = await file.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf);
  let i = u8.length - 22;
  while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error("That file is not a zip archive.");
  const n = dv.getUint16(i + 10, true), out = [];
  let p = dv.getUint32(i + 16, true);
  for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const path = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (path.endsWith("/")) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(start, start + csize);
    let data = null;
    if (method === 0) data = raw.slice();
    else if (method === 8 && window.DecompressionStream) data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    if (data) out.push({ path, data });
  }
  return out;
}
/* A dropped folder has to be walked entry by entry. */
function entriesOf(dt) { return [...(dt.items || [])].map(it => it.webkitGetAsEntry ? it.webkitGetAsEntry() : null).filter(Boolean); }
async function walkEntries(entries) {
  const out = [];
  const walk = async (en, path) => {
    if (en.isFile) { const f = await new Promise((res, rej) => en.file(res, rej)); out.push({ path: path + f.name, file: f }); }
    else if (en.isDirectory) {
      const rd = en.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => rd.readEntries(res, rej));
        if (!batch.length) break;
        for (const e of batch) await walk(e, path + en.name + "/");
      }
    }
  };
  for (const en of entries) await walk(en, "");
  return out;
}

/* ---------- recognising the files of a package by name ---------- */
const SLOT_NAMES = { base: "Terrain", hydro: "Hydrology", landcover: "Vegetation", efg: "Ecosystems", temp0: "Temperature " + PER[0], temp1: "Temperature " + PER[1], temp2: "Temperature " + PER[2],
                     prec0: "Precipitation " + PER[0], prec1: "Precipitation " + PER[1], prec2: "Precipitation " + PER[2],
                     v_temp: "temperature values", v_pann: "rainfall values", v_psum: "summer rainfall values", v_lc: "land-cover values" };
/* Files of a further scenario carry its CHELSA id at the end, e.g. layer_temperature_2041-2070_ssp585.png → "temp1@ssp585". */
function slotOf(name) {
  const n0 = name.toLowerCase().replace(/\.[a-z0-9]+$/, ""), m = n0.match(/[_\- ](ssp\d{3})$/);
  if (m) { const s = slotOf0(n0.slice(0, -m[0].length)); return s ? s + "@" + m[1] : null; }
  return slotOf0(n0);
}
function slotOf0(n) {
  if (/^(data|val|value|values)[_\- ]/.test(n)) {
    if (/elev|height|dem($|[_\- ])/.test(n)) return "v_elev";
    if (/temp/.test(n)) return "v_temp";
    if (/summer|psum|warm/.test(n)) return "v_psum";
    if (/rain|precip|pann/.test(n)) return "v_pann";
    if (/ecosystem|efg|iucn/.test(n)) return "v_efg";
    if (/land|class|veg|(^|[_\- ])lc($|[_\- ])/.test(n)) return "v_lc";
    return null;
  }
  if (/context|surround/.test(n)) return "context";
  if (/(^|[_\- ])grid($|[_\- ])/.test(n)) return "grid";
  if (/(^|[_\- ])fade($|[_\- ])/.test(n)) return "fade";
  if (/(^|[_\- ])sides($|[_\- ])/.test(n)) return "sides";
  if (/plates|slice|terrace/.test(n)) return "plates";
  if (/landscape|colou?r_?render/.test(n)) return "landscape";
  if (/terrain|relief/.test(n)) return "base";
  let climate = /temp|heat/.test(n) ? "temp" : /precip|(^|[_\- ])rain/.test(n) ? "prec" : null;
  if (climate) {
    if (climate === "prec" && /summer|warm|quarter/.test(n)) climate = "precs";
    if (/2071|2100|late/.test(n)) return climate + 2;
    if (/2041|2070|mid/.test(n)) return climate + 1;
    if (/1981|2010|1991|2020|today|baseline|present/.test(n)) return climate + 0;
    const m = n.match(/(?:^|[_\- ])([123])$/);
    return m ? climate + (+m[1] - 1) : null;
  }
  if (/hydro|water|river/.test(n)) return "hydro";
  if (/ecosystem|efg|iucn/.test(n)) return "efg";
  if (/veg|land.?cover|landuse/.test(n)) return "landcover";
  if (/terrain|base|relief|block/.test(n)) return "base";
  return null;
}
function recognise(files) {
  const base = p => p.split("/").pop();
  files = files.filter(f => !/(^|\/)(__MACOSX\/|\._|\.DS_Store|Thumbs\.db)/.test(f.path) && !base(f.path).startsWith("."));
  /* If several folders were given, use the one that holds region.json (or else the terrain image). */
  const dirOf = p => p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "";
  const anchor = files.find(f => base(f.path).toLowerCase() === "region.json") || files.find(f => /\.(png|jpe?g|webp)$/i.test(f.path) && slotOf(base(f.path)) === "base");
  if (anchor) { const d = dirOf(anchor.path); files = files.filter(f => dirOf(f.path) === d); }
  const out = { slots: {}, metaFile: null, speciesFile: null, ignored: [], folder: anchor ? dirOf(anchor.path).replace(/\/$/, "").split("/").pop() : "" };
  for (const f of files) {
    const b = base(f.path), lower = b.toLowerCase();
    if (lower === "region.json") out.metaFile = f;
    else if (lower === "species.json") out.speciesFile = f;
    else if (/\.(png|jpe?g|webp)$/i.test(b)) { const s = slotOf(b); if (s && !out.slots[s]) out.slots[s] = f; else out.ignored.push(b); }
  }
  return out;
}
const bytesOf = async f => f.data ? f.data : new Uint8Array(await f.file.arrayBuffer());
const mimeOf = n => /\.jpe?g$/i.test(n) ? "image/jpeg" : /\.webp$/i.test(n) ? "image/webp" : "image/png";

/* Takes whatever was chosen (a zip, a folder, loose files), stores it as a region and returns the stored record. */
/* ---------- regions that lie next to the page (regions/index.json): nobody has to import anything ----------
   The list is written by the region generator. A region is downloaded once and then kept in this browser like an
   imported one; "stamp" tells when the copy on the website is newer than the copy in the browser. */
let HOSTED = null;
async function hostedRegions(wait) {
  if (HOSTED) return HOSTED;
  if (!/^https?:$/.test(location.protocol)) return (HOSTED = []);          // opened from a folder: the browser can't read the list
  try {
    const ctl = new AbortController(), t = wait ? setTimeout(() => ctl.abort(), wait) : 0;
    const r = await fetch("regions/index.json", { cache: "no-store", signal: ctl.signal });
    clearTimeout(t);
    const d = r.ok ? await r.json() : null;
    HOSTED = d && Array.isArray(d.regions) ? d.regions.filter(x => x && x.id && Array.isArray(x.files) && x.files.length) : [];
  } catch (_) { return []; }                                               // offline or too slow: ask again next time
  return HOSTED;
}
async function importHosted(entry, onProgress) {
  const names = entry.files.slice(), list = [], n = names.length;
  let done = 0;
  const one = async () => {
    while (names.length) {
      const name = names.shift();
      const r = await fetch(`regions/${encodeURIComponent(entry.id)}/${encodeURIComponent(name)}?v=${encodeURIComponent(entry.stamp || "")}`);
      if (!r.ok) throw new Error(name + " is missing on the website");
      list.push({ path: name, data: new Uint8Array(await r.arrayBuffer()) });
      onProgress && onProgress(++done, n);
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  return importPackage(list, { id: entry.id, stamp: entry.stamp || "", hosted: true });
}

async function importPackage(list, from) {
  if (!list.length) throw new Error("Nothing was selected.");
  const zips = list.filter(f => /\.zip$/i.test(f.path));
  if (zips.length && !list.some(f => /\.(png|json)$/i.test(f.path))) {
    list = await unzip(zips[0].file);
    if (!list.length) throw new Error("The zip is empty, or this browser can't unpack it. Unzip it and choose the folder instead.");
  }
  const rec = recognise(list);
  if (!rec.slots.base) throw new Error("No terrain image found. A region folder needs at least a file named layer_terrain.png.");
  let meta = {}, species = null;
  if (rec.metaFile) { try { meta = JSON.parse(new TextDecoder().decode(await bytesOf(rec.metaFile))); } catch (_) { meta = {}; } }
  if (rec.speciesFile) { try { species = JSON.parse(new TextDecoder().decode(await bytesOf(rec.speciesFile))); } catch (_) {} }
  const files = {};
  for (const k in rec.slots) files[k] = { name: rec.slots[k].path.split("/").pop(), type: mimeOf(rec.slots[k].path), buf: (await bytesOf(rec.slots[k])).slice().buffer };
  const bmp = await createImageBitmap(new Blob([files.base.buf], { type: files.base.type }));
  const im = meta.image || {};
  const size = im.width > 0 && im.height > 0 && Math.abs(im.width / im.height - bmp.width / bmp.height) < 0.02 ? [+im.width, +im.height] : [bmp.width, bmp.height];
  bmp.close && bmp.close();
  const rawId = String(meta.id || rec.folder || "my-region").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "my-region";
  const record = { id: from && from.id || rawId, name: meta.name || rec.folder || "My region", meta, species, files, size, when: Date.now(), ignored: rec.ignored,
                   hosted: !!(from && from.hosted), stamp: from && from.stamp || "" };
  try { await dbPut(record); } catch (_) { record.unsaved = true; }      // e.g. private browsing: usable now, gone when the tab closes
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // ask the browser to keep this data
  return record;
}

/* ---------- turning a stored record (or the demo bundle) into the region object the tool works with ---------- */
/* Climate layers, value sheets and their encoding for every scenario the package has. The unsuffixed files belong to
   the scenario named in region.json; a further scenario reuses the 1981–2010 files, which are the same for all. */
function scenarioSets(m, u, slots) {
  const d = m.data || {}, base = (SCENARIOS.find(x => x.label === m.scenario) || SCENARIOS[1]);
  const enc = dd => ({ temp: { s: +(dd.temperature || {}).scale || 0.1, o: +(dd.temperature || {}).offset || 0 }, pann: { s: +(dd.rain_year || {}).scale || 5 }, psum: { s: +(dd.rain_summer || {}).scale || 2 } });
  const one = sfx => {
    const v = k => u(k + sfx) || (sfx && /0$/.test(k) ? u(k) : null);
    return { layers: { temp: [v("temp0"), v("temp1"), v("temp2")], prec: [v("prec0"), v("prec1"), v("prec2")], precs: [v("precs0"), v("precs1"), v("precs2")] },
             values: { temp: v("v_temp"), pann: v("v_pann"), psum: v("v_psum") } };
  };
  const out = {};
  out[base.label] = Object.assign(one(""), { enc: enc(d) });
  const extra = (m.scenarios && typeof m.scenarios === "object") ? m.scenarios : {};
  for (const sc of SCENARIOS) {
    if (sc.label === base.label) continue;
    const has = slots ? slots.some(k => k.endsWith("@" + sc.id)) : !!u("temp1@" + sc.id);
    if (!has) continue;
    const st = Object.assign(one("@" + sc.id), { enc: enc((extra[sc.label] || {}).data || d) });
    if (st.layers.temp[1] || st.layers.prec[1] || st.layers.precs[1]) out[sc.label] = st;
  }
  return out;
}

const DEFAULT_TEMP_SCALE = { min: 0, max: 20, ramp: [[0, [49, 104, 172]], [0.25, [120, 175, 210]], [0.45, [245, 236, 200]], [0.65, [246, 176, 110]], [0.85, [222, 90, 70]], [1, [150, 30, 50]]] };
let blobUrls = [];
function makeRegion(o) {          // o: { id, name, meta, size, url(slot), slots, species, demo }
  const m = o.meta || {}, d = m.data || {}, s = m.sources || {}, u = o.url;
  const scen = scenarioSets(m, u, o.slots), first = scen[Object.keys(scen)[0]];
  const okBox = Array.isArray(m.bbox) && m.bbox.length === 4 && m.bbox.every(n => n !== null && isFinite(+n));
  const classes = Array.isArray(m.landcover_classes) ? m.landcover_classes : [];
  return {
    id: o.id, name: o.name, demo: !!o.demo, sample: !!m.sample, student: m.student || "",
    extent: Array.isArray(m.extent_km) ? `${m.extent_km[0]} × ${m.extent_km[1]} km` : "", extentKm: Array.isArray(m.extent_km) ? m.extent_km.map(Number) : null,
    bbox: okBox ? m.bbox.map(Number) : null, size: o.size,
    layers: Object.assign({ base: u("base"), landscape: u("landscape"), context: u("context"), grid: u("grid"), fade: u("fade"), sides: u("sides"), efg: u("efg"), landcover: u("landcover"), hydro: u("hydro") }, first.layers),
    contextBox: m.context && Array.isArray(m.context.box) && m.context.box.length === 4 ? m.context.box.map(Number) : null,
    gridBox: m.grid && Array.isArray(m.grid.box) && m.grid.box.length === 4 ? m.grid.box.map(Number) : null,
    gridKm: m.grid && +m.grid.km || 5, continuous: !!(m.context && m.context.continuous),
    outline: Array.isArray(m.outline) ? m.outline.filter(pl => Array.isArray(pl) && pl.length > 1) : null,
    blockOutline: Array.isArray(m.block_outline) ? m.block_outline.filter(pl => Array.isArray(pl) && pl.length > 1) : null,
    values: Object.assign({ lc: u("v_lc"), efg: u("v_efg"), elev: u("v_elev") }, first.values),
    scen, scenarioLabels: SCENARIOS.map(x => x.label).filter(l => scen[l]),
    efg: Array.isArray(m.ecosystem_classes) ? m.ecosystem_classes : [],
    enc: Object.assign({ elev: { s: +(d.landcover || {}).elevation_scale || 4 }, elevf: { s: +(d.elevation || {}).scale || 0.1, o: isFinite(+(d.elevation || {}).offset) ? +(d.elevation || {}).offset : -1000 } }, first.enc),
    tempScale: m.temperature_scale && m.temperature_scale.ramp ? m.temperature_scale : DEFAULT_TEMP_SCALE,
    precScale: m.precipitation_scale && m.precipitation_scale.ramp ? m.precipitation_scale : null,
    precsScale: m.precipitation_summer_scale && m.precipitation_summer_scale.ramp ? m.precipitation_summer_scale : null,
    center: Array.isArray(m.center) ? m.center : null, crs: m.crs || "", generated: m.generated || "", generator: m.generator || "",
    landcover: classes, landcoverClasses: classes.map(c => c.name),
    corners: m.corners || null, camera: m.camera || null,
    sources: { base: s.terrain || "", efg: s.ecosystems || "", landcover: s.vegetation || "", temp: s.temperature || "", prec: s.precipitation || s.temperature || "", hydro: s.hydrology || "", network: "Everything you place and connect.", readout: s.readout || "" },
    species: o.species && Array.isArray(o.species.groups) ? o.species : null, warnings: m.warnings || [],
    towns: townsOf(m)
  };
}
/* Towns of the block, as the generator found them (name, people, seat of government, place in the picture). */
function townsOf(m) {
  if (!Array.isArray(m.towns)) return null;
  const ids = new Set();
  return m.towns.filter(t => t && t.name && isFinite(+t.u) && isFinite(+t.v)).map(t => {
    let id = String(t.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "town";
    while (ids.has(id)) id += "-2";
    ids.add(id);
    return { id, name: String(t.name), pop: +t.pop || 0, seat: !!t.seat, capital: t.capital || "", u: +t.u, v: +t.v, hidden: !!t.hidden,
             role: t.role || "", popNote: t.popNote || "", source: t.source || "" };
  });
}
function regionFromRecord(rec) {
  blobUrls.forEach(u => URL.revokeObjectURL(u)); blobUrls = [];
  const url = slot => { const f = rec.files[slot]; if (!f) return null; const u = URL.createObjectURL(new Blob([f.buf], { type: f.type })); blobUrls.push(u); return u; };
  return makeRegion({ id: rec.id, name: rec.name, meta: rec.meta, size: rec.size, url, slots: Object.keys(rec.files), species: rec.species });
}

/* ---------- the demo: the Pfalz example, loaded only when asked for, with its own separate report ---------- */
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Could not load " + src)); document.head.appendChild(s); }); }
async function demoRegion() {
  const v = window.ATLAS_V ? "?v=" + window.ATLAS_V : "";
  if (!window.ATLAS_DEMO_PACKAGE) await loadScript("demo/pfalz/region.js" + v);
  if (!window.ATLAS_DEMO) await loadScript("demo/pfalz/demo.js" + v);
  const p = window.ATLAS_DEMO_PACKAGE, m = p.meta, L = m.layers || {}, D = m.data || {};
  const file = { base: L.terrain, landscape: L.landscape, context: (m.context || {}).file, grid: (m.grid || {}).file, fade: (m.fade || {}).file, sides: L.sides, efg: L.ecosystems, v_efg: (D.ecosystems || {}).file, landcover: L.vegetation, hydro: L.hydrology, temp0: (L.temperature || [])[0], temp1: (L.temperature || [])[1], temp2: (L.temperature || [])[2],
                 prec0: (L.precipitation || [])[0], prec1: (L.precipitation || [])[1], prec2: (L.precipitation || [])[2],
                 precs0: (L.precipitation_summer || [])[0], precs1: (L.precipitation_summer || [])[1], precs2: (L.precipitation_summer || [])[2],
                 v_temp: (D.temperature || {}).file, v_pann: (D.rain_year || {}).file, v_psum: (D.rain_summer || {}).file, v_lc: (D.landcover || {}).file };
  for (const sc of SCENARIOS) {                     // further scenarios: same names with the scenario id at the end
    const x = (m.scenarios || {})[sc.label]; if (!x) continue;
    const XL = x.layers || {}, XD = x.data || {}, at = "@" + sc.id;
    [1, 2].forEach(i => { file["temp" + i + at] = (XL.temperature || [])[i]; file["prec" + i + at] = (XL.precipitation || [])[i]; file["precs" + i + at] = (XL.precipitation_summer || [])[i]; });
    file["v_temp" + at] = (XD.temperature || {}).file; file["v_pann" + at] = (XD.rain_year || {}).file; file["v_psum" + at] = (XD.rain_summer || {}).file;
  }
  const url = slot => { const f = file[slot]; return f ? (p.embedded && p.embedded[f]) || p.dir + f + v : null; };
  return makeRegion({ id: m.id, name: m.name, meta: m, size: [m.image.width, m.image.height], url, slots: Object.keys(file).filter(k => file[k]), species: p.species || null, demo: true });
}
