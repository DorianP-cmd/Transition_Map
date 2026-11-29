/* Transitions Atlas — side panels: library (with GBIF), layers, progress, inspector, field report */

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
    if (own.length) head("Presets");
    for (const l of list.filter(hit)) box.appendChild(libItem(
      `<span class="dot" style="background:${KINDS[kind].c}"></span><span class="nm">${esc(l)}</span>`, { kind, label: l }));
  }
  if (!box.children.length) box.innerHTML = `<p class="empty">Nothing matches.</p>`;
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
                 group: sp.class || sp.order || sp.phylum || sp.kingdom || "", rl: rl && RED_LIST[rl.code] ? rl.code : null };
  gcache["s" + key] = item;
  return Object.assign({}, item, { count });
}
async function gbifQuery() {
  if (!S.region.bbox) return status("Enter the block coordinates under Progress first");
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
  const b = S.region.bbox, own = !!R.species;
  const where = b ? `${b[0].toFixed(2)}–${b[1].toFixed(2)}° N · ${b[2].toFixed(2)}–${b[3].toFixed(2)}° E` : "No coordinates yet. Enter them under Progress.";
  $("#gbifBox").innerHTML = `
    <div class="gb-t">Recorded in this block <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a></div>
    <div class="gb-row"><select id="gbifGroup">${GBIF_GROUPS.map((g, i) => `<option value="${i}" ${i === gbif.group ? "selected" : ""}>${g.label}</option>`).join("")}</select>
      <button class="btn ${own ? "" : "dark"}" id="gbifGo" title="${own ? "Ask GBIF again, now" : "Ask GBIF for the species recorded inside this block"}">${own ? "Live" : "Query"}</button></div>
    <label class="gb-chk"><input type="checkbox" id="gbifThr" ${gbif.threatened ? "checked" : ""}> Threatened only (VU, EN, CR)</label>
    <div class="gb-row"><input id="gbifName" placeholder="Add by scientific name"><button class="btn" id="gbifAdd">Add</button></div>
    <div class="gb-meta">${where}</div>`;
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
    for (const it of gbif.items.filter(it => hit(it.name + " " + it.common))) box.appendChild(libItem(
      `<span class="dot round" style="background:${KINDS.species.c}"></span><span class="nm"><i>${esc(it.name)}</i><br><span class="sub">${esc(it.common || it.group)}${it.count != null ? " · " + it.count.toLocaleString("en") + " records" : ""}</span></span>${badge(it.rl)}`,
      { kind: "species", code: it.name, label: it.common || it.group, gbifKey: it.key, rl: it.rl ? { code: it.rl, scope: "global", src: "IUCN Red List category, via GBIF" } : null }));
    note((gbif.live || !R.species ? "" : `List from the region package, GBIF ${esc(R.species.fetched || "")}. `) + "Most-recorded species first. Records show where people looked, not everything that lives here.");
    return;
  }
  if (gbif.state === "error") note(`<span class="warn">Couldn't reach GBIF (${esc(gbif.err)}).</span> You can still use the starter list.`);
  else note("Choose a group and press Query to list the species recorded inside this block.");
  const head = document.createElement("div"); head.className = "libhead"; head.textContent = "Starter list"; box.appendChild(head);
  for (const s of SAMPLE_SPECIES.filter(s => hit(s[0] + " " + s[1]))) box.appendChild(libItem(
    `<span class="dot round" style="background:${KINDS.species.c}"></span><span class="nm"><i>${s[0]}</i><br><span class="sub">${s[1]}</span></span>`,
    { kind: "species", code: s[0], label: s[1] }));
}

/* ================= LAYERS ================= */
const LAYER_META = {
  efg:       { name: "Ecosystems",    cls: "b-inf",  badge: "IUCN groups · first guess, check it" },
  landcover: { name: "Vegetation",    cls: "b-obs",  badge: "Observed · today" },
  temp:      { name: "Temperature",   cls: "b-proj", badge: "Projected · three periods" },
  prec:      { name: "Precipitation", cls: "b-proj", badge: "Projected · three periods" },
  hydro:     { name: "Hydrology",     cls: "b-obs",  badge: "Observed · today" },
  network:   { name: "Your network",  cls: "b-inf",  badge: "Your inference and proposals" }
};
function buildLayers() {
  const rampOf = sc => `<div class="ramp" style="background:linear-gradient(90deg,${sc.ramp.map(([t, c]) => `rgb(${c.join(",")}) ${Math.round(t * 100)}%`).join(",")})"></div>
    <div class="rampl"><span>${sc.min} ${sc.unit || "°C"}</span><span>fixed scale</span><span>${sc.max} ${sc.unit || "°C"}</span></div>`;
  const lcLegend = () => {
    const cl = R.landcover.map((c, i) => Object.assign({ i }, c)).filter(c => c.i > 0 && c.name && c.color && (c.share == null || c.share >= 0.3)).sort((x, y) => (y.share || 0) - (x.share || 0));
    return cl.length ? `<div class="lcleg">${cl.map(c => `<span title="${c.share != null ? c.share + " % of the block" : ""}"><i style="background:rgb(${c.color.join(",")})"></i>${esc(c.name)}</span>`).join("")}</div>` : "";
  };
  const efgLegend = () => {
    const cl = R.efg.filter(c => c.code && (c.share == null || c.share >= 0.3)).sort((x, y) => (y.share || 0) - (x.share || 0));
    return cl.length ? `<div class="lcleg one">${cl.map(c => `<span title="${esc(c.name)}${c.share != null ? " · " + c.share + " % of the block" : ""}"><i style="background:rgb(${c.color.join(",")})"></i><b>${esc(c.code)}</b>&nbsp;${esc(c.name)}</span>`).join("")}</div>` : "";
  };
  const precBox = () => {
    const both = R.layers.prec.some(Boolean) && R.layers.precs.some(Boolean), now = precNow(), sc = now === "precs" ? R.precsScale : R.precScale;
    return (both ? `<div class="seg mini" id="precSeg"><button data-m="summer" class="${now === "precs" ? "on" : ""}" title="Rain in the warmest three months: this is where the projection changes most">Summer</button><button data-m="year" class="${now === "prec" ? "on" : ""}" title="Rain per year: changes little under ${SCENARIO} in most of Europe">Whole year</button></div>` : "") + (sc ? rampOf(sc) : "");
  };
  $("#layerList").innerHTML = `
    <div class="exrow"><span>Exploded view</span><button class="sw ${exploded ? "on" : ""}" id="swEx" aria-label="Exploded view"></button></div>` +
    Object.keys(LAYER_META).filter(k => hasLayer(k) && !(exploded && k === "network")).map(k => {
      const m = LAYER_META[k], s = LS[k], on = layerOn(k);
      return `<div class="layer ${on ? "" : "is-off"}" data-k="${k}">
        <div class="top"><input type="checkbox" ${s.on ? "checked" : ""} aria-label="Show ${m.name}"><span class="name">${m.name}</span>
          <button class="solo ${solo === k ? "on" : ""}" title="Show only this layer">Solo</button></div>
        <div class="lmeta"><span class="badge ${m.cls}">${m.badge}</span></div>
        ${k === "temp" ? rampOf(R.tempScale) : ""}${k === "prec" ? precBox() : ""}${k === "landcover" ? lcLegend() : ""}${k === "efg" ? efgLegend() : ""}
        <div class="slider"><input type="range" min="0" max="100" value="${Math.round(s.op * 100)}" aria-label="Opacity of ${m.name}"><span>${Math.round(s.op * 100)}%</span></div></div>`;
    }).join("") +
    `<p class="empty" style="margin-top:12px"><button class="linkbtn" id="laySrc">Where the layers come from</button></p>`;
  $("#swEx").onclick = () => setExploded(!exploded);
  $("#laySrc").onclick = openSources;
  $$("#precSeg button").forEach(b => b.onclick = () => { precMode = b.dataset.m; buildLayers(); applyLayers(); });
  $$("#layerList .layer").forEach(d => {
    const k = d.dataset.k, s = LS[k];
    d.querySelector("input[type=checkbox]").onchange = ev => {
      s.on = ev.target.checked; if (solo) solo = null;
      /* ecosystems, vegetation, temperature and precipitation each colour the whole block, so on the flat block one shows at a time */
      if (s.on && !exploded && SURFACE.includes(k)) SURFACE.filter(c => c !== k).forEach(c => LS[c].on = false);
      buildLayers(); applyLayers();
    };
    d.querySelector(".solo").onclick = () => { solo = solo === k ? null : k; buildLayers(); applyLayers(); };
    d.querySelector("input[type=range]").oninput = ev => { s.op = ev.target.value / 100; d.querySelector(".slider span").textContent = ev.target.value + "%"; applyLayers(); };
  });
}

/* ================= PROGRESS ================= */
function buildProgress() {
  const steps = progress(), iss = issues(), need = iss.filter(i => i.need), hint = iss.filter(i => !i.need);
  const b = S.region.bbox || ["", "", "", ""];
  const li = i => `<button class="issue" data-t="${i.sel.t}" data-id="${i.sel.id}">${esc(i.text)}</button>`;
  $("#paneProgress").innerHTML = `
    <div class="field"><label>Author</label><input id="author" value="${esc(S.author)}" placeholder="Your name"></div>
    <div class="libhead">Sessions</div>
    <div class="steps">${steps.map(s => `<div class="step ${s.ok ? "ok" : ""}"><span class="n">${s.ok ? "✓" : s.n}</span><div><div class="st">${esc(s.t)}</div><div class="stask">${esc(s.task)}</div><div class="sd">${s.d}</div></div></div>`).join("")}</div>
    <div class="libhead">To resolve · ${need.length}</div>
    ${need.length ? need.map(li).join("") : `<p class="empty">Nothing open.</p>`}
    ${hint.length ? `<div class="libhead">Worth a look · ${hint.length}</div>${hint.map(li).join("")}` : ""}
    <details class="regionbox"><summary>Block coordinates (used for the GBIF query)</summary>
      <div class="bbox"><label>Lat min<input type="number" step="0.01" data-b="0" value="${b[0]}"></label><label>Lat max<input type="number" step="0.01" data-b="1" value="${b[1]}"></label>
      <label>Lon min<input type="number" step="0.01" data-b="2" value="${b[2]}"></label><label>Lon max<input type="number" step="0.01" data-b="3" value="${b[3]}"></label></div></details>`;
  $("#author").oninput = ev => { S.author = ev.target.value; saveQuiet(); };
  $$("#paneProgress .issue").forEach(x => x.onclick = () => { hiddenKinds.clear(); filt.type = filt.status = null; buildLegend(); select({ t: x.dataset.t, id: x.dataset.id }); });
  $$("#paneProgress [data-b]").forEach(x => x.onchange = () => { const v = parseFloat(x.value); if (isFinite(v)) { if (!S.region.bbox) S.region.bbox = [null, null, null, null]; S.region.bbox[+x.dataset.b] = v; if (S.region.bbox.some(n => n === null)) return; saveQuiet(); buildGbifBox(); } });
}
/* Saves without rebuilding the panel the user is typing in. */
function saveQuiet() { const f = refreshChrome; refreshChrome = footer; save(true); refreshChrome = f; }

/* ================= INSPECTOR ================= */
function readoutBox(e) {
  const v = sample(e.x, e.y);
  if (!v) return Object.keys(VAL).length ? `<div class="box"><div class="t">At this location</div><div class="small dimtxt">Place it on the terrain to read the local values.</div></div>` : "";
  const row = (lab, arr, f) => arr ? `<div class="rk">${lab}</div>` + arr.map((x, i) => `<div class="rv ${i === P ? "on" : ""}">${f(x)}</div>`).join("") : "";
  const grid = v.t || v.pa ? `<div class="rgrid"><div></div>${PER.map((p, i) => `<div class="rh ${i === P ? "on" : ""}">${p}</div>`).join("")}
      ${row("Temperature", v.t, x => x.toFixed(1) + " °C")}${row("Rainfall", v.pa, x => Math.round(x) + " mm")}</div>` : "";
  const facts = [v.efg ? `IUCN first guess: <b>${esc(v.efg.code)}</b>` : "", v.lc ? esc(v.lc) : "", v.flood ? "valley floor by water" : "", v.elev != null ? `about ${Math.round(v.elev)}&nbsp;m` : ""].filter(Boolean).join(" · ");
  return `<div class="box"><div class="t">At this location</div>${grid}
    ${facts ? `<div class="small dimtxt" style="margin-top:7px">${facts}</div>` : ""}
    <div class="src">${esc(R.sources.readout)}</div></div>`;
}
let ccOpen = null;   // climate check opened or closed by hand (null = open only when something is flagged)
function climateBox(e) {
  const ck = climateCheck(e);
  if (!ck) return "";
  if (ck.kind === "managed") return `<div class="box"><div class="t">Climate check</div><div class="small">Human-managed. It changes through decisions (irrigation, crop choice, abandonment), not through climate thresholds. Which driver would change it?</div></div>`;
  if (ck.kind === "water") return `<div class="box"><div class="t">Climate check</div><div class="small">Depends on its water regime more than on climate alone. Link it to hydrology and to drivers.</div></div>`;
  const per = [0, 1, 2].map(i => `<span class="${ck.out[i] ? "viol" : ""} ${i === P ? "cur" : ""}">${PER[i]}: ${!presentAt(e, i) ? "not present" : ck.out[i] ? (ck.kind === "range" ? ck.why[i] : "below threshold") : "inside"}</span>`).join("<br>");
  let viz;
  if (ck.kind === "range") {
    const X = t => 20 + t / 20 * 230, Y = p => 130 - (p - 300) / 1200 * 115;
    const rect = (en, st, fill, lbl) => { const x = X(Math.max(0, en.t[0])), x2 = X(Math.min(20, en.t[1])), y = Y(Math.min(1500, en.p[1])), y2 = Y(Math.max(300, en.p[0])); return `<rect x="${x}" y="${y}" width="${x2 - x}" height="${y2 - y}" ${st} fill="${fill}"/><text x="${x + 3}" y="${y + 10}" font-size="9" fill="#777">${lbl}</text>`; };
    let others = ""; for (const c in CLIMATE_RANGE) if (c !== e.code) others += rect(CLIMATE_RANGE[c], 'stroke="#bbb" stroke-dasharray="3 3"', "none", c);
    const pts = [0, 1, 2].map(i => [X(Math.min(20, Math.max(0, ck.v.t[i]))), Y(Math.max(300, Math.min(1500, ck.v.pa[i])))]);
    viz = `<svg viewBox="0 0 260 150" width="100%" class="cviz">${others}${rect(ck.env, 'stroke="#4a7a4a"', "rgba(74,122,74,.12)", e.code)}
      <polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="#6a4fb3" stroke-width="1.5"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === P ? 5 : 3.5}" fill="${ck.out[i] ? "#6a4fb3" : "#fff"}" stroke="#6a4fb3" stroke-width="1.5"/>`).join("")}
      <line x1="20" y1="130" x2="250" y2="130" stroke="#999"/><line x1="20" y1="15" x2="20" y2="130" stroke="#999"/>
      <text x="20" y="143" font-size="9" fill="#888">0</text><text x="226" y="143" font-size="9" fill="#888">20 °C</text><text x="24" y="12" font-size="9" fill="#888">1500 mm</text><text x="24" y="127" font-size="9" fill="#888">300</text></svg>`;
  } else {
    viz = `<div class="tv" style="margin:4px 0 6px">${ck.v.ps.map((p, i) => `<div><div class="v" style="color:${ck.out[i] ? "#6a4fb3" : "#161616"}">${Math.round(p)}</div><div class="p">${PER[i]}</div></div>`).join("")}</div><div class="src" style="margin:0 0 6px">Summer rainfall in mm · permanent flow needs about ${ck.sm.min} mm</div>`;
  }
  const sug = ck.first < 0 ? ""
    : `<div class="small" style="margin-top:8px">${ck.kind === "summer" ? `Permanent flow is in doubt from ${PER[ck.first]}. It may become:` : `Leaves its range in ${PER[ck.first]}.${ck.cands.length ? " Groups that fit the new climate:" : " No group in the list fits. Argue it yourself."}`}</div><div class="row" style="margin-top:6px">${ck.cands.map(c => `<button class="btn" data-tr="${c}">→ ${c}</button>`).join("")}</div>`;
  const edit = ck.kind === "range" ? `<details class="rng"><summary>Climate range · teaching default, replace with a source</summary>
      <div class="rng-g"><input type="number" data-ev="t0" value="${ck.env.t[0]}" aria-label="Minimum °C"><input type="number" data-ev="t1" value="${ck.env.t[1]}" aria-label="Maximum °C"><span>°C</span>
      <input type="number" data-ev="p0" value="${ck.env.p[0]}" aria-label="Minimum mm"><input type="number" data-ev="p1" value="${ck.env.p[1]}" aria-label="Maximum mm"><span>mm</span></div>
      <input id="envSrc" placeholder="Source for this range" value="${esc((e.env && e.env.src) || "")}"></details>` : "";
  const open = ccOpen === null ? ck.first >= 0 : ccOpen;
  const head = ck.first < 0 ? "inside its range" : `<span class="viol">${ck.kind === "range" ? "leaves its range in" : "flow in doubt from"} ${PER[ck.first]}</span>`;
  return `<details class="box cc" ${open ? "open" : ""}><summary><span class="t">Climate check</span> · ${head}</summary>${viz}<div class="perlist">${per}</div>${sug}${edit}
    <div class="src">Leaving the range means pressure, not automatic replacement. Consider time lag, soil, disturbance and management.</div></details>`;
}
/* Risk is always shown for what can be at risk: ecosystems, species, human assets and flows.
   It is not typed in: it follows from the "threatens" and "mitigates" arrows and the vulnerability rated here. */
const AT_RISK = ["efg", "species", "human", "flow"];
function riskBox(e) {
  const rk = [0, 1, 2].map(p => riskLevel(e, p)), any = rk.some(r => r.lvl >= 0);
  if (!any && !AT_RISK.includes(e.kind)) return "";
  const r = rk[P], pr = r.pr;
  const now = !any ? `No hazard threatens this yet. Drag a “threatens” arrow from a hazard to it.`
    : r.lvl < 0 ? `Nothing threatens it in ${PER[P]}.`
    : `${PER[P]}: threats ${pr.threat}${pr.relief ? " − mitigation " + pr.relief : ""}, × vulnerability ${e.vuln || 2} = ${r.score} → <b>${LEVELS[r.lvl]}</b>`;
  return `<div class="box"><div class="t">Risk</div>
    <div class="tv">${rk.map((x, i) => `<div class="${i === P ? "on" : ""}"><div class="lv" style="background:${x.lvl < 0 ? "transparent" : LEVEL_COLORS[x.lvl]};color:${x.lvl > 1 ? "#fff" : "#222"}">${x.lvl < 0 ? "–" : LEVELS[x.lvl]}</div><div class="p">${PER[i]}</div></div>`).join("")}</div>
    <div class="vrow"><label for="iVuln">How vulnerable is it?</label><select id="iVuln">${[1, 2, 3].map(v => `<option value="${v}" ${e.vuln === v ? "selected" : ""}>${LEVELS[v]}</option>`).join("")}</select></div>
    <div class="small" style="margin-top:7px">${now}</div>
    <div class="src">Risk = strength of the threats × vulnerability, lowered by mitigation. 1–2 low · 3–5 medium · 6 or more high.</div></div>`;
}
function transitionTo(e, code, k) {
  const g = EFGS[code] || { name: code, realm: e.realm };
  const n = migrate({ entities: [{ id: uid("e"), kind: "efg", code, label: g.name, realm: g.realm, x: e.x + 40, y: e.y + 48, states: [0, 1, 2].map(i => i < k ? "absent" : (i === k ? "new" : "present")) }] }).entities[0];
  S.entities.push(n);
  for (let i = k; i < 3; i++) if (e.states[i] === "present") e.states[i] = "declining";
  const v = sample(e.x, e.y);
  S.relations.push({ id: uid("r"), from: e.id, to: n.id, type: "transitions", status: "inferred", int: [0, 1, 2].map(i => i >= k ? 2 : 0), src: "",
    because: v ? `Outside the ${e.code} range in ${PER[k]} (${v.t[k].toFixed(1)} °C, ${Math.round(v.pa[k])} mm). Check time lag, soil and management.` : "" });
  save(); select({ t: "e", id: n.id });
}
function relList(e) {
  const rows = S.relations.filter(r => r.from === e.id || r.to === e.id);
  if (!rows.length) return `<p class="empty">No relations yet. Drag from one of its dots to another element.</p>`;
  return rows.map(r => { const out = r.from === e.id, o = byId(out ? r.to : r.from);
    return `<button class="rrow ${relActiveAt(r, P) ? "" : "off"}" data-r="${r.id}"><i style="background:${REL_TYPES[r.type].c}"></i>${out ? REL_TYPES[r.type].label + " " : ""}<b>${esc(nameOf(o))}</b>${out ? "" : " " + REL_TYPES[r.type].label + " this"}</button>`; }).join("");
}
function inspector() {
  const box = $("#inspector");
  if (!sel) {
    box.innerHTML = `<h2>Start here</h2>
      <ol class="how"><li>Drag elements from the library onto the block.</li>
      <li>Hover an element and drag from one of its dots to another element to connect them. Say why.</li>
      <li>Switch the period and set what changes.</li>
      <li>Add your intervention and see what it affects.</li></ol>`;
    return;
  }
  if (sel.t === "e") {
    const e = byId(sel.id);
    if (!e) { sel = null; return inspector(); }
    const title = e.kind === "species" ? `<i>${esc(e.code)}</i>` : esc(nameOf(e));
    const sub = KINDS[e.kind].one + (e.code ? " · " + esc(e.label) : "") + (e.cls ? " · " + esc(e.cls) : "");
    const rlBox = e.kind !== "species" ? "" : `<div class="box"><div class="t">Threat status</div>
        <div class="rlrow"><select id="rlCode"><option value="">Not set</option>${Object.keys(RED_LIST).map(c => `<option value="${c}" ${e.rl && e.rl.code === c ? "selected" : ""}>${c} · ${RED_LIST[c].name}</option>`).join("")}</select></div>
        <div class="field" style="margin:8px 0 0"><label>Which list?</label><select id="rlScope">${Object.keys(RL_SCOPES).map(s => `<option value="${s}" ${e.rl && e.rl.scope === s ? "selected" : ""}>${RL_SCOPES[s]}</option>`).join("")}</select></div>
        <div class="field" style="margin:8px 0 0"><label>Source</label><input id="rlSrc" value="${esc(e.rl ? e.rl.src : "")}" placeholder="e.g. national red list, year"></div>
        <div class="links">${e.gbifKey ? `<a href="https://www.gbif.org/species/${e.gbifKey}" target="_blank" rel="noopener">GBIF page</a>` : ""}<a href="https://www.iucnredlist.org/search?query=${encodeURIComponent(e.code)}" target="_blank" rel="noopener">IUCN Red List</a></div></div>`;
    box.innerHTML = `<h2>${title}</h2><div class="kind">${sub}</div>
      ${rlBox}
      ${e.kind === "driver" || e.kind === "flow" ? "" : readoutBox(e)}
      ${climateBox(e)}
      ${riskBox(e)}
      <div class="field"><label>State in each period</label><div class="st3">${PER.map(p => `<div class="p">${p}</div>`).join("")}${[0, 1, 2].map(i => `<select data-i="${i}" class="${i === P ? "cur" : ""}">${STATES.map(s => `<option ${s === e.states[i] ? "selected" : ""}>${s}</option>`).join("")}</select>`).join("")}</div></div>
      ${e.code ? "" : `<div class="field"><label>Name</label><input id="iName" value="${esc(e.label)}"></div>`}
      <div class="field"><label>${e.kind === "intervention" ? "What does it do, and how?" : e.kind === "driver" ? "How does it show here?" : "Why this state?"}</label><textarea id="iNote" placeholder="Your reasoning">${esc(e.note)}</textarea></div>
      <div class="field"><label>Source</label><input id="iSrc" value="${esc(e.src)}" placeholder="Where does this come from?"></div>
      <div class="field"><label>Notes</label><textarea id="iMemo" placeholder="Anything else: thoughts, further sources, open questions. Appears in the field report.">${esc(e.memo)}</textarea></div>
      <div class="libhead">Relations</div><div class="rlist">${relList(e)}</div>
      <div class="row" style="margin-top:12px"><button class="btn" id="iConn">Connect from here</button><button class="btn danger" id="iDel">Delete</button></div>`;
    $$("#inspector .st3 select").forEach(s => s.onchange = ev => { e.states[+s.dataset.i] = ev.target.value; save(); render(); inspector(); });
    const n = $("#iName"); if (n) n.oninput = ev => { e.label = ev.target.value; save(true); render(); };
    $("#iNote").oninput = ev => { e.note = ev.target.value; save(true); };
    $("#iSrc").oninput = ev => { e.src = ev.target.value; save(true); };
    $("#iMemo").oninput = ev => { e.memo = ev.target.value; save(true); };
    $("#iConn").onclick = () => setConnect(true, e.id);
    $("#iDel").onclick = deleteSelected;
    $$("#inspector .rrow").forEach(b => b.onclick = () => select({ t: "r", id: b.dataset.r }));
    const cc = $("#inspector .cc"); if (cc) cc.addEventListener("toggle", () => { ccOpen = cc.open; });
    $$("#inspector [data-tr]").forEach(b => b.onclick = () => transitionTo(e, b.dataset.tr, climateCheck(e).first));
    $$("#inspector [data-ev]").forEach(inp => inp.onchange = () => { const en = JSON.parse(JSON.stringify(rangeOf(e))), k = inp.dataset.ev, v = +inp.value; (k[0] === "t" ? en.t : en.p)[+k[1]] = v; en.src = (e.env && e.env.src) || ""; e.env = en; save(); render(); inspector(); const d = $("#inspector .rng"); if (d) d.open = true; });
    const es = $("#envSrc"); if (es) es.oninput = ev => { e.env = JSON.parse(JSON.stringify(rangeOf(e))); e.env.src = ev.target.value; save(true); };
    const vu = $("#iVuln"); if (vu) vu.onchange = ev => { e.vuln = +ev.target.value; save(); render(); inspector(); };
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
    $("#rD").onclick = deleteSelected;
  }
}

/* ================= FOOTER ================= */
function footer() {
  $("#info").textContent = savedAt < 0 ? "Could not save in this browser: use Save" : "Saved in this browser";
  $("#btnUndo").disabled = !undoStack.length;
}
/* ================= DATA AND REFERENCES ================= */
function openSources() {
  const o = $("#report"), src = R.sources, b = R.bbox, cam = R.camera || {};
  const row = (k, v) => v ? `<tr><td><b>${k}</b></td><td>${esc(v)}</td></tr>` : "";
  o.innerHTML = `<div class="rp"><div class="rp-head"><div><h1>Data and references</h1><div class="rp-sub">${esc(R.name)}${R.extent ? " · " + R.extent : ""}</div></div>
      <div class="row noprint"><button class="btn dark" id="rpClose">Close</button></div></div>
    ${R.sample ? `<p class="note">The climate values of this demo block are sample data.</p>` : ""}
    <h2>This block</h2><table class="stack"><tbody>
      ${row("Extent", R.extent)}${row("Coordinates", b ? `${b[0].toFixed(3)}–${b[1].toFixed(3)}° N, ${b[2].toFixed(3)}–${b[3].toFixed(3)}° E` : "")}${row("Map projection", R.crs)}
      ${row("View", cam.elevation ? `Orthographic, ${cam.elevation}° above the horizon, turned ${cam.azimuth}° west of north. Heights exaggerated ${(+cam.vertical_exaggeration).toFixed(1)}× (${Math.round(cam.lowest_m)} to ${Math.round(cam.highest_m)} m).` : "")}
      ${row("Package made", R.generated)}</tbody></table>
    <h2>Layers</h2><table class="stack"><tbody>
      ${row("Terrain", src.base)}${hasLayer("efg") ? row("Ecosystems", src.efg) : ""}${row("Vegetation", src.landcover)}${row("Temperature", src.temp)}${hasLayer("prec") ? row("Precipitation", src.prec) : ""}${row("Hydrology", src.hydro)}
      ${row("Species", R.species ? R.species.source + " Fetched " + (R.species.fetched || "") + "." : "Live query of GBIF occurrence records inside the block.")}
      ${row("Values under an element", src.readout)}</tbody></table>
    <p class="note">Only temperature and precipitation carry the ${SCENARIO} projection. Yearly precipitation changes little in most of Europe; the warmest quarter (“Summer”) changes more. Change in vegetation, water, species and human systems is argued in the network, with its evidence marked as observed, projected, inferred or proposed.</p>
    ${R.warnings.length ? `<h2>Notes from the generator</h2><ul>${R.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
    <h2>References</h2><ul class="refs">
      <li>IPCC (2021). Climate Change 2021: The Physical Science Basis. Sixth Assessment Report, Working Group I. Scenario ${SCENARIO}.</li>
      <li>Keith, D. A., Ferrer-Paris, J. R., Nicholson, E. and Kingsford, R. T. (eds.) (2020). The IUCN Global Ecosystem Typology 2.0: Descriptive profiles for biomes and ecosystem functional groups. IUCN, Gland. Codes and names of the functional groups follow this report.</li>
      <li>Keith, D. A. et al. (2022). A function-based typology for Earth’s ecosystems. Nature 610, 513–518.</li>
      <li>Karger, D. N. et al. (2017). Climatologies at high resolution for the Earth’s land surface areas. Scientific Data 4, 170122. CHELSA V2.1.</li>
      <li>GBIF.org, Global Biodiversity Information Facility: occurrence records. IUCN Red List categories as reported by GBIF.</li>
    </ul></div>`;
  o.classList.remove("hidden");
  $("#rpClose").onclick = () => o.classList.add("hidden");
}
/* Called after every change. */
let refreshChrome = function () { footer(); if (!$("#paneProgress").classList.contains("hidden")) buildProgress(); };

/* ================= FIELD REPORT ================= */
function reportHTML() {
  const by = k => S.entities.filter(e => e.kind === k);
  const states = e => e.states.join(" → ");
  const memo = e => [esc(e.memo), e.src ? `<span class="dimtxt">Source: ${esc(e.src)}</span>` : ""].filter(Boolean).join("<br>") || "–";
  const rows = (list, cols) => list.length ? `<table class="stack"><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join("")}</tr></thead><tbody>${list.map(e => `<tr>${cols.map(c => `<td>${c[1](e)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="empty">None yet.</p>`;
  const loc = e => { const v = sample(e.x, e.y); return v && v.t ? v.t.map(t => t.toFixed(1)).join(" → ") + " °C" : "–"; };
  const iss = issues();
  const rel = S.relations.slice().sort((a, b) => a.type.localeCompare(b.type));
  return `<div class="rp-head"><div><h1>Field report · ${esc(S.region.name)}</h1>
      <div class="rp-sub">${esc(S.author || "Author not set")} · ${SCENARIO} · ${PER.join(" · ")} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</div></div>
      <div class="row noprint"><button class="btn" id="rpPrint">Print</button><button class="btn dark" id="rpClose">Close</button></div></div>
    ${R.sample ? `<p class="note">The climate values of this block are sample data. Relations and states are the author's own judgement.</p>` : ""}
    <h2>Ecosystems</h2>${rows(by("efg"), [["Code", e => `<b>${esc(e.code)}</b>`], ["Functional group", e => esc(e.label)], ["Temperature here", loc], ["State", states], ["Reasoning", e => esc(e.note) || "–"], ["Notes", memo]])}
    <h2>Species</h2>${rows(by("species"), [["Species", e => `<i>${esc(e.code)}</i>`], ["Name", e => esc(e.label)], ["Threat status", e => e.rl ? `${e.rl.code} · ${RL_SCOPES[e.rl.scope]}` : "not set"], ["State", states], ["Reasoning", e => esc(e.note) || "–"], ["Notes", memo]])}
    <h2>Hazards and drivers</h2>${rows(by("driver"), [["Driver", e => esc(e.label)], ["IUCN driver class", e => esc(e.cls || "–")], ["State", states], ["Notes", memo]])}
    <h2>Human assets and flows</h2>${rows(by("human").concat(by("flow")), [["Element", e => esc(e.label)], ["Kind", e => KINDS[e.kind].one], ["State", states], ["Reasoning", e => esc(e.note) || "–"], ["Notes", memo]])}
    <h2>Interventions</h2>${rows(by("intervention"), [["Intervention", e => `<b>${esc(e.label)}</b>`], ["From", e => PER[Math.max(0, e.states.findIndex(s => s !== "absent"))]], ["What it does", e => esc(e.note) || "–"], ["Notes", memo]])}
    <h2>Relations</h2>${rows(rel, [["From", r => esc(nameOf(byId(r.from)))], ["", r => `<span style="color:${REL_TYPES[r.type].c}">${REL_TYPES[r.type].label}</span>`], ["To", r => esc(nameOf(byId(r.to)))], ["Evidence", r => STATUS[r.status].label], ["Strength", r => r.int.map(i => INTENSITY[i]).join(" → ")], ["Because", r => esc(r.because) || `<span class="warn">missing</span>`], ["Source", r => esc(r.src) || (STATUS[r.status].needsSource ? `<span class="warn">missing</span>` : "–")]])}
    <h2>Risk by period</h2>${rows(S.entities.filter(e => [0, 1, 2].some(p => riskLevel(e, p).lvl >= 0)), [["Element", e => esc(nameOf(e))], ["Vulnerability", e => LEVELS[e.vuln]]].concat(PER.map((p, i) => [p, e => { const l = riskLevel(e, i).lvl; return l < 0 ? "–" : `<span class="lvl" style="background:${LEVEL_COLORS[l]};color:${l > 1 ? "#fff" : "#222"}">${LEVELS[l]}</span>`; }])))}
    <h2>Still open · ${iss.length}</h2>${iss.length ? `<ul>${iss.map(i => `<li>${esc(i.text)}</li>`).join("")}</ul>` : `<p class="empty">Nothing open.</p>`}`;
}
function openReport() {
  const o = $("#report"); o.innerHTML = `<div class="rp">${reportHTML()}</div>`; o.classList.remove("hidden");
  $("#rpClose").onclick = () => o.classList.add("hidden");
  $("#rpPrint").onclick = () => { try { window.print(); } catch (_) {} };
}
