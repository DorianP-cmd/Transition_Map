/* Transitions Atlas — start-up, the start screen, opening regions, wiring */

function renderAll() {
  buildLibTabs(); buildLibExtras(); buildGbifBox(); buildLib(); buildLayers(); buildLegend(); toolbar();
  applyLayers(); inspector(); footer();
  if (!$("#paneProgress").classList.contains("hidden")) buildProgress();
}

/* ---------- periods ---------- */
function setPeriod(p) {
  P = p;
  $$("#periods button").forEach(b => b.classList.toggle("on", +b.dataset.p === P));
  if (R) { applyLayers(); inspector(); footer(); }
}
let playTimer = null;
function togglePlay() {
  if (playTimer) { clearInterval(playTimer); playTimer = null; }
  else { setPeriod((P + 1) % 3); playTimer = setInterval(() => setPeriod((P + 1) % 3), 1800); }
  $("#btnPlay").textContent = playTimer ? "❚❚" : "▶";
  $("#btnPlay").classList.toggle("on", !!playTimer);
}

/* ---------- left panes ---------- */
function showPane(t) {
  $$("#leftTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  $("#paneLib").classList.toggle("hidden", t !== "lib");
  $("#paneLayers").classList.toggle("hidden", t !== "layers");
  $("#paneProgress").classList.toggle("hidden", t !== "progress");
  if (t === "progress") buildProgress();
  if (t !== "layers" && exploded) setExploded(false);
}

/* ---------- the field report as a file ---------- */
function fileName() { return `field-report_${R.id}_${(S.author || "student").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`; }
function saveFile() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
  a.download = fileName(); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  status("Saving " + a.download);
}
function openFile(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.entities)) throw 0;
      const other = d.region && d.region.id && d.region.id !== R.id;
      replaceReport(d);
      status(other ? `Opened. This report was made for “${d.region.name || d.region.id}”, so positions may not fit this block.` : "Opened " + file.name);
    } catch (_) { status("That file isn't a field report"); }
  };
  rd.readAsText(file);
}

/* ---------- opening a region ---------- */
const LAST_OWN = "atlas:v3:lastOwn";
function openWorkspace(region) {
  R = region;
  sel = null; trace = null; connect = false; connectFrom = null; riskView = false; solo = null; namesMode = null;
  hiddenKinds.clear(); filt.type = filt.status = null;
  exploded = false; tempBefore = null;
  $("#canvas").classList.remove("hidden"); $("#canvasEx").classList.add("hidden"); $("#tools").classList.remove("off"); $("#legend").classList.remove("off");
  gbif.state = "idle"; gbif.items = []; gbif.live = false; gbif.err = "";
  /* one surface layer to start with: the IUCN ecosystems where the package has them, else the vegetation */
  SURFACE.forEach(k => LS[k].on = false); LS[hasLayer("efg") ? "efg" : "landcover"].on = true;

  document.title = "Transitions · " + R.name;
  $("#regionName").textContent = R.name;
  $("#regionMeta").textContent = R.extent ? " · " + R.extent : "";
  $("#regionName").parentNode.title = R.bbox ? `${R.bbox[0].toFixed(2)}–${R.bbox[1].toFixed(2)}° N, ${R.bbox[2].toFixed(2)}–${R.bbox[3].toFixed(2)}° E` : "";
  $("#demoPill").classList.toggle("hidden", !R.demo);
  $("#samplePill").classList.toggle("hidden", !R.sample);
  $("#mDemo").textContent = R.demo ? "Back to my region" : "Open the demo";
  $("#mNew").textContent = R.demo ? "Reset the demo" : "New empty report";
  $("#start").classList.add("hidden");

  loadReport(); buildLayerImages(); showPane("lib"); renderAll();
  loadValues(() => { render(); inspector(); footer(); });
  setCurrent({ mode: R.demo ? "demo" : "region", id: R.id });
  if (!R.demo) { try { localStorage.setItem(LAST_OWN, R.id); } catch (_) {} }
}
async function openStored(id) {
  const rec = await dbGet(id);
  if (!rec) return showStart("That region is no longer stored in this browser. Import its folder again; your report is still here.");
  openWorkspace(regionFromRecord(rec));
}
/* A region from the website: taken from this browser when it is already here and still current, otherwise downloaded. */
async function openHosted(id, quiet) {
  const list = await hostedRegions(quiet ? 2500 : 0), entry = list.find(x => x.id === id);
  let rec = null;
  try { rec = await dbGet(id); } catch (_) {}
  if (rec && (!entry || !rec.hosted || rec.stamp === (entry.stamp || ""))) return openWorkspace(regionFromRecord(rec));
  if (!entry) return showStart(quiet ? "" : "That region is not on this website.");
  $("#start").classList.remove("hidden"); $("#start").classList.add("busy");
  startMessage(`Loading ${entry.name} …`);
  try {
    const fresh = await importHosted(entry, (k, n) => startMessage(`Loading ${entry.name} · ${k} of ${n} files`));
    $("#start").classList.remove("busy");
    openWorkspace(regionFromRecord(fresh));
    status(rec ? `${entry.name} was updated on the website. Your work is unchanged.` : `${entry.name} loaded. Your work is saved in this browser as you go.`);
  } catch (err) {
    $("#start").classList.remove("busy");
    if (rec) { openWorkspace(regionFromRecord(rec)); return; }
    showStart("The region could not be loaded (" + (err && err.message || err) + "). Check the connection and try again.");
  }
}
async function openDemo() {
  try { openWorkspace(await demoRegion()); }
  catch (err) { showStart("The demo could not be loaded (" + (err && err.message || err) + ")."); }
}

/* ---------- start screen ---------- */
function startMessage(text, bad) { const m = $("#startMsg"); m.textContent = text || ""; m.classList.toggle("bad", !!bad); }
async function showStart(msg) {
  $("#start").classList.remove("hidden");
  startMessage(msg || "", !!msg);
  $("#startClose").classList.toggle("hidden", !R);
  const recs = (await dbAll()).sort((a, b) => b.when - a.when), box = $("#stored");
  const count = id => { try { return (JSON.parse(localStorage.getItem("atlas:v3:region:" + id)).entities || []).length; } catch (_) { return 0; } };
  /* regions on the website: one click, no import */
  const hosted = await hostedRegions(4000), hbox = $("#hosted");
  $("#startLead").textContent = hosted.length ? "Choose your region to begin." : "Import your region to begin.";
  $("#dropWrap").open = !hosted.length; $("#dropWrap").classList.toggle("plain", !hosted.length);
  hbox.innerHTML = hosted.length ? `<div class="st-h">Regions</div>` + hosted.map(h => {
    const n = count(h.id), here = recs.some(r => r.id === h.id);
    const bits = [h.student, h.extent_km ? `${h.extent_km[0]} × ${h.extent_km[1]} km` : "", here ? (n ? plural(n, "element") + " in your report" : "on this computer") : ""].filter(Boolean);
    return `<div class="st-row"><button class="st-open" data-id="${esc(h.id)}"><b>${esc(h.name)}</b><span>${esc(bits.join(" · "))}</span></button></div>`;
  }).join("") : "";
  $$("#hosted .st-open").forEach(b => b.onclick = () => openHosted(b.dataset.id));
  recs.splice(0, recs.length, ...recs.filter(r => !hosted.some(h => h.id === r.id && r.hosted)));   // listed above already
  if (!recs.length) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="st-h">On this computer</div>` + recs.map(r => {
    const n = count(r.id), layers = Object.keys(r.files).filter(k => !k.startsWith("v_")).length;
    return `<div class="st-row" data-id="${esc(r.id)}"><button class="st-open"><b>${esc(r.name)}</b><span>${layers} layers · ${n ? plural(n, "element") + " in your report" : "report empty"} · imported ${new Date(r.when).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></button><button class="st-del" title="Remove this region from this browser">Remove</button></div>`;
  }).join("");
  $$("#stored .st-row").forEach(row => {
    const id = row.dataset.id, del = row.querySelector(".st-del");
    row.querySelector(".st-open").onclick = () => openStored(id);
    del.onclick = async () => {
      if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = "Remove region and report?"; return; }
      await dbDel(id); try { localStorage.removeItem("atlas:v3:region:" + id); } catch (_) {}
      if (R && !R.demo && R.id === id) { R = null; setCurrent(null); }
      showStart();
    };
  });
}
async function importFrom(list) {
  startMessage("Reading the region…");
  try {
    const rec = await importPackage(list);
    openWorkspace(regionFromRecord(rec));
    const have = Object.keys(rec.files), layers = have.filter(k => !k.startsWith("v_")).length, vals = have.filter(k => k.startsWith("v_")).length;
    status(`${rec.name}: ${layers} layer images and ${vals} value sheets recognised` + (rec.ignored.length ? ` · ${rec.ignored.length} files not recognised` : "") + (rec.unsaved ? " · this browser can't store it, so import it again next time" : ""));
  } catch (err) { startMessage(err && err.message ? err.message : String(err), true); }
}

/* ---------- start ---------- */
async function boot() {
  $("#periods").innerHTML = PER.map((p, i) => `<button data-p="${i}" class="${i === 0 ? "on" : ""}" title="Period ${i + 1} (key ${i + 1})">${p}</button>`).join("");
  addEventListener("resize", () => { if (R) render(); });

  /* header */
  $$("#periods button").forEach(b => b.onclick = () => setPeriod(+b.dataset.p));
  $("#btnPlay").onclick = togglePlay;
  $("#btnUndo").onclick = undo;
  $("#btnSave").onclick = saveFile;
  $("#fileOpen").onchange = ev => { if (ev.target.files[0]) openFile(ev.target.files[0]); ev.target.value = ""; };
  $("#btnReport").onclick = openReport;
  $("#btnSources").onclick = () => { if (R) openSources(); };
  const closeMenu = () => $("#menu").removeAttribute("open");
  $("#mRegions").onclick = () => { closeMenu(); showStart(); };
  $("#mDemo").onclick = () => {
    closeMenu();
    if (!R.demo) return openDemo();
    const own = localStorage.getItem(LAST_OWN);
    own ? openStored(own) : showStart();
  };
  $("#mNew").onclick = () => { closeMenu(); replaceReport(R.demo ? window.ATLAS_DEMO : blankReport()); status(R.demo ? "Demo reset. Undo brings your changes back." : "Empty report. Undo brings the old one back."); };
  $("#mCopy").onclick = () => { closeMenu(); navigator.clipboard.writeText(JSON.stringify(S, null, 2)).then(() => status("Copied"), () => status("Couldn't copy")); };
  document.addEventListener("click", ev => { if (!ev.target.closest("#menu")) closeMenu(); });

  /* start screen */
  const asList = files => [...files].map(f => ({ path: f.webkitRelativePath || f.name, file: f }));
  $("#pickFolder").onchange = ev => { const l = asList(ev.target.files); ev.target.value = ""; if (l.length) importFrom(l); };
  $("#pickZip").onchange = ev => { const l = asList(ev.target.files); ev.target.value = ""; if (l.length) importFrom(l); };
  $("#startDemo").onclick = openDemo;
  $("#startClose").onclick = () => { if (R) $("#start").classList.add("hidden"); };
  const drop = $("#drop");
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, ev => { ev.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(t => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", async ev => {
    ev.preventDefault();
    const entries = entriesOf(ev.dataTransfer), loose = asList(ev.dataTransfer.files);       // both must be read before the first await
    let list = loose;
    try { if (entries.length) list = await walkEntries(entries); } catch (_) {}
    importFrom(list);
  });
  $("#safariNote").classList.toggle("hidden", !(/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)));

  /* left */
  $$("#leftTabs button").forEach(b => b.onclick = () => showPane(b.dataset.t));
  $("#q").oninput = buildLib;

  /* toolbar */
  $$("#tools [data-trace]").forEach(b => b.onclick = () => {
    if (!sel || sel.t !== "e") return status("Select an element first");
    trace = trace === b.dataset.trace ? null : b.dataset.trace; toolbar(); render();
  });
  $("#btnRisk").onclick = () => { riskView = !riskView; toolbar(); buildLegend(); render(); };
  $("#btnWide").onclick = () => { const on = $("main").classList.toggle("wide"); $("#btnWide").title = on ? "Show the library" : "Hide the library"; render(); };

  /* block */
  /* Background: a click deselects; when zoomed in, dragging moves the view. */
  const cv = $("#canvas");
  cv.addEventListener("pointerdown", ev => {
    if (ev.button) return;
    if (connect) setConnect(false);
    const sx = ev.clientX, sy = ev.clientY, ox = VIEW.x, oy = VIEW.y;
    let moved = false;
    const mv = m => {
      const dx = m.clientX - sx, dy = m.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      if (Z <= 1.001) return;
      const s = VIEW.w / svg.getBoundingClientRect().width;
      VIEW.x = ox - dx * s; VIEW.y = oy - dy * s; applyView(); svg.classList.add("panning");
    };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); svg.classList.remove("panning"); if (!moved) select(null); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
  /* Wheel or trackpad pinch zooms towards the pointer. */
  let wheelRaf = 0, wheelZ = 0, wheelAt = null;
  cv.addEventListener("wheel", ev => {
    if (!R) return;
    ev.preventDefault();
    const d = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY;
    wheelZ = (wheelZ || Z) * Math.exp(-d * (ev.ctrlKey ? 0.012 : 0.0018));
    wheelAt = svgPoint(ev.clientX, ev.clientY);
    if (!wheelRaf) wheelRaf = requestAnimationFrame(() => { wheelRaf = 0; const z = wheelZ; wheelZ = 0; zoomTo(z, wheelAt.x, wheelAt.y); });
  }, { passive: false });
  $("#zIn").onclick = () => zoomTo(Z * 1.5);
  $("#zOut").onclick = () => zoomTo(Z / 1.5);
  $("#zFit").onclick = () => { resetView(); render(); };
  $$("#eSize button").forEach(b => { b.classList.toggle("on", +b.dataset.es === ESIZE); b.onclick = () => setElementSize(+b.dataset.es); });
  cv.addEventListener("dragover", ev => ev.preventDefault());
  cv.addEventListener("drop", ev => {
    ev.preventDefault();
    try { const p = JSON.parse(ev.dataTransfer.getData("text/plain")); const q = svgPoint(ev.clientX, ev.clientY); if (p && KINDS[p.kind]) addElement(p, q.x, q.y); } catch (_) {}
  });

  /* keyboard */
  addEventListener("keydown", ev => {
    if (!R || !$("#start").classList.contains("hidden")) { if (ev.key === "Escape" && R) $("#start").classList.add("hidden"); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { if (!/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); undo(); } return; }
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (ev.key === "Escape") { if (!$("#report").classList.contains("hidden")) return $("#report").classList.add("hidden"); setConnect(false); select(null); }
    else if (ev.key === "c" || ev.key === "C") setConnect(!connect);
    else if (ev.key === "1" || ev.key === "2" || ev.key === "3") setPeriod(+ev.key - 1);
    else if (!exploded && (ev.key === "+" || ev.key === "=")) zoomTo(Z * 1.5);
    else if (!exploded && ev.key === "-") zoomTo(Z / 1.5);
    else if (!exploded && ev.key === "0") { resetView(); render(); }
    else if ((ev.key === "Delete" || ev.key === "Backspace") && sel) { ev.preventDefault(); deleteSelected(); }
  });

  /* Where were we? The link with ?demo opens the demo; otherwise the region used last; otherwise the start screen. */
  /* Coming back: straight into the region that was open, with the work as it was left. A link ending in ?r=<id> opens that region. */
  const cur = getCurrent(), q = new URLSearchParams(location.search);
  try {
    if (q.get("r")) return await openHosted(q.get("r").toLowerCase());
    if (q.has("demo") || (cur && cur.mode === "demo")) return await openDemo();
    if (cur && cur.id) { const rec = await dbGet(cur.id); if (rec) return rec.hosted ? await openHosted(cur.id, true) : openWorkspace(regionFromRecord(rec)); }
  } catch (_) {}
  showStart();
}
boot();
