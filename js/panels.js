/* Transitions Atlas — side panels: library (with GBIF), layers, progress, properties, field report */

/* ================= LIBRARY ================= */
let libKind = "efg";
function libItem(html, payload, onRemove) {
  const d = document.createElement("div");
  d.className = "item"; d.draggable = true; d.innerHTML = html;
  d.title = "Drag onto the block, or double-click";
  const drop = () => { const [cx, cy] = viewCentre(); addElement(payload, cx + (Math.random() - 0.5) * 120 * U, cy + (Math.random() - 0.5) * 80 * U); };
  d.addEventListener("dragstart", ev => ev.dataTransfer.setData("text/plain", JSON.stringify(payload)));
  d.addEventListener("dblclick", drop);
  if (onRemove) {
    const x = document.createElement("button");
    x.className = "rm"; x.textContent = "×"; x.title = "Remove from your library (elements already on the block stay)";
    x.addEventListener("click", ev => { ev.stopPropagation(); onRemove(); });
    d.appendChild(x);
  }
  return d;
}
/* What of this kind is already on the block: click to select it there, × to take it off the block. */
function placedList(box, kind) {
  const list = S.entities.filter(e => e.kind === kind);
  if (!list.length) return;
  const h = document.createElement("div"); h.className = "libhead"; h.textContent = `On the block · ${list.length}`; box.appendChild(h);
  for (const e of list) {
    const d = document.createElement("div");
    const on = (sel && sel.t === "e" && sel.id === e.id) || (sel && sel.t === "m" && msel.has(e.id));
    d.className = "item placed" + (on ? " on" : "");
    d.innerHTML = `<span class="ico" style="background:${KINDS[kind].c}">${iconSvg(iconKey(e), 12)}</span><span class="nm">${e.kind === "species" ? `<i>${esc(e.code)}</i>` : e.code ? `<b>${esc(e.code)}</b> ${esc(e.label)}` : esc(e.label)}</span><span class="pst">${esc(e.states[P])}</span>`;
    d.title = "Select it on the block";
    d.onclick = () => { hiddenKinds.delete(kind); select({ t: "e", id: e.id }); buildLib(); };
    const x = document.createElement("button");
    x.className = "rm"; x.textContent = "×"; x.title = "Take it off the block, with its relations (Undo brings it back)";
    x.onclick = ev => { ev.stopPropagation(); removeElements([e.id]); save(); if (sel && (sel.id === e.id || sel.t === "m")) select(null); else render(); buildLib(); };
    d.appendChild(x);
    box.appendChild(d);
  }
}
/* Ecosystems and species are given (IUCN, GBIF). Hazards, human assets, flows and interventions can also be your own. */
const CUSTOM_KINDS = { driver: "hazard", human: "human asset", flow: "flow", intervention: "intervention" };
let efgBiome = "";
function buildLibExtras() {
  const box = $("#libExtra");
  if (libKind === "efg") {
    box.classList.remove("hidden");
    box.innerHTML = `<select id="efgBiomeSel" aria-label="Biome"><option value="">All biomes</option>${EFG_BIOMES.map(b => `<option value="${b.code}" ${b.code === efgBiome ? "selected" : ""}>${b.code} · ${esc(b.name)}</option>`).join("")}</select>`;
    $("#efgBiomeSel").onchange = ev => { efgBiome = ev.target.value; buildLib(); };
  } else if (CUSTOM_KINDS[libKind]) {
    box.classList.remove("hidden");
    box.innerHTML = `<div class="gb-row"><input id="ownName" maxlength="60" placeholder="Add your own" title="Name your own ${CUSTOM_KINDS[libKind]}, then drag it onto the block"><button class="btn" id="ownAdd">Add</button></div>`;
    const add = () => {
      const v = $("#ownName").value.trim();
      if (!v) return;
      if (!S.custom[libKind].some(x => x.toLowerCase() === v.toLowerCase())) { S.custom[libKind].unshift(v); save(); }
      buildLibExtras(); buildLib();
    };
    $("#ownAdd").onclick = add; $("#ownName").onkeydown = ev => { if (ev.key === "Enter") add(); };
  } else { box.classList.add("hidden"); box.innerHTML = ""; }
}
function buildLibTabs() {
  $("#libTabs").innerHTML = Object.keys(KINDS).map(k => `<button data-k="${k}" class="${k === libKind ? "on" : ""}">${KINDS[k].label}</button>`).join("");
  $$("#libTabs button").forEach(b => b.onclick = () => { libKind = b.dataset.k; buildLibTabs(); buildLibExtras(); buildLib(); });
}
function buildLib() {
  const box = $("#lib"), q = $("#q").value.trim().toLowerCase();
  const hit = s => !q || s.toLowerCase().includes(q);
  const head = t => { const h = document.createElement("div"); h.className = "libhead"; h.textContent = t; box.appendChild(h); };
  box.innerHTML = "";
  $("#q").placeholder = libKind === "species" ? "Filter the list" : "Search " + KINDS[libKind].label.toLowerCase();
  $("#gbifBox").classList.toggle("hidden", libKind !== "species");
  placedList(box, libKind);
  const start = box.children.length;

  if (libKind === "efg") {
    for (const b of EFG_BIOMES.filter(x => !efgBiome || x.code === efgBiome)) {
      const rows = b.groups.filter(g => hit(g[0] + " " + g[1] + " " + b.name));
      if (!rows.length) continue;
      head(`${b.code} · ${b.name}`);
      for (const g of rows) box.appendChild(libItem(
        `<span class="dot" style="background:${REALMS[b.realm].c}"></span><span class="code">${g[0]}</span><span class="nm">${esc(g[1])}</span>`,
        { kind: "efg", code: g[0], label: g[1], realm: b.realm }));
    }
  } else if (libKind === "species") {
    buildSpeciesList(hit);
  } else if (libKind === "driver") {
    const own = S.custom.driver.filter(hit);
    if (own.length) head("Your own");
    for (const l of own) box.appendChild(libItem(
      `<span class="dot" style="background:${KINDS.driver.c}"></span><span class="nm">${esc(l)}</span>`,
      { kind: "driver", label: l, cls: "Your own", regional: false }, () => { S.custom.driver = S.custom.driver.filter(x => x !== l); save(); buildLib(); }));
    for (const c of DRIVER_CLASSES) {
      const rows = c.items.filter(i => hit(i.label + " " + c.name));
      if (!rows.length) continue;
      head(c.name);
      for (const i of rows) box.appendChild(libItem(
        `<span class="dot" style="background:${KINDS.driver.c}"></span><span class="nm">${esc(i.label)}</span>${i.regional ? `<span class="tag">climate</span>` : ""}`,
        { kind: "driver", label: i.label, cls: c.name, regional: !!i.regional }));
    }
  } else {
    const list = { human: HUMAN_ASSETS, flow: FLOWS, intervention: INTERVENTIONS }[libKind], kind = libKind;
    const own = S.custom[kind].filter(hit);
    if (own.length) head("Your own");
    for (const l of own) box.appendChild(libItem(
      `<span class="dot" style="background:${KINDS[kind].c}"></span><span class="nm">${esc(l)}</span>`, { kind, label: l },
      () => { S.custom[kind] = S.custom[kind].filter(x => x !== l); save(); buildLib(); }));
    head("Presets");
    for (const l of list.filter(hit)) box.appendChild(libItem(
      `<span class="dot" style="background:${KINDS[kind].c}"></span><span class="nm">${esc(l)}</span>`, { kind, label: l }));
  }
  if (box.children.length === start) box.insertAdjacentHTML("beforeend", `<p class="empty">Nothing matches.</p>`);
}

/* ---------- species ----------
   A region package can bring its own list (GBIF records inside the block, fetched when the package was made),
   so a whole class can work without sending a single request. A live query of GBIF is still one click away. */
const GBIF = "https://api.gbif.org/v1";
const gbif = { group: 0, threatened: false, state: "idle", items: [], total: 0, err: "", live: false };
const GC_KEY = "atlas:v3:gbif";
let gcache = {};
try { gcache = JSON.parse(localStorage.getItem(GC_KEY)) || {}; } catch (_) {}
function gcacheSave() {
  try { const ks = Object.keys(gcache); for (const k of ks.slice(0, Math.max(0, ks.length - 800))) delete gcache[k]; localStorage.setItem(GC_KEY, JSON.stringify(gcache)); } catch (_) {}
}
/* At most four requests at a time, and a pause when GBIF answers "too many requests". */
let gActive = 0;
const gQueue = [];
const gslot = () => new Promise(res => { const go = () => { gActive++; res(); }; gActive < 4 ? go() : gQueue.push(go); });
const gdone = () => { gActive--; const n = gQueue.shift(); if (n) n(); };
async function gget(url) {
  await gslot();
  try {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url);
      if (r.status === 429 && attempt < 3) { await new Promise(res => setTimeout(res, (+r.headers.get("Retry-After") || 2 + attempt * 3) * 1000)); continue; }
      if (r.status === 204 || r.status === 404) return null;
      if (!r.ok) throw new Error(r.status === 429 ? "GBIF is busy, try again in a minute" : "GBIF answered " + r.status);
      return await r.json();
    }
  } finally { gdone(); }
}
function packageSpecies() {
  const grp = R.species && R.species.groups.find(g => g.label === GBIF_GROUPS[gbif.group].label);
  if (!grp) return null;
  return { total: grp.total || 0, items: (grp.species || []).filter(x => !gbif.threatened || x.threatened || ["VU", "EN", "CR"].includes(x.rl))
    .map(x => ({ key: x.key, name: x.name, common: x.common || "", group: x.group || "", rl: RED_LIST[x.rl] ? x.rl : null, count: x.count == null ? null : x.count })) };
}
/* Shows the package's list when there is one; asks GBIF only when told to (live = true) or when there is no list. */
function gbifShow(live) {
  const pk = live ? null : packageSpecies();
  if (!pk) return gbifQuery();
  gbif.items = pk.items; gbif.total = pk.total; gbif.state = "done"; gbif.live = false; buildLib();
}
async function gbifSpecies(key, count) {
  if (gcache["s" + key]) return Object.assign({}, gcache["s" + key], { count });
  const [sp, rl, vn] = await Promise.all([
    gget(`${GBIF}/species/${key}`).catch(() => null),
    gget(`${GBIF}/species/${key}/iucnRedListCategory`).catch(() => null),
    gget(`${GBIF}/species/${key}/vernacularNames?limit=200`).catch(() => null)
  ]);
  if (!sp) return null;
  /* English names in GBIF come from many sources and some are mislabelled, so take the one used most often. */
  const tally = {};
  for (const v of (vn && vn.results) || []) if (v.language === "eng" && v.vernacularName) {
    const k = v.vernacularName.trim().toLowerCase(); (tally[k] = tally[k] || { n: 0, label: v.vernacularName.trim() }).n++;
  }
  const best = Object.values(tally).sort((a, b) => b.n - a.n)[0];
  const item = { key, name: sp.canonicalName || sp.species || sp.scientificName, common: best ? best.label.replace(/^./, c => c.toUpperCase()) : "",
                 group: sp.class || sp.order || sp.phylum || sp.kingdom || "", rl: rl && RED_LIST[rl.code] ? rl.code : null,
                 taxon: sp.kingdom === "Animalia" ? "fauna" : sp.kingdom ? "flora" : null };
  gcache["s" + key] = item;
  return Object.assign({}, item, { count });
}
async function gbifQuery() {
  if (!S.region.bbox) return status("This region has no coordinates, so GBIF can't be asked");
  const g = GBIF_GROUPS[gbif.group], [la0, la1, lo0, lo1] = S.region.bbox;
  gbif.state = "loading"; gbif.err = ""; gbif.live = true; buildLib();
  try {
    const keys = g.keys;
    /* observations only: museum specimens, fossils and zoo or garden collections are left out */
    let url = `${GBIF}/occurrence/search?limit=0&facet=speciesKey&facetLimit=20&hasCoordinate=true&occurrenceStatus=PRESENT&basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION&basisOfRecord=OBSERVATION`
            + `&decimalLatitude=${la0},${la1}&decimalLongitude=${lo0},${lo1}` + keys.map(k => `&taxonKey=${k}`).join("");
    if (gbif.threatened) url += "&iucnRedListCategory=VU&iucnRedListCategory=EN&iucnRedListCategory=CR";
    const j = await gget(url);
    const counts = j && j.facets && j.facets[0] ? j.facets[0].counts : [];
    gbif.total = j ? j.count : 0;
    const items = await Promise.all(counts.map(c => gbifSpecies(c.name, c.count)));
    gbif.items = items.filter(Boolean); gbif.state = "done"; gcacheSave();
  } catch (err) {
    gbif.state = "error"; gbif.err = err && err.message ? err.message : String(err);
  }
  buildLib();
}
async function gbifAddByName(name) {
  name = name.trim(); if (!name) return;
  $("#gbifName").disabled = true;
  try {
    const m = await gget(`${GBIF}/species/match?name=${encodeURIComponent(name)}`);
    if (!m || !m.usageKey || m.matchType === "NONE") { status("GBIF found no species called “" + name + "”"); return; }
    const it = await gbifSpecies(m.speciesKey || m.usageKey, null);
    if (it) { gbif.items = [it].concat(gbif.items.filter(x => x.key !== it.key)); if (gbif.state !== "done") gbif.state = "done"; $("#gbifName").value = ""; buildLib(); }
  } catch (_) { status("Couldn't reach GBIF"); }
  finally { $("#gbifName").disabled = false; }
}
function buildGbifBox() {
  const own = !!R.species;
  $("#gbifBox").innerHTML = `
    <div class="gb-t">Recorded in this block</div>
    <div class="gb-row"><select id="gbifGroup">${GBIF_GROUPS.map((g, i) => `<option value="${i}" ${i === gbif.group ? "selected" : ""}>${g.label}</option>`).join("")}</select>
      <button class="btn ${own ? "" : "dark"}" id="gbifGo" title="${own ? "Ask GBIF again, now" : "Ask GBIF for the species recorded inside this block"}">${own ? "Live" : "Query"}</button></div>
    <label class="gb-chk"><input type="checkbox" id="gbifThr" ${gbif.threatened ? "checked" : ""}> Threatened only (VU, EN, CR)</label>
    <div class="gb-row"><input id="gbifName" placeholder="Add by scientific name"><button class="btn" id="gbifAdd">Add</button></div>`;
  $("#gbifGroup").onchange = ev => { gbif.group = +ev.target.value; if (own) gbifShow(false); };
  $("#gbifThr").onchange = ev => { gbif.threatened = ev.target.checked; if (own) gbifShow(false); };
  $("#gbifGo").onclick = () => gbifShow(true);
  $("#gbifAdd").onclick = () => gbifAddByName($("#gbifName").value);
  $("#gbifName").onkeydown = ev => { if (ev.key === "Enter") gbifAddByName(ev.target.value); };
}
function buildSpeciesList(hit) {
  const box = $("#lib");
  const note = t => { const p = document.createElement("p"); p.className = "empty"; p.innerHTML = t; box.appendChild(p); };
  const badge = code => code ? `<span class="rl" style="background:${RED_LIST[code].bg};color:${RED_LIST[code].fg}" title="${RED_LIST[code].name} · IUCN Red List, global">${code}</span>` : "";
  if (gbif.state === "idle" && R.species) { const pk = packageSpecies(); if (pk) { gbif.items = pk.items; gbif.total = pk.total; gbif.state = "done"; gbif.live = false; } }
  if (gbif.state === "loading") return note("Asking GBIF…");
  if (gbif.state === "done") {
    if (!gbif.items.length) return note(gbif.threatened ? "No threatened species of this group are listed for the block." : "GBIF has no records for this group inside the block.");
    const tx = GBIF_GROUPS[gbif.group].taxon;
    for (const it of gbif.items.filter(it => hit(it.name + " " + it.common))) {
      const taxon = it.taxon || tx;
      box.appendChild(libItem(
        `<span class="ico" style="background:${KINDS.species.c}">${iconSvg(taxon, 12)}</span><span class="nm"><i>${esc(it.name)}</i><br><span class="sub">${esc(it.common || it.group)}${it.count != null ? " · " + it.count.toLocaleString("en") + " records" : ""}</span></span>${badge(it.rl)}`,
        { kind: "species", taxon, code: it.name, label: it.common || it.group, gbifKey: it.key, rl: it.rl ? { code: it.rl, scope: "global", src: "IUCN Red List category, via GBIF" } : null }));
    }
    return;
  }
  if (gbif.state === "error") note(`<span class="warn">Couldn't reach GBIF (${esc(gbif.err)}).</span>`);
  else note("Choose a group and press Query.");
  const head = document.createElement("div"); head.className = "libhead"; head.textContent = "Starter list"; box.appendChild(head);
  for (const s of SAMPLE_SPECIES.filter(s => hit(s[0] + " " + s[1]))) box.appendChild(libItem(
    `<span class="ico" style="background:${KINDS.species.c}">${iconSvg(s[2], 12)}</span><span class="nm"><i>${s[0]}</i><br><span class="sub">${s[1]}</span></span>`,
    { kind: "species", taxon: s[2], code: s[0], label: s[1] }));
}

/* ================= LAYERS ================= */
const LAYER_META = {
  towns:     { name: "Settlements",   cls: "b-obs",  badge: "Observed" },
  efg:       { name: "Ecosystems",    cls: "b-inf",  badge: "IUCN groups · inferred" },
  landcover: { name: "Vegetation",    cls: "b-obs",  badge: "Observed" },
  temp:      { name: "Temperature",   cls: "b-proj", badge: "Projected" },
  prec:      { name: "Precipitation", cls: "b-proj", badge: "Projected" },
  hydro:     { name: "Hydrology",     cls: "b-obs",  badge: "Observed" },
  base:      { name: "Terrain",       cls: "b-obs",  badge: "Base render" },
  grid:      { name: "Grid",          cls: "b-obs",  badge: "Map grid" },
  network:   { name: "Network",       cls: "b-inf",  badge: "Your links" }
};
const layerOpen = new Set();   // layers whose legend is open, for this visit
function buildLayers() {
  const rampOf = sc => `<div class="ramp" style="background:linear-gradient(90deg,${sc.ramp.map(([t, c]) => `rgb(${c.join(",")}) ${Math.round(t * 100)}%`).join(",")})"></div>
    <div class="rampl"><span>${sc.min} ${sc.unit || "°C"}</span><span>${sc.max} ${sc.unit || "°C"}</span></div>`;
  const lcLegend = () => {
    const cl = R.landcover.map((c, i) => Object.assign({ i }, c)).filter(c => c.i > 0 && c.name && c.color && (c.share == null || c.share >= 0.3)).sort((x, y) => (y.share || 0) - (x.share || 0));
    return cl.length ? `<div class="lcleg">${cl.map(c => `<span title="${c.share != null ? c.share + " % of the block" : ""}"><i style="background:rgb(${c.color.join(",")})"></i>${esc(c.name)}</span>`).join("")}</div>` : "";
  };
  const efgLegend = () => {
    const cl = R.efg.filter(c => c.code && (c.share == null || c.share >= 0.3)).sort((x, y) => (y.share || 0) - (x.share || 0));
    return cl.length ? `<div class="lcleg one">${cl.map(c => `<span title="${esc(efgName(c.code, c.name))}${c.share != null ? " · " + c.share + " % of the block" : ""}"><i style="background:rgb(${c.color.join(",")})"></i><b>${esc(c.code)}</b>&nbsp;${esc(efgName(c.code, c.name))}</span>`).join("")}</div>` : "";
  };
  const precBox = () => {
    const both = R.layers.prec.some(Boolean) && R.layers.precs.some(Boolean), now = precNow(), sc = now === "precs" ? R.precsScale : R.precScale;
    return (both ? `<div class="seg mini" id="precSeg"><button data-m="summer" class="${now === "precs" ? "on" : ""}" title="Rain in the warmest three months">Summer</button><button data-m="year" class="${now === "prec" ? "on" : ""}" title="Rain per year">Whole year</button></div>` : "") + (sc ? rampOf(sc) : "");
  };
  const order = ["towns", "efg", "landcover", "temp", "prec", "hydro", "base", "grid", "network"];
  const modes = baseModes();
  const baseSeg = () => modes.length > 1 ? `<div class="seg mini" id="baseSeg">${modes.map(([m, l]) => `<button data-m="${m}" class="${baseMode() === m ? "on" : ""}" title="${{ clay: "White clay model", landscape: "The land as it looks from the air; switches off the map layers that colour the block" }[m]}">${l}</button>`).join("")}</div>` : "";
  $("#layerList").innerHTML = `
    <div class="exrow"><span>Exploded view</span><button class="sw ${exploded ? "on" : ""}" id="swEx" aria-label="Exploded view"></button></div>` +
    order.filter(k => hasLayer(k)).map(k => {
      const m = LAYER_META[k], s = LS[k], on = layerOn(k);
      const det = `${k === "temp" ? rampOf(R.tempScale) : ""}${k === "prec" ? precBox() : ""}${k === "landcover" ? lcLegend() : ""}${k === "efg" ? efgLegend() : ""}${k === "base" ? baseSeg() : ""}${k === "towns" ? townsLegend() : ""}`;
      const open = det && layerOpen.has(k);
      return `<div class="layer ${on ? "" : "is-off"} ${open ? "open" : ""}" data-k="${k}">
        <div class="top"><input type="checkbox" ${s.on ? "checked" : ""} aria-label="Show ${m.name}"><span class="name">${m.name}</span><span class="badge ${m.cls}">${k === "grid" && R.gridKm ? R.gridKm + " km squares" : m.badge}</span>${det ? `<button class="lx" aria-expanded="${open}" title="${open ? "Hide" : "Show"} the legend" aria-label="Legend of ${m.name}"><svg viewBox="0 0 12 12" width="11" height="11"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ""}</div>
        ${det ? `<div class="ldet">${det}</div>` : ""}
        <div class="slider"><input type="range" min="0" max="100" value="${Math.round(s.op * 100)}" aria-label="Opacity of ${m.name}"><span>${Math.round(s.op * 100)}%</span></div></div>`;
    }).join("");
  $("#swEx").onclick = () => setExploded(!exploded);
  wireTownsLegend();
  $$("#precSeg button").forEach(b => b.onclick = () => { precMode = b.dataset.m; buildLayers(); applyLayers(); });
  $$("#baseSeg button").forEach(b => b.onclick = () => { setBaseMode(b.dataset.m); buildLayers(); });
  $$("#layerList .layer").forEach(d => {
    const k = d.dataset.k, s = LS[k];
    d.querySelector("input[type=checkbox]").onchange = ev => {
      s.on = ev.target.checked;
      /* ecosystems, vegetation, temperature and precipitation each colour the whole block, so on the flat block one shows at a time */
      if (s.on && !exploded && SURFACE.includes(k)) SURFACE.filter(c => c !== k).forEach(c => LS[c].on = false);
      buildLayers(); applyLayers();
    };
    const lx = d.querySelector(".lx");
    if (lx) lx.onclick = () => { layerOpen.has(k) ? layerOpen.delete(k) : layerOpen.add(k); const o = layerOpen.has(k); d.classList.toggle("open", o); lx.setAttribute("aria-expanded", o); lx.title = (o ? "Hide" : "Show") + " the legend"; };
    d.querySelector("input[type=range]").oninput = ev => { s.op = ev.target.value / 100; d.querySelector(".slider span").textContent = ev.target.value + "%"; applyLayers(); };
  });
}

/* ================= PROGRESS ================= */
function buildProgress() {
  const steps = progress();
  $("#paneProgress").innerHTML = `
    <div class="libhead" style="margin-top:2px">Sessions</div>
    <div class="steps">${steps.map(s => `<div class="step ${s.ok ? "ok" : ""}"><span class="n">${s.ok ? "✓" : s.n}</span><div><div class="st">${esc(s.t)}</div><div class="stask">${esc(s.task)}</div><div class="sd">${s.d}</div></div></div>`).join("")}</div>`;
}
/* Saves without rebuilding the panel the user is typing in. */
function saveQuiet() { const f = refreshChrome; refreshChrome = footer; save(true); refreshChrome = f; }

/* ================= PROPERTIES ================= */
/* The ecosystem group under a point, with its biome, named as the IUCN typology names them. */
function efgLine(v) {
  if (!v || !v.efg || !v.efg.code) return "";
  const b = biomeOf(v.efg.code);
  return `<div class="efgline"><i style="background:rgb(${(v.efg.color || [200, 200, 200]).join(",")})"></i><div><b>${esc(v.efg.code)}</b> ${esc(efgName(v.efg.code, v.efg.name))}${b && b.code !== v.efg.code ? `<div class="dimtxt">Biome ${esc(b.code)} · ${esc(b.name)}</div>` : ""}</div></div>`;
}
/* Is the block in the area CORINE Land Cover maps (Europe, with the Canaries and the Azores)? */
const inEurope = b => !b || ((b[0] + b[1]) / 2 >= 27 && (b[0] + b[1]) / 2 <= 72 && (b[2] + b[3]) / 2 >= -32 && (b[2] + b[3]) / 2 <= 45);
/* Land cover as the region was built: CORINE is the source meant for Europe; while the EEA server is down WorldCover stands in.
   Outside Europe WorldCover is the source. */
function lcSource(t) {
  t = t || "land cover";
  if (!/^ESA WorldCover/.test(t) || /^CORINE/.test(t)) return t;
  return inEurope(R && R.bbox)
    ? `CORINE Land Cover 2018 (EEA, 100 m) inside Europe, with forest types, farmland, wetland and coastal classes. The EEA server is temporarily down, so this region uses ${t} until it is built again with CORINE.`
    : t;
}
/* 9.572–10.257° N, 84.603–83.686° W */
function coordText(b) {
  if (!b) return "";
  const part = (a, z, pos, neg) => a < 0 && z < 0 ? `${(-a).toFixed(3)}–${(-z).toFixed(3)}° ${neg}` : a >= 0 && z >= 0 ? `${a.toFixed(3)}–${z.toFixed(3)}° ${pos}`
    : `${(-a).toFixed(3)}° ${neg}–${z.toFixed(3)}° ${pos}`;
  return `${part(b[0], b[1], "N", "S")}, ${part(b[2], b[3], "E", "W")}`;
}
function readoutBox(e) {
  const v = sample(e.x, e.y);
  if (!v) return Object.keys(VAL).length ? `<div class="box"><div class="t">At this location</div><div class="small dimtxt">Place it on the terrain to read the local values.</div></div>` : "";
  /* the unit goes with the row's name, so three numbers fit side by side in the narrow panel */
  const row = (lab, arr, f, u) => arr ? `<div class="rk">${lab} <span class="u">${u}</span></div>` + arr.map((x, i) => `<div class="rv ${i === P ? "on" : ""}">${f(x)}</div>`).join("") : "";
  const grid = v.t || v.pa ? `<div class="rgrid"><div></div>${PER.map((p, i) => `<div class="rh ${i === P ? "on" : ""}">${p}</div>`).join("")}
      ${row("Temperature", v.t, x => x.toFixed(1), "°C")}${row("Rain per year", v.pa, x => Math.round(x), "mm")}${row("Summer rain", v.ps, x => Math.round(x), "mm")}</div>` : "";
  const facts = [v.lc ? esc(v.lc) : "", v.flood ? "valley floor by water" : "", v.elev != null ? `about ${Math.round(v.elev)}&nbsp;m` : ""].filter(Boolean).join(" · ");
  return `<div class="box"><div class="t">At this location · ${esc(SCN)}</div>${grid}
    ${facts ? `<div class="small dimtxt" style="margin-top:7px">Land cover: ${facts}</div>` : ""}</div>`;
}
let ccOpen = null;   // climate check opened or closed by hand (null = open only when something is flagged)
/* The climate range of an element: minimum and maximum mean temperature and rain per year, and the source. */
function rangeEdit(e, env, open) {
  const v = (a, i) => env && typeof env[a][i] === "number" ? env[a][i] : "";
  return `<details class="rng" ${open ? "open" : ""}><summary>Climate range</summary>
      <div class="rng-g"><input type="number" data-ev="t0" value="${v("t", 0)}" placeholder="min" aria-label="Minimum °C"><input type="number" data-ev="t1" value="${v("t", 1)}" placeholder="max" aria-label="Maximum °C"><span>°C</span>
      <input type="number" data-ev="p0" value="${v("p", 0)}" placeholder="min" aria-label="Minimum mm"><input type="number" data-ev="p1" value="${v("p", 1)}" placeholder="max" aria-label="Maximum mm"><span>mm</span></div>
      <input id="envSrc" placeholder="Source for this range" value="${esc((e.env && e.env.src) || "")}"></details>`;
}
function climateBox(e) {
  const ck = climateCheck(e);
  if (!ck) return "";
  if (ck.kind === "managed") return `<div class="box"><div class="t">Climate check</div><div class="small">Human-managed: it changes through decisions (irrigation, crop choice, abandonment) more than through climate. Which driver would change it?</div></div>`;
  if (ck.kind === "water") return `<div class="box"><div class="t">Climate check</div><div class="small">Depends on its water regime more than on climate alone. Link it to hydrology and to drivers.</div></div>`;
  if (ck.kind === "norange") return `<div class="box cc"><div class="t">Climate check</div><div class="small">No climate range is set for this group yet. Enter the range of mean temperature and rain per year it grows in, with its source, and it is checked in every period.</div>${rangeEdit(e, ck.env, true)}</div>`;
  const per = [0, 1, 2].map(i => `<span class="${ck.out[i] ? "viol" : ""} ${i === P ? "cur" : ""}">${PER[i]}: ${!presentAt(e, i) ? "not present" : ck.out[i] ? (ck.kind === "range" ? ck.why[i] : "below threshold") : "inside"}</span>`).join("<br>");
  let viz;
  if (ck.kind === "range") {
    /* the axes reach as far as the range and the values need (0-20 °C and 300-1500 mm at least), so a tropical group fits */
    const ts = [ck.env.t[0], ck.env.t[1], ...ck.v.t], ps = [ck.env.p[0], ck.env.p[1], ...ck.v.pa];
    const T0 = Math.min(0, Math.floor(Math.min(...ts) / 5) * 5), T1 = Math.max(20, Math.ceil(Math.max(...ts) / 5) * 5);
    const P0 = Math.min(300, Math.floor(Math.min(...ps) / 100) * 100), P1 = Math.max(1500, Math.ceil(Math.max(...ps) / 500) * 500);
    const ct = t => Math.min(T1, Math.max(T0, t)), cp = p => Math.min(P1, Math.max(P0, p));
    const X = t => 20 + (ct(t) - T0) / (T1 - T0) * 230, Y = p => 130 - (cp(p) - P0) / (P1 - P0) * 115;
    const rect = (en, st, fill, lbl) => { const x = X(en.t[0]), x2 = X(en.t[1]), y = Y(en.p[1]), y2 = Y(en.p[0]); return `<rect x="${x}" y="${y}" width="${Math.max(0, x2 - x)}" height="${Math.max(0, y2 - y)}" ${st} fill="${fill}"/><text x="${x + 3}" y="${y + 10}" font-size="9" fill="#777">${lbl}</text>`; };
    let others = ""; for (const c in CLIMATE_RANGE) if (c !== e.code) others += rect(CLIMATE_RANGE[c], 'stroke="#bbb" stroke-dasharray="3 3"', "none", c);
    const pts = [0, 1, 2].map(i => [X(ck.v.t[i]), Y(ck.v.pa[i])]);
    viz = `<svg viewBox="0 0 260 150" width="100%" class="cviz">${others}${rect(ck.env, 'stroke="#4a7a4a"', "rgba(74,122,74,.12)", e.code)}
      <polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="#6a4fb3" stroke-width="1.5"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === P ? 5 : 3.5}" fill="${ck.out[i] ? "#6a4fb3" : "#fff"}" stroke="#6a4fb3" stroke-width="1.5"/>`).join("")}
      <line x1="20" y1="130" x2="250" y2="130" stroke="#999"/><line x1="20" y1="15" x2="20" y2="130" stroke="#999"/>
      <text x="20" y="143" font-size="9" fill="#888">${T0}</text><text x="250" y="143" font-size="9" fill="#888" text-anchor="end">${T1} °C</text><text x="24" y="12" font-size="9" fill="#888">${P1} mm</text><text x="24" y="127" font-size="9" fill="#888">${P0}</text></svg>`;
  } else {
    viz = `<div class="tv" style="margin:4px 0 6px">${ck.v.ps.map((p, i) => `<div><div class="v" style="color:${ck.out[i] ? "#6a4fb3" : "#161616"}">${Math.round(p)}</div><div class="p">${PER[i]}</div></div>`).join("")}</div><div class="src" style="margin:0 0 6px">Summer rainfall in mm · permanent flow needs about ${ck.sm.min} mm</div>`;
  }
  const sug = ck.first < 0 ? ""
    : `<div class="small" style="margin-top:8px">${ck.kind === "summer" ? `Permanent flow is in doubt from ${PER[ck.first]}. It may become:` : `Leaves its range in ${PER[ck.first]}.${ck.cands.length ? " Groups that fit the new climate:" : " No group in the list fits."}`}</div><div class="row" style="margin-top:6px">${ck.cands.map(c => `<button class="btn" data-tr="${c}">→ ${c}</button>`).join("")}</div>`;
  const edit = ck.kind === "range" ? rangeEdit(e, ck.env, false) : "";
  const open = ccOpen === null ? ck.first >= 0 : ccOpen;
  const head = ck.first < 0 ? "inside its range" : `<span class="viol">${ck.kind === "range" ? "leaves its range in" : "flow in doubt from"} ${PER[ck.first]}</span>`;
  return `<details class="box cc" ${open ? "open" : ""}><summary><span class="t">Climate check</span> · ${head}</summary>${viz}<div class="perlist">${per}</div>${sug}${edit}</details>`;
}
/* Risk is always shown for what can be at risk: ecosystems, species, human assets and flows.
   It is not typed in: it follows from the "threatens" and "mitigates" arrows and the vulnerability rated here. */
const AT_RISK = ["efg", "species", "human", "flow"];
function riskBox(e) {
  if (e.kind === "driver") return "";
  const rk = [0, 1, 2].map(p => riskOf(e, p)), any = rk.some(r => r.lvl >= 0);
  if (!any && !AT_RISK.includes(e.kind)) return "";
  const r = rk[P], own = r.own, pr = own.pr;
  const ownTxt = own.lvl < 0 ? `Nothing threatens it directly in ${PER[P]}.`
    : `Own: threats ${pr.threat}${pr.relief ? " − mitigation " + pr.relief : ""}, × vulnerability ${e.vuln || 2} = ${own.score} → <b>${LEVELS[own.lvl]}</b>.${thrRiskText(e, pr)}`;
  const f = r.from, inhTxt = !f ? "" : ` Inherited: <b>${LEVELS[r.inh]}</b> from ${esc(nameOf(f.e))}, which it depends on (${REL_TYPES[f.r.type].label}, ${INTENSITY[f.r.int[P]]})${f.lost ? ", lost in this period" : ", at " + LEVELS[f.lvl]}.`;
  const now = !any ? `No hazard threatens this yet, and nothing it depends on is at risk. Drag a “threatens” arrow from a hazard to it.`
    : `${PER[P]}: ${ownTxt}${inhTxt}${f && own.lvl >= 0 ? ` The higher counts: <b>${LEVELS[r.lvl]}</b>.` : ""}`;
  return `<div class="box"><div class="t">Risk</div>
    <div class="tv">${rk.map((x, i) => `<div class="${i === P ? "on" : ""}"><div class="lv" style="background:${x.lvl < 0 ? "transparent" : LEVEL_COLORS[x.lvl]};color:${x.lvl > 1 ? "#fff" : "#222"}">${x.lvl < 0 ? "–" : LEVELS[x.lvl]}</div><div class="p">${PER[i]}</div></div>`).join("")}</div>
    <div class="vrow"><label for="iVuln">How vulnerable is it?</label><select id="iVuln">${[1, 2, 3].map(v => `<option value="${v}" ${e.vuln === v ? "selected" : ""}>${LEVELS[v]}</option>`).join("")}</select></div>
    <div class="small" style="margin-top:7px">${now}</div>
    <div class="src">Risk = strength of the threats × vulnerability, lowered by mitigation (1–2 low · 3–5 medium · 6 or more high), or inherited through “supports” and “supplies”: a strong dependence passes the risk on unchanged, a medium one a level lower, a weak one two levels lower, a lost supplier passes on high.${e.thr && e.thr.length ? " A crossed threshold is a climate threat: low when it is crossed by less than 0.5 °C or 5 %, high from 1.5 °C or 15 %; with the climate hazards you drew, only the higher counts." : ""}</div></div>`;
}
function transitionTo(e, code, k) {
  const g = EFGS[code] || { name: code, realm: e.realm };
  const n = migrate({ entities: [{ id: uid("e"), kind: "efg", code, label: g.name, realm: g.realm, x: e.x + 40, y: e.y + 48, states: [0, 1, 2].map(i => i < k ? "absent" : (i === k ? "new" : "present")) }] }).entities[0];
  S.entities.push(n);
  for (let i = k; i < 3; i++) if (e.states[i] === "present") e.states[i] = "declining";
  const v = sample(e.x, e.y);
  S.relations.push({ id: uid("r"), from: e.id, to: n.id, type: "transitions", status: "inferred", int: [0, 1, 2].map(i => i >= k ? 2 : 0), src: "",
    because: v ? `Outside the ${e.code} range in ${PER[k]} (${v.t[k].toFixed(1)} °C, ${Math.round(v.pa[k])} mm).` : "" });
  save(); select({ t: "e", id: n.id });
}
function inspector() {
  const box = $("#inspector");
  if (!sel && loopView) return loopsPanel(box);
  if (!sel) {
    box.innerHTML = `<h2>Start here</h2>
      <ol class="how"><li>Drag elements from the library onto the block.</li>
      <li>Hover an element and drag from one of its dots to another element to connect them. Say why.</li>
      <li>Move the time slider and set what changes.</li>
      <li>Add your intervention and see what it affects.</li></ol>
      <div class="keys"><div><b>Shift</b>-click or draw a box</div><div>select several</div><div><b>Space</b> + drag</div><div>move the view</div><div><b>Delete</b></div><div>remove what is selected</div><div><b>Ctrl Z</b></div><div>undo</div>${ADV ? "<div><b>R</b></div><div>read the values under the pointer</div>" : ""}</div>`;
    return;
  }
  if (sel.t === "m") return multiPanel(box);
  if (sel.t === "town") return townPanel(box);
  if (sel.t === "g") return groupPanel(box);
  if (sel.t === "e") {
    const e = byId(sel.id);
    if (!e) { sel = null; return inspector(); }
    const title = e.kind === "species" ? `<i>${esc(e.code)}</i>` : esc(nameOf(e));
    const sub = KINDS[e.kind].one + (e.code ? " · " + esc(e.label) : "") + (e.cls ? " · " + esc(e.cls) : "");
    const grp = groupOf(e.id);
    const taxon = e.kind !== "species" ? "" : `<div class="seg mini taxon" id="iTaxon"><button data-t="flora" class="${e.taxon === "flora" ? "on" : ""}">${iconSvg("flora", 12)} Flora</button><button data-t="fauna" class="${e.taxon !== "flora" ? "on" : ""}">${iconSvg("fauna", 12)} Fauna</button></div>`;
    const rlBox = e.kind !== "species" ? "" : `<div class="box"><div class="t">Threat status</div>
        <div class="rlrow"><select id="rlCode"><option value="">Not set</option>${Object.keys(RED_LIST).map(c => `<option value="${c}" ${e.rl && e.rl.code === c ? "selected" : ""}>${c} · ${RED_LIST[c].name}</option>`).join("")}</select></div>
        <div class="field" style="margin:8px 0 0"><label>Which list?</label><select id="rlScope">${Object.keys(RL_SCOPES).map(s => `<option value="${s}" ${e.rl && e.rl.scope === s ? "selected" : ""}>${RL_SCOPES[s]}</option>`).join("")}</select></div>
        <div class="field" style="margin:8px 0 0"><label>Source</label><input id="rlSrc" value="${esc(e.rl ? e.rl.src : "")}" placeholder="e.g. national red list, year"></div>
        <div class="links">${e.gbifKey ? `<a href="https://www.gbif.org/species/${e.gbifKey}" target="_blank" rel="noopener">GBIF page</a>` : ""}<a href="https://www.iucnredlist.org/search?query=${encodeURIComponent(e.code)}" target="_blank" rel="noopener">IUCN Red List</a></div></div>`;
    box.innerHTML = `<h2>${title}</h2><div class="kind">${sub}${grp ? ` · <button class="linkbtn" id="iGrp">${esc(grp.name)}</button>` : ""}</div>
      ${taxon}${rlBox}
      ${e.kind === "driver" || e.kind === "flow" ? "" : readoutBox(e)}
      ${thresholdsBox(e)}
      ${climateBox(e)}
      ${riskBox(e)}
      <div class="field"><label>State in each period</label><div class="st3">${PER.map(p => `<div class="p">${p}</div>`).join("")}${[0, 1, 2].map(i => `<select data-i="${i}" class="${i === P ? "cur" : ""}">${STATES.map(s => `<option ${s === e.states[i] ? "selected" : ""}>${s}</option>`).join("")}</select>`).join("")}</div></div>
      ${e.code ? "" : `<div class="field"><label>Name</label><input id="iName" value="${esc(e.label)}"></div>`}
      <div class="field"><label>${e.kind === "intervention" ? "What does it do, and how?" : e.kind === "driver" ? "How does it show here?" : "Why this state?"}</label><textarea id="iNote" placeholder="Your reasoning">${esc(e.note)}</textarea></div>
      <div class="field"><label>Source</label><input id="iSrc" value="${esc(e.src)}" placeholder="Where does this come from?"></div>
      <div class="field"><label>Notes</label><textarea id="iMemo" placeholder="Thoughts, further sources, open questions">${esc(e.memo)}</textarea></div>`;
    $$("#inspector .st3 select").forEach(s => s.onchange = ev => { setState(e, +s.dataset.i, ev.target.value); });
    const n = $("#iName"); if (n) n.oninput = ev => { e.label = ev.target.value; save(true); render(); };
    $("#iNote").oninput = ev => { e.note = ev.target.value; save(true); };
    $("#iSrc").oninput = ev => { e.src = ev.target.value; save(true); };
    $("#iMemo").oninput = ev => { e.memo = ev.target.value; save(true); };
    const ig = $("#iGrp"); if (ig) ig.onclick = () => select({ t: "g", id: grp.id });
    $$("#iTaxon button").forEach(b => b.onclick = () => { e.taxon = b.dataset.t; save(); render(); inspector(); buildLib(); });
    const cc = $("#inspector .cc"); if (cc) cc.addEventListener("toggle", () => { ccOpen = cc.open; });
    $$("#inspector [data-tr]").forEach(b => b.onclick = () => transitionTo(e, b.dataset.tr, climateCheck(e).first));
    const baseRange = () => JSON.parse(JSON.stringify(rangeOf(e) || { t: [null, null], p: [null, null] }));
    $$("#inspector [data-ev]").forEach(inp => inp.onchange = () => { const en = baseRange(), k = inp.dataset.ev, v = inp.value.trim() === "" ? null : +inp.value; (k[0] === "t" ? en.t : en.p)[+k[1]] = v; en.src = (e.env && e.env.src) || ""; e.env = en; save(); render(); inspector(); const d = $("#inspector .rng"); if (d) d.open = true; });
    const es = $("#envSrc"); if (es) es.oninput = ev => { e.env = baseRange(); e.env.src = ev.target.value; save(true); };
    const vu = $("#iVuln"); if (vu) vu.onchange = ev => { e.vuln = +ev.target.value; save(); render(); inspector(); };
    wireThresholds(e);
    if (e.kind === "species") {
      const setRl = typing => { const c = $("#rlCode").value; e.rl = c ? { code: c, scope: $("#rlScope").value, src: $("#rlSrc").value } : null; save(typing === true); render(); };
      $("#rlCode").onchange = setRl; $("#rlScope").onchange = setRl; $("#rlSrc").oninput = () => setRl(true);
    }
  } else {
    const r = relById(sel.id);
    if (!r) { sel = null; return inspector(); }
    const a = byId(r.from), b = byId(r.to), st = STATUS[r.status];
    const regional = r.type === "mitigates" && b.kind === "driver" && b.regional;
    box.innerHTML = `<h2>Relation</h2><div class="kind">${esc(nameOf(a))} → ${esc(nameOf(b))}</div>
      ${regional ? `<div class="note warnbox">${esc(nameOf(b))} is a regional climate signal. No single intervention reduces it. Point this arrow at what the intervention protects instead.</div>` : ""}
      <div class="field"><label>What does it do?</label><select id="rT">${Object.keys(REL_TYPES).map(k => `<option value="${k}" ${k === r.type ? "selected" : ""}>${REL_TYPES[k].label}</option>`).join("")}</select></div>
      ${signField(r)}
      <div class="field"><label>How do you know?</label><select id="rS">${Object.keys(STATUS).map(k => `<option value="${k}" ${k === r.status ? "selected" : ""}>${STATUS[k].label}</option>`).join("")}</select><div class="hintline">${st.hint}</div></div>
      <div class="field"><label>Strength in each period</label><div class="st3">${PER.map(p => `<div class="p">${p}</div>`).join("")}${[0, 1, 2].map(i => `<select data-i="${i}" class="${i === P ? "cur" : ""}">${INTENSITY.map((s, k) => `<option value="${k}" ${k === r.int[i] ? "selected" : ""}>${s}</option>`).join("")}</select>`).join("")}</div></div>
      <div class="field"><label>Because <span class="warn" id="rW"></span></label><textarea id="rB" placeholder="Why does this relation exist?">${esc(r.because)}</textarea></div>
      <div class="field"><label>Source <span class="warn" id="rSW"></span></label><input id="rSrc" value="${esc(r.src)}" placeholder="${st.needsSource ? "Dataset, paper, map or observation" : "Optional"}"></div>
      <div class="row"><button class="btn" id="rF">Reverse direction</button><button class="btn danger" id="rD">Delete</button></div>`;
    const flags = () => { $("#rW").textContent = r.because.trim() ? "" : "· required"; $("#rSW").textContent = STATUS[r.status].needsSource && !r.src.trim() ? "· required for " + r.status : ""; };
    flags();
    $("#rT").onchange = ev => { r.type = ev.target.value; save(); render(); inspector(); };
    $("#rS").onchange = ev => { r.status = ev.target.value; save(); render(); inspector(); };
    $$("#inspector .st3 select").forEach(s => s.onchange = ev => { r.int[+s.dataset.i] = +ev.target.value; save(); render(); });
    $("#rB").oninput = ev => { r.because = ev.target.value; flags(); save(true); render(); };
    $("#rSrc").oninput = ev => { r.src = ev.target.value; flags(); save(true); render(); };
    $("#rF").onclick = () => { [r.from, r.to] = [r.to, r.from]; save(); render(); inspector(); };
    wireSign(r);
    $("#rD").onclick = deleteSelected;
  }
}
/* A state set to "lost" in the period on view also ends the game, briefly (see failedState in main.js). */
function setState(e, i, v) {
  const was = e.states[i];
  e.states[i] = v; save(); render(); inspector(); buildLib();
  if (v === "lost" && was !== "lost" && i === P && e.kind !== "driver") failedState([e], true);       // a lost hazard is good news
}
function multiPanel(box) {
  const list = [...msel].map(byId).filter(Boolean);
  box.innerHTML = `<h2>${list.length} elements</h2><div class="kind">Drag one of them to move them all</div>
    <div class="mlist">${list.map(e => `<button class="rrow" data-id="${e.id}"><i style="background:${KINDS[e.kind].c}"></i>${e.kind === "species" ? `<i class="sp">${esc(e.code)}</i>` : esc(nameOf(e))}</button>`).join("")}</div>
    <div class="row" style="margin-top:14px"><button class="btn danger" id="mDel">Delete ${list.length}</button></div>`;
  $$("#inspector .mlist .rrow").forEach(b => b.onclick = () => { msel.clear(); select({ t: "e", id: b.dataset.id }); });
  $("#mDel").onclick = deleteSelected;
}
function groupPanel(box) {
  const gr = S.groups.find(g => g.id === sel.id);
  if (!gr) { sel = null; return inspector(); }
  box.innerHTML = `<h2>${esc(gr.name)}</h2><div class="kind">Group · ${plural(gr.ids.length, "element")}</div>
    <div class="field"><label>Name</label><input id="gName" maxlength="60" value="${esc(gr.name)}"></div>
    <div class="field"><label>Colour</label><div class="swatches">${GROUP_COLORS.map(c => `<button data-c="${c}" class="${c === gr.color ? "on" : ""}" style="background:${c}" aria-label="Colour ${c}"></button>`).join("")}</div></div>
    <div class="mlist">${gr.ids.map(byId).filter(Boolean).map(e => `<button class="rrow" data-id="${e.id}"><i style="background:${KINDS[e.kind].c}"></i>${e.kind === "species" ? `<i class="sp">${esc(e.code)}</i>` : esc(nameOf(e))}</button>`).join("")}</div>
    <div class="row" style="margin-top:14px"><button class="btn" id="gSelect">Select its elements</button><button class="btn" id="gUngroup">Ungroup</button></div>`;
  $("#gName").oninput = ev => { gr.name = ev.target.value; save(true); render(); $("#inspector h2").textContent = gr.name || "Group"; };
  $$("#inspector .swatches button").forEach(b => b.onclick = () => { gr.color = b.dataset.c; save(); render(); inspector(); });
  $$("#inspector .mlist .rrow").forEach(b => b.onclick = () => select({ t: "e", id: b.dataset.id }));
  $("#gSelect").onclick = () => setMulti(gr.ids.slice());
  $("#gUngroup").onclick = deleteSelected;
}

/* ================= FOOTER ================= */
function footer() {
  $("#info").textContent = savedAt < 0 ? "This browser could not save your work: use Save" : "";
  $("#btnUndo").disabled = !undoStack.length;
}
/* ================= DATA AND REFERENCES: every source and note, in one place ================= */
function openSources() {
  const o = $("#report"), src = R.sources, b = R.bbox, cam = R.camera || {};
  /* notes numbered as in Chicago style: a superscript number in the text, the full reference under the same number below */
  const fn = (...n) => `<sup class="fn">${n.map(i => `<a href="#ref${i}">${i}</a>`).join(",")}</sup>`;
  const row = (k, v, ...n) => v ? `<tr><td><b>${k}</b></td><td>${esc(v)}${n.length ? fn(...n) : ""}</td></tr>` : "";
  const lcText = lcSource(src.landcover), lcN = /WorldCover/.test(lcText) ? (/^CORINE/.test(lcText) ? [2, 3] : [3]) : [2];
  o.innerHTML = `<div class="rp"><div class="rp-head"><div><h1>Data and references</h1><div class="rp-sub">${esc(R.name)}${R.extent ? " · " + R.extent : ""}</div></div>
      <div class="row noprint"><button class="btn dark" id="rpClose">Close</button></div></div>
    ${R.sample ? `<p class="note">The climate values of this block are sample data.</p>` : ""}
    <h2>This block</h2><table class="stack kv"><tbody>
      ${row("Extent", R.extent)}${row("Coordinates", coordText(b))}${row("Map projection", R.crs)}
      ${row("View", cam.elevation ? `Orthographic, ${cam.elevation}° above the horizon, turned ${cam.azimuth}° west of north. Heights exaggerated ${(+cam.vertical_exaggeration).toFixed(1)}× (${Math.round(cam.lowest_m)} to ${Math.round(cam.highest_m)} m).` : "")}
      ${row("Scenarios", R.scenarioLabels.map(l => l + " (" + SCENARIOS.find(x => x.label === l).name + ")").join(", "))}
      ${row("Package made", R.generated)}</tbody></table>
    <h2>Transitions</h2><table class="stack kv"><tbody>
      ${row("Seminar", SEMINAR.code)}${row("Authors", SEMINAR.authors)}</tbody></table>
    <h2>Layers</h2><table class="stack kv"><tbody>
      ${row("Terrain", src.base, 1)}${hasLayer("efg") ? `<tr><td><b>Ecosystems</b></td><td>Data: ${esc(lcText.replace(/\.$/, ""))}${fn(...lcN)}; mean temperature and summer rain from CHELSA V2.1${fn(4)}; valley floors and rivers from the terrain. Classification: IUCN Global Ecosystem Typology functional groups${fn(5, 6)}, assigned to the data by rule, not taken from a mapped product, so check them against the ground.</td></tr>` : ""}${row("Vegetation", lcText, ...lcN)}${row("Temperature", src.temp, 4, 7)}${hasLayer("prec") ? row("Precipitation", src.prec, 4, 7) : ""}${row("Hydrology", src.hydro, 8)}
      ${row("Species", (R.species ? R.species.source + " Fetched " + (R.species.fetched || "") + ". " : "Live query of GBIF occurrence records inside the block. ") + "Most-recorded species first; records show where people looked, not everything that lives here.", 9)}
      ${row("Values under an element", (src.readout || "").replace(/^Values under the element:\s*/i, "").replace(/^./, c => c.toUpperCase()), 4)}
      ${hasLayer("towns") ? (R.towns && R.towns.length && !R.towns[0].source ? row("Settlements", "Towns over a size you choose, and every seat of a district or higher: name, people and seat of government. Built-up land from the land cover.", 8, ...lcN) : row("Settlements", (R.towns && R.towns.length ? R.towns[0].source + " " : "") + "Built-up land from the land cover.", ...lcN)) : ""}
      ${R.layers.temp.some(Boolean) ? row("Isotherm (Advanced)", "Lines of equal yearly mean temperature, drawn from the temperature values of the scenario on view; their height is read from the terrain under them.", 4, 1) : ""}
      ${R.values.elev ? row("Sea level (Advanced)", "Land below a chosen rise of the global mean sea level that is open to the sea, from the terrain model in 0.1 m steps. The marks are the median projections for 2100, measured from 1995–2014. No dikes, no sinking ground, no storm surge.", 1, 7) : ""}</tbody></table>
    <p class="note">Temperature and precipitation are 30-year averages: 1981–2010 observed, 2041–2070 and 2071–2100 projected under the chosen IPCC scenario.${fn(7)} Between two periods the time slider blends the maps for the eye; the values and the network always belong to one of the three periods. “Summer rain” is the rain of the warmest three months of the year${inEurope(R.bbox) ? "; in most of Europe it changes more than the rain of the whole year" : ""}. Change in vegetation, water, species and human systems is argued in the network, with its evidence marked as observed, projected, inferred or proposed. Only ${Object.keys(CLIMATE_RANGE).join(", ").replace(/, ([^,]*)$/, " and $1")} come with a climate range, and those are rough defaults: replace them with sourced values, and enter the range of any other group in its panel.</p>
    ${R.warnings.length ? `<h2>Notes from the generator</h2><ul>${R.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
    <h2>References</h2><ol class="refs">
      <li id="ref1">OpenGeoHub. <i>GEDTM30 v1.2: Global Ensemble Digital Terrain Model, 30 m.</i> OpenLandMap. Bare-earth terrain of the block and its surroundings.</li>
      <li id="ref2">European Environment Agency. <i>CORINE Land Cover 2018.</i> Copernicus Land Monitoring Service, 2018. 100 m. Land cover inside Europe.</li>
      <li id="ref3">Zanaga, Daniele, et al. <i>ESA WorldCover 10 m 2021 v200.</i> European Space Agency, 2022. https://doi.org/10.5281/zenodo.7254221. Land cover outside Europe, or while the EEA server does not answer.</li>
      <li id="ref4">Karger, Dirk N., et al. “Climatologies at High Resolution for the Earth’s Land Surface Areas.” <i>Scientific Data</i> 4 (2017): 170122. CHELSA V2.1.</li>
      <li id="ref5">Keith, David A., José R. Ferrer-Paris, Emily Nicholson, and Richard T. Kingsford, eds. <i>The IUCN Global Ecosystem Typology 2.0: Descriptive Profiles for Biomes and Ecosystem Functional Groups.</i> Gland: IUCN, 2020.</li>
      <li id="ref6">Keith, David A., et al. “A Function-Based Typology for Earth’s Ecosystems.” <i>Nature</i> 610 (2022): 513–18. Codes and names of the functional groups follow version 2.1.</li>
      <li id="ref7">IPCC. <i>Climate Change 2021: The Physical Science Basis.</i> Contribution of Working Group I to the Sixth Assessment Report. Cambridge: Cambridge University Press, 2021. Scenarios SSP1-2.6, SSP3-7.0 and SSP5-8.5; global mean sea-level projections in chapter 9.</li>
      <li id="ref8">OpenStreetMap contributors. <i>OpenStreetMap.</i> Open Database License (ODbL). Rivers and canals; towns, their population and seats of government.</li>
      <li id="ref9">GBIF.org. <i>Global Biodiversity Information Facility:</i> occurrence records. IUCN Red List categories as reported by GBIF.</li>
    </ol></div>`;
  o.classList.remove("hidden");
  $("#rpClose").onclick = () => o.classList.add("hidden");
}
/* Called after every change. */
let refreshChrome = function () { footer(); if (!$("#paneProgress").classList.contains("hidden")) buildProgress(); };

/* ================= FIELD REPORT: the whole network as tables; the dropdowns edit it directly ================= */
const opt = (list, cur, val) => list.map((x, i) => { const v = val ? val(x, i) : x; return `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(Array.isArray(x) ? x[1] : x)}</option>`; }).join("");
function reportHTML() {
  const by = k => S.entities.filter(e => e.kind === k);
  const states = e => `<span class="rstates">${[0, 1, 2].map(i => `<select class="rsel" data-e="${e.id}" data-f="state" data-i="${i}" title="${PER[i]}">${opt(STATES, e.states[i])}</select>`).join("<i>→</i>")}</span>`;
  /* text written in place: what is typed is saved as it is typed */
  const ed = (o, f, ph, req) => `<div class="rtext${req ? " req" : ""}" contenteditable="plaintext-only" spellcheck="false" data-${o.from ? "r" : "e"}="${o.id}" data-f="${f}" data-ph="${ph}">${esc(o[f])}</div>`;
  const reason = e => ed(e, "note", "–"), source = e => ed(e, "src", "–"), memo = e => ed(e, "memo", "–");
  const name = e => `<button class="rname" data-go="e" data-id="${e.id}">${e.kind === "species" ? `<i>${esc(e.code)}</i>` : e.code ? `<b>${esc(e.code)}</b>` : `<b>${esc(e.label)}</b>`}</button>`;
  const rows = (list, cols) => list.length ? `<table class="stack"><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join("")}</tr></thead><tbody>${list.map(e => `<tr>${cols.map(c => `<td>${c[1](e)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="empty">None yet.</p>`;
  const loc = e => { const v = sample(e.x, e.y); return v && v.t ? v.t.map(t => t.toFixed(1)).join(" → ") + " °C" : "–"; };
  const iss = issues(), need = iss.filter(i => i.need), hint = iss.filter(i => !i.need);
  const li = i => `<li><button class="rname" data-go="${i.sel.t}" data-id="${i.sel.id}">${esc(i.text)}</button></li>`;
  const rel = S.relations.slice().sort((a, b) => a.type.localeCompare(b.type));
  const bb = S.region.bbox;
  return `<div class="rp-head"><div><h1>Field report · ${esc(S.region.name)}</h1>
      <div class="rp-sub"><input id="rpAuthor" class="rauthor" value="${esc(S.author)}" placeholder="Author" aria-label="Author"><span>${esc(SCN)} · ${PER.join(" · ")} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span></div></div>
      <div class="row noprint"><button class="btn" id="rpPrint">Print</button><button class="btn dark" id="rpClose">Close</button></div></div>
    ${R.sample ? `<p class="note">The climate values of this block are sample data.</p>` : ""}
    <section class="rp-figs" id="rpFigs"></section>
    <div class="rp-open">
      <div><h2>To resolve · ${need.length}</h2>${need.length ? `<ul class="olist">${need.map(li).join("")}</ul>` : `<p class="empty">Nothing open.</p>`}</div>
      <div><h2>Worth a look · ${hint.length}</h2>${hint.length ? `<ul class="olist">${hint.map(li).join("")}</ul>` : `<p class="empty">Nothing.</p>`}</div>
    </div>
    <h2>Ecosystems</h2>${rows(by("efg"), [["Code", name], ["Functional group", e => esc(e.label)], ["Temperature here", loc], ["State", states], ["Reasoning", reason], ["Source", source], ["Notes", memo]])}
    <h2>Species</h2>${rows(by("species"), [["Species", name], ["Name", e => esc(e.label)], ["", e => `<select class="rsel" data-e="${e.id}" data-f="taxon">${opt([["flora", "Flora"], ["fauna", "Fauna"]], e.taxon, x => x[0])}</select>`],
      ["Threat status", e => `<select class="rsel" data-e="${e.id}" data-f="rl"><option value="">not set</option>${opt(Object.keys(RED_LIST).map(c => [c, c + " · " + RED_LIST[c].name]), e.rl ? e.rl.code : "", x => x[0])}</select>`],
      ["State", states], ["Reasoning", reason], ["Source", source], ["Notes", memo]])}
    <h2>Hazards and drivers</h2>${rows(by("driver"), [["Driver", name], ["IUCN driver class", e => esc(e.cls || "–")], ["State", states], ["How it shows here", reason], ["Source", source], ["Notes", memo]])}
    <h2>Human assets and flows</h2>${rows(by("human").concat(by("flow")), [["Element", name], ["Kind", e => KINDS[e.kind].one], ["State", states], ["Reasoning", reason], ["Source", source], ["Notes", memo]])}
    <h2>Interventions</h2>${rows(by("intervention"), [["Intervention", name], ["State", states], ["What it does", reason], ["Source", source], ["Notes", memo]])}
    <h2>Relations</h2>${rows(rel, [["From", r => name(byId(r.from))],
      ["", r => `<select class="rsel rtype" data-r="${r.id}" data-f="type" style="color:${REL_TYPES[r.type].c}">${opt(Object.keys(REL_TYPES).map(k => [k, REL_TYPES[k].label]), r.type, x => x[0])}</select>`],
      ["To", r => name(byId(r.to))],
      ["Evidence", r => `<select class="rsel" data-r="${r.id}" data-f="status">${opt(Object.keys(STATUS).map(k => [k, STATUS[k].label]), r.status, x => x[0])}</select>`],
      ["Strength", r => `<span class="rstates">${[0, 1, 2].map(i => `<select class="rsel" data-r="${r.id}" data-f="int" data-i="${i}" title="${PER[i]}">${opt(INTENSITY, r.int[i], (x, k) => k)}</select>`).join("<i>→</i>")}</span>`],
      ["Because", r => ed(r, "because", "missing", true)], ["Source", r => ed(r, "src", STATUS[r.status].needsSource ? "missing" : "–", STATUS[r.status].needsSource)],
      ["", r => `<button class="rdel noprint" data-del="${r.id}" title="Delete this relation">×</button>`]])}
    <h2>Risk by period</h2>${rows(S.entities.filter(e => e.kind !== "driver" && [0, 1, 2].some(p => riskOf(e, p).lvl >= 0)), [["Element", name],
      ["Vulnerability", e => `<select class="rsel" data-e="${e.id}" data-f="vuln">${opt([1, 2, 3].map(v => [v, LEVELS[v]]), e.vuln, x => x[0])}</select>`]].concat(PER.map((p, i) => [p, e => { const k = riskOf(e, i), l = k.lvl; return l < 0 ? "–" : `<span class="lvl" style="background:${LEVEL_COLORS[l]};color:${l > 1 ? "#fff" : "#222"}">${LEVELS[l]}</span>${k.inh > k.own.lvl ? `<span class="via"> via ${esc(nameOf(k.from.e))}</span>` : ""}`; }])))}
    ${reportAdvanced()}
    <h2>This block</h2><table class="stack kv"><tbody>
      <tr><td><b>Region</b></td><td>${esc(R.name)}${R.extent ? " · " + R.extent : ""}</td></tr>
      <tr><td><b>Coordinates</b></td><td>${bb ? coordText(bb) : "–"} <span class="dimtxt">· the area GBIF searches for species</span></td></tr>
      <tr><td><b>Scenario</b></td><td>${esc(SCN)} · ${esc((SCENARIOS.find(x => x.label === SCN) || {}).name || "")}</td></tr></tbody></table>
    <h2>Notes and commentary</h2>
    <textarea class="rnotes noprint" id="rpNotes" placeholder="Anything the tables don't say: observations, open questions, sources still to find, a commentary on the network as a whole">${esc(S.notes || "")}</textarea>
    <div class="rnotes-print" id="rpNotesPrint">${S.notes ? esc(S.notes) : `<span class="dimtxt">–</span>`}</div>`;
}
/* Thresholds, feedback loops and the settlements written up: only when there are any. */
function reportAdvanced() {
  const name = e => `<button class="rname" data-go="e" data-id="${e.id}">${e.kind === "species" ? `<i>${esc(e.code)}</i>` : `<b>${esc(nameOf(e))}</b>`}</button>`;
  const table = (cols, rows) => `<table class="stack"><thead><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  let out = "";
  const thr = S.entities.filter(e => e.thr && e.thr.length);
  if (thr.length) out += `<h2>Thresholds · ${esc(SCN)}</h2>` + table(["Element", "Limit", "Crossed", "Source"], thr.flatMap(e => e.thr.map(t => {
    const v = sample(e.x, e.y), arr = v && v[t.v], k = arr ? [0, 1, 2].find(i => thrStrength(t, arr[i])) : undefined;
    return [name(e), `${THR_VARS[t.v].name} ${t.op} ${t.lim} ${THR_VARS[t.v].unit}`, k === undefined ? "holds" : `<span class="viol">from ${PER[k]}</span>`, t.src ? esc(t.src) : `<span class="warn">missing</span>`];
  })));
  const seen = {};
  [0, 1, 2].forEach(p => findLoops(p).forEach(l => { (seen[l.key] = seen[l.key] || { l, per: [] }).per.push(PER[p]); }));
  const loops = Object.values(seen);
  if (loops.length) out += `<h2>Feedback loops</h2>` + table(["Kind", "Chain", "Active in"], loops.map(({ l, per }) => [
    l.kind === "R" ? "Reinforcing" : "Balancing",
    l.nodes.map((id, i) => `${esc(nameOf(byId(id)))} <b>${relSign(relById(l.rels[i])) < 0 ? "−" : "+"}</b>→ `).join("") + esc(nameOf(byId(l.nodes[0]))), per.join(", ")]));
  const towns = (R.towns || []).filter(t => S.towns && S.towns[t.id] && (S.towns[t.id].known.trim() || S.towns[t.id].link.trim()));
  if (towns.length) out += `<h2>Settlements</h2>` + table(["Town", "People", "Known for", "Climate link", "Source"], towns.map(t => { const n = S.towns[t.id];
    return [`<button class="rname" data-go="town" data-id="${t.id}"><b>${esc(t.name)}</b></button>`, t.pop ? "about " + (Math.round(t.pop / 1000) * 1000).toLocaleString("en-GB") : "–", esc(n.known) || "–", esc(n.link) || "–", n.src ? esc(n.src) : `<span class="warn">missing</span>`]; }));
  return out;
}
const selKey = () => sel && (sel.t === "e" || sel.t === "r") ? sel.id : null;
/* For the printed report: the block with the network in the last period, and the exploded view, as pictures. The view
   on screen (period, zoom, exploded or not, selection) is put back as it was afterwards. */
async function reportFigures() {
  const keep = { TT, Z, VIEW: VIEW ? Object.assign({}, VIEW) : null, ex: exploded, sel, trace, cmp: cmpOn, iso: isoOn, sea: seaOn };
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const figs = [];
  togglePlay(false);
  try {
    if (exploded) setExploded(false);
    sel = null; msel.clear(); trace = null;
    setTime(2); resetView(); render(); inspector(); await frame();
    figs.push({ src: (await shotCanvas(2)).toDataURL("image/jpeg", 0.9), cap: `The block and the network · ${PER[2]} · ${SCN}` });
    setExploded(true); await frame();
    figs.push({ src: (await shotCanvas(2)).toDataURL("image/jpeg", 0.9), cap: `The layers, exploded · ${PER[2]} · ${SCN}` });
  } finally {
    if (exploded !== keep.ex) setExploded(keep.ex);
    setTime(keep.TT); Z = keep.Z; VIEW = keep.VIEW; trace = keep.trace;
    sel = keep.sel && (keep.sel.t === "m" || keep.sel.t === "g" || keep.sel.t === "town" || (keep.sel.t === "e" ? byId(keep.sel.id) : relById(keep.sel.id))) ? keep.sel : null;
    if (keep.cmp) setCompare(true); if (keep.iso) setIso(true); if (keep.sea) setSea(true);
    render(); inspector(); toolbar();
  }
  return figs;
}
/* ---------- feedback before printing ----------
   A Google Form receives the answers: form is the form's address, fields the entry numbers of its questions (from the
   form's pre-filled link). Empty form = no feedback step; printing works as before. */
const FEEDBACK = { form: "", fields: { rating: "", good: "", bad: "", region: "" } };
const fbKey = "atlas:feedback:sent";
function askFeedback() {
  let asked = false;
  try { asked = !!localStorage.getItem(fbKey) || !!sessionStorage.getItem(fbKey); } catch (_) {}
  if (!FEEDBACK.form || asked) return Promise.resolve();
  return new Promise(done => {
    const o = document.createElement("div");
    o.className = "fb"; o.id = "feedback";
    o.innerHTML = `<div class="fb-in" role="dialog" aria-modal="true" aria-labelledby="fbT">
      <h2 id="fbT">Before you print: how was it?</h2>
      <p class="dimtxt">Three short questions for Dorian Prattes, who built this tool, so it gets better. Optional: skip, and the report prints straight away.</p>
      <div class="fb-q">How useful was the tool for your work?</div>
      <div class="fb-rate" role="radiogroup" aria-label="Rating from 1 to 5">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" data-n="${n}">${n}</button>`).join("")}</div>
      <div class="fb-scale"><span>not useful</span><span>very useful</span></div>
      <label class="fb-q" for="fbGood">What worked well?</label><textarea id="fbGood" rows="3"></textarea>
      <label class="fb-q" for="fbBad">What was missing or confusing?</label><textarea id="fbBad" rows="3"></textarea>
      <div class="fb-row"><span class="fb-msg" id="fbMsg"></span><button class="btn" id="fbSkip">Skip</button><button class="btn dark" id="fbSend">Send and print</button></div></div>`;
    document.body.appendChild(o);
    let rating = 0;
    o.querySelectorAll(".fb-rate button").forEach(bt => bt.onclick = () => {
      rating = +bt.dataset.n;
      o.querySelectorAll(".fb-rate button").forEach(x => { const on = +x.dataset.n === rating; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
    });
    const close = () => { o.remove(); removeEventListener("keydown", key, true); done(); };
    const key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); skip(); } };
    const skip = () => { try { sessionStorage.setItem(fbKey, "1"); } catch (_) {} close(); };
    addEventListener("keydown", key, true);
    $("#fbSkip").onclick = skip;
    $("#fbSend").onclick = async () => {
      const good = $("#fbGood").value.trim(), bad = $("#fbBad").value.trim();
      if (!rating && !good && !bad) return skip();
      const f = FEEDBACK.fields, body = new URLSearchParams();
      if (f.rating && rating) body.append(f.rating, String(rating));
      if (f.good) body.append(f.good, good);
      if (f.bad) body.append(f.bad, bad);
      if (f.region) body.append(f.region, (R ? R.name : "") + (window.ATLAS_V ? " · " + window.ATLAS_V : ""));
      $("#fbSend").disabled = true; $("#fbMsg").textContent = "Sending…";
      try {
        await fetch(FEEDBACK.form.replace(/\/(viewform|edit)[^/]*$/, "") + "/formResponse", { method: "POST", mode: "no-cors", body });
        try { localStorage.setItem(fbKey, new Date().toISOString()); } catch (_) {}
        $("#fbMsg").textContent = "Sent, thank you.";
        setTimeout(close, 500);
      } catch (_) { $("#fbMsg").textContent = "Could not send (offline?). Printing anyway."; setTimeout(close, 1200); }
    };
    setTimeout(() => o.querySelector(".fb-rate button").focus(), 30);
  });
}
async function printReport() {
  await askFeedback();
  const b = $("#rpPrint"); b.disabled = true; b.textContent = "Preparing the pictures…";
  try {
    const figs = await reportFigures(), box = $("#rpFigs");
    box.innerHTML = figs.map(f => `<figure><img src="${f.src}" alt=""><figcaption>${esc(f.cap)}</figcaption></figure>`).join("");
    await Promise.all([...box.querySelectorAll("img")].map(im => im.decode().catch(() => {})));
  } catch (_) { /* print without the pictures rather than not at all */ }
  b.disabled = false; b.textContent = "Print";
  try { window.print(); } catch (_) {}
}
function openReport() {
  const o = $("#report");
  const draw = () => {
    const y = o.scrollTop;
    o.innerHTML = `<div class="rp">${reportHTML()}</div>`; o.classList.remove("hidden"); o.scrollTop = y;
    $("#rpClose").onclick = () => o.classList.add("hidden");
    $("#rpPrint").onclick = printReport;
    $("#rpAuthor").oninput = ev => { S.author = ev.target.value; saveQuiet(); };
    const notes = $("#rpNotes"), grow = () => { notes.style.height = "auto"; notes.style.height = Math.max(120, notes.scrollHeight + 2) + "px"; };
    notes.oninput = () => { S.notes = notes.value; $("#rpNotesPrint").textContent = notes.value || "–"; grow(); saveQuiet(); };
    requestAnimationFrame(grow);
    $$("#report .rsel").forEach(s => s.onchange = () => {
      const f = s.dataset.f, i = +s.dataset.i, v = s.value;
      if (s.dataset.r) {
        const r = relById(s.dataset.r); if (!r) return;
        if (f === "int") r.int[i] = +v; else r[f] = v;
      } else {
        const e = byId(s.dataset.e); if (!e) return;
        if (f === "state") e.states[i] = v;
        else if (f === "taxon") e.taxon = v;
        else if (f === "vuln") e.vuln = +v;
        else if (f === "rl") e.rl = v ? { code: v, scope: e.rl ? e.rl.scope : "own", src: e.rl ? e.rl.src : "" } : null;
      }
      save(); render(); inspector(); buildLib(); draw();
    });
    $$("#report .rtext").forEach(t => {
      t.oninput = () => {
        const o = t.dataset.r ? relById(t.dataset.r) : byId(t.dataset.e); if (!o) return;
        o[t.dataset.f] = t.innerText.replace(/\n$/, ""); saveQuiet(); render();
        if (selKey() === (t.dataset.r || t.dataset.e)) inspector();
      };
      t.onkeydown = ev => { if (ev.key === "Escape") t.blur(); };
    });
    $$("#report [data-del]").forEach(b => b.onclick = () => { S.relations = S.relations.filter(r => r.id !== b.dataset.del); if (sel && sel.id === b.dataset.del) sel = null; save(); render(); inspector(); draw(); });
    $$("#report [data-go]").forEach(b => b.onclick = () => { o.classList.add("hidden"); hiddenKinds.clear(); filt.type = filt.status = null; buildLegend(); toolbar(); select({ t: b.dataset.go, id: b.dataset.id }); });
  };
  draw();
}
