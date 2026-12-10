/* Transitions Atlas — Basic and Advanced.
   Advanced adds Read, the settlements and grid layers, and five tools: thresholds on an element, compare, isotherm,
   sea level and feedback loops. The settlements layer lives here with what it shares with them. */

/* ================= THE SWITCH ================= */
const MODE_KEY = "atlas:v3:mode";
let ADV = false;
try { ADV = localStorage.getItem(MODE_KEY) === "advanced"; } catch (_) {}
if (/[?&](adv|advanced)(=|&|$)/i.test(location.search)) ADV = true;
let cmpOn = false, isoOn = false, seaOn = false, loopView = false, loopFocus = null;
function markMode() {
  document.body.classList.toggle("adv", ADV);
  const sel = $("#modeSel"); if (sel) sel.value = ADV ? "adv" : "basic";
}
function setMode(adv) {
  ADV = !!adv;
  try { localStorage.setItem(MODE_KEY, ADV ? "advanced" : "basic"); } catch (_) {}
  markMode();
  if (!ADV) { cmpOn = isoOn = seaOn = loopView = false; loopFocus = null; }
  if (R) {
    if (!ADV) { if (reading) setReading(false); if (sel && sel.t === "town") sel = null; }
    buildLayers(); applyLayers(); inspector(); toolbar();
  }
}
function wireMode() {
  markMode();
  const sel = $("#modeSel");
  if (sel) sel.onchange = () => {
    setMode(sel.value === "adv"); sel.blur();
    status(ADV ? "Advanced: read, settlements, thresholds, compare, isotherm, sea level and loops" : "Basic");
  };
}
/* A new region: nothing of the last one is kept. */
function resetAdvanced() {
  VALX = {}; isoCache = {}; isoDrawn = null; seaPrep = null; seaMask = null; builtFor = null; builtURL = "";
  cmpOn = isoOn = seaOn = loopView = false; loopFocus = null; cmp = null; isoLevel = null;
  ["#cmpUI", "#isoCard", "#seaCard"].forEach(s => { const el = $(s); if (el) { el.classList.add("hidden"); el.innerHTML = ""; } });
}
/* What the tools add to the block, after the layers have been set. */
function applyAdvanced() {
  if (!R) return;
  applyCompare(); drawIso(); drawSea();
}
function advToolbar() {
  $("#btnCmp").classList.toggle("on", cmpOn);
  $("#btnIsoT").classList.toggle("on", isoOn);
  $("#btnLoops").classList.toggle("on", loopView);
  const sb = $("#btnSea"), ok = seaPossible();
  sb.classList.toggle("on", seaOn); sb.disabled = !ok;
  sb.title = ok ? "Sea level: the land below a rise you choose, open to the sea" : "Sea level: for blocks on the coast, built with the current region generator";
  document.body.classList.toggle("map-tool", cmpOn || isoOn || seaOn);   // the element buttons step aside while these are on
}

/* ================= VALUE SHEETS OF EVERY SCENARIO =================
   VAL holds the sheets of the scenario on view. Thresholds and the compare slider need the other scenarios too: their
   sheets are loaded the first time they are asked for, and kept until another region is opened. */
let VALX = {};
function scenarioSheet(label, key) {
  const set = R && R.scen[label];
  if (!set) return Promise.resolve(null);
  if (label === SCN && VAL[key]) return Promise.resolve(VAL[key]);
  const id = label + ":" + key;
  if (VALX[id]) return VALX[id];
  const href = set.values[key], region = R;
  if (!href) return Promise.resolve(null);
  return VALX[id] = new Promise(res => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        res(region === R ? x.getImageData(0, 0, c.width, c.height) : null);
      } catch (_) { res(null); }
    };
    im.onerror = () => res(null);
    im.src = href;
  });
}
function avgAround(img, x, y, r, s, o) {
  const W = img.width, H = img.height, d = img.data, t = [0, 0, 0];
  let n = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const px = Math.round(x + dx), py = Math.round(y + dy);
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const i = (py * W + px) * 4;
    if (d[i + 3] < 255) continue;
    n++;
    for (let k = 0; k < 3; k++) t[k] += d[i + k] * s + o;
  }
  return n ? t.map(v => v / n) : null;
}
const sampleRadius = () => Math.max(3, Math.round(5 * R.size[0] / 1400));
/* The three periods of temperature, rain per year and summer rain around a point, for one scenario. */
async function valuesAt(label, x, y) {
  const set = R.scen[label]; if (!set) return null;
  const r = sampleRadius(), out = {};
  for (const [k, key] of [["t", "temp"], ["pa", "pann"], ["ps", "psum"]]) {
    const img = await scenarioSheet(label, key), E = set.enc[key] || {};
    out[k] = img ? avgAround(img, x, y, r, E.s || 1, E.o || 0) : null;
  }
  return out;
}
/* Ground area of one pixel of the block, km² (a flat cell seen from the camera's angle). */
function pxArea() {
  const c = R.camera;
  return c && c.px_per_km && c.elevation ? 1 / (c.px_per_km * c.px_per_km * Math.sin(c.elevation * Math.PI / 180)) : null;
}
const round10 = v => Math.round(v / 10) * 10;
const fmtKm2 = v => v >= 100 ? Math.round(v / 10) * 10 : v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;

/* ================= THRESHOLDS =================
   A limit an element can't survive, set with its source: mean temperature, rain per year or summer rain, above or below a
   value. It is checked against the values at the element's place in every period and scenario. A crossed limit marks
   the element, and counts in Risk as a climate threat: the further it is crossed, the stronger. */
const THR_VARS = {
  t:  { name: "Mean temperature", short: "mean temperature", unit: "°C", step: 0.5 },
  pa: { name: "Rain per year",    short: "rain per year",    unit: "mm", step: 10 },
  ps: { name: "Summer rain",      short: "summer rain",      unit: "mm", step: 5 }
};
const THR_KINDS = ["efg", "species", "human", "flow"];
let thrOpen = null;
/* how far past the limit: temperature in degrees, rain as a share of the limit */
function thrPast(th, v) { const d = th.op === "above" ? v - th.lim : th.lim - v; return th.v === "t" ? d : d / Math.max(1, Math.abs(th.lim)); }
function thrStrength(th, v) {
  if (v == null || !isFinite(v) || !isFinite(th.lim)) return 0;
  const d = thrPast(th, v);
  if (d <= 0) return 0;
  return th.v === "t" ? (d < 0.5 ? 1 : d < 1.5 ? 2 : 3) : (d < 0.05 ? 1 : d < 0.15 ? 2 : 3);
}
const thrPastText = (th, v) => th.v === "t" ? thrPast(th, v).toFixed(1) + " °C" : Math.round(thrPast(th, v) * 100) + " %";
/* The most crossed limit of an element in a period, for the scenario on view. */
function thrCrossed(e, p) {
  if (!e || !e.thr || !e.thr.length || !presentAt(e, p)) return null;
  const v = sample(e.x, e.y); if (!v) return null;
  let best = null;
  for (const th of e.thr) {
    const arr = v[th.v]; if (!arr) continue;
    const lvl = thrStrength(th, arr[p]);
    if (lvl && (!best || lvl > best.lvl)) best = { lvl, th, v: arr[p] };
  }
  return best;
}
function thrDefault(e, key) {
  const v = sample(e.x, e.y) || {};
  if (key === "t") return { v: "t", op: "above", lim: v.t ? Math.round((v.t[0] + 2) * 2) / 2 : 12, src: "" };
  if (key === "pa") return { v: "pa", op: "below", lim: v.pa ? round10(v.pa[0] * 0.8) : 500, src: "" };
  return { v: "ps", op: "below", lim: v.ps ? Math.round(v.ps[0] * 0.9 / 5) * 5 : 150, src: "" };
}
function thrStateNote(e) {
  const p = [0, 1, 2].find(i => ["present", "expanding", "new"].includes(e.states[i]) && thrCrossed(e, i));
  return p === undefined ? `Fits the states you set, under ${esc(SCN)}.`
    : `<span class="viol">Crossed in ${PER[p]} but marked “${esc(e.states[p])}”:</span> change the state, or explain why it survives.`;
}
function thresholdsBox(e) {
  if (!ADV || !THR_KINDS.includes(e.kind)) return "";
  const list = e.thr || [], v = sample(e.x, e.y);
  if (!v || !v.t) return `<div class="box"><div class="t">Thresholds</div><div class="small dimtxt">Place it on the terrain to check limits against the values there.</div></div>`;
  const now = [0, 1, 2].find(p => thrCrossed(e, p));
  const head = !list.length ? "none set" : now === undefined ? "all hold" : `<span class="viol">crossed in ${PER[now]}</span>`;
  const item = (th, k) => `<div class="thr-item" data-k="${k}">
      <div class="thr-rule"><select class="dsel2" data-f="v" aria-label="Value">${Object.keys(THR_VARS).map(x => `<option value="${x}" ${x === th.v ? "selected" : ""}>${THR_VARS[x].name}</option>`).join("")}</select>
        <select class="dsel2" data-f="op" aria-label="Above or below">${["below", "above"].map(o => `<option ${o === th.op ? "selected" : ""}>${o}</option>`).join("")}</select>
        <input class="dnum2" type="number" data-f="lim" step="${THR_VARS[th.v].step}" value="${th.lim}" aria-label="Limit"><span class="u">${THR_VARS[th.v].unit}</span>
        <button class="thr-x" data-del="${k}" title="Remove this limit" aria-label="Remove this limit">×</button></div>
      <div class="thg" data-mx="${k}"><div class="small dimtxt" style="grid-column:1/-1">Reading the values …</div></div>
      <div class="thr-v" data-vd="${k}"></div>
      <div class="thr-src"><input data-f="src" value="${esc(th.src || "")}" placeholder="Source for this limit"><span class="warn" data-sw="${k}">${th.src && th.src.trim() ? "" : "· required"}</span></div></div>`;
  const open = thrOpen === null ? true : thrOpen;
  return `<details class="box cc thr" id="thrBox" ${open ? "open" : ""}><summary><span class="t">Thresholds</span> · <span id="thrHead">${head}</span></summary>
    <div class="small dimtxt thr-intro">What it can't survive. Each limit is checked against the values at its place, in every period and scenario. A crossed limit marks it and counts in Risk as a climate threat.</div>
    ${list.map(item).join("")}
    <button class="btn" id="thrAdd">+ Add a threshold</button>
    ${list.length ? `<div class="src" id="thrNote">${thrStateNote(e)}</div>` : ""}</details>`;
}
function thrMatrix(th, vals) {
  const labs = R.scenarioLabels.filter(l => vals[l] && vals[l][th.v]);
  if (!labs.length) return `<div class="small dimtxt" style="grid-column:1/-1">No values here.</div>`;
  const f = th.v === "t" ? x => x.toFixed(1) : x => Math.round(x), x = v => thrStrength(th, v) ? "x" : "";
  let h = `<div></div>${PER.map((p, i) => `<div class="thh ${i === P ? "on" : ""}">${p}</div>`).join("")}`;
  labs.forEach((l, r) => {
    const a = vals[l][th.v];
    h += `<div class="thk ${l === SCN ? "on" : ""}">${l}</div>`;
    if (r === 0) h += `<div class="thc obs ${x(a[0])} ${P === 0 ? "cur" : ""}" style="grid-row:span ${labs.length}">${f(a[0])}<span>observed</span></div>`;
    h += [1, 2].map(i => `<div class="thc ${x(a[i])} ${i === P && l === SCN ? "cur" : ""}">${f(a[i])}</div>`).join("");
  });
  return h;
}
const andList = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "";
function thrVerdict(th, vals) {
  const labs = R.scenarioLabels.filter(l => vals[l] && vals[l][th.v]);
  if (!labs.length) return "";
  if (thrStrength(th, vals[labs[0]][th.v][0])) return `<span class="viol">Already crossed in ${PER[0]}.</span>`;
  const hit = labs.map(l => [l, [1, 2].find(i => thrStrength(th, vals[l][th.v][i]))]).filter(x => x[1] !== undefined);
  if (!hit.length) return "Holds in every period and scenario.";
  const first = Math.min(...hit.map(x => x[1])), later = hit.filter(x => x[1] > first).map(x => x[0]);
  const free = labs.filter(l => !hit.some(x => x[0] === l));
  return `<span class="viol">Crossed in ${PER[first]}</span> under ${andList(hit.filter(x => x[1] === first).map(x => x[0]))}` +
    (later.length ? `, in ${PER[2]} under ${andList(later)}` : "") + "." + (free.length ? ` Holds under ${andList(free)}.` : "");
}
let thrSeq = 0;
async function fillThresholds(e) {
  const box = $("#thrBox"); if (!box || !(e.thr || []).length) return;
  const seq = ++thrSeq, vals = {};
  for (const l of R.scenarioLabels) vals[l] = await valuesAt(l, e.x, e.y);
  if (seq !== thrSeq || !sel || sel.t !== "e" || sel.id !== e.id || !$("#thrBox")) return;   // the panel has changed meanwhile
  (e.thr || []).forEach((th, k) => {
    const m = $(`#thrBox [data-mx="${k}"]`), vd = $(`#thrBox [data-vd="${k}"]`);
    if (m) m.innerHTML = thrMatrix(th, vals);
    if (vd) vd.innerHTML = thrVerdict(th, vals);
  });
}
function wireThresholds(e) {
  const box = $("#thrBox"); if (!box) return;
  box.addEventListener("toggle", () => { thrOpen = box.open; });
  const again = () => { save(); render(); inspector(); };
  const refresh = () => {
    const now = [0, 1, 2].find(p => thrCrossed(e, p));
    $("#thrHead").innerHTML = now === undefined ? "all hold" : `<span class="viol">crossed in ${PER[now]}</span>`;
    const n = $("#thrNote"); if (n) n.innerHTML = thrStateNote(e);
    fillThresholds(e);
  };
  $$("#thrBox .thr-item").forEach(it => {
    const th = e.thr[+it.dataset.k];
    it.querySelectorAll("select").forEach(s => s.onchange = () => {
      if (s.dataset.f === "v") Object.assign(th, thrDefault(e, s.value), { src: th.src });
      else th.op = s.value;
      again();
    });
    const lim = it.querySelector("[data-f=lim]");
    lim.oninput = () => { const v = parseFloat(lim.value); if (!isFinite(v)) return; th.lim = v; save(true); render(); refresh(); };
    const src = it.querySelector("[data-f=src]");
    src.oninput = () => { th.src = src.value; it.querySelector("[data-sw]").textContent = th.src.trim() ? "" : "· required"; save(true); };
  });
  $$("#thrBox [data-del]").forEach(b => b.onclick = () => { e.thr.splice(+b.dataset.del, 1); again(); });
  $("#thrAdd").onclick = () => { e.thr = e.thr || []; e.thr.push(thrDefault(e, "ps")); thrOpen = true; again(); };
  fillThresholds(e);
}
/* The line in the risk panel that says what a crossed limit adds. */
function thrRiskText(e, pr) {
  const c = pr && pr.thr; if (!c) return "";
  const what = `your ${THR_VARS[c.th.v].short} limit is crossed by ${thrPastText(c.th, c.v)} (${INTENSITY[c.lvl]})`;
  return pr.clim > c.lvl ? ` Climate: ${what}; the climate hazards you drew weigh more, so they count.`
    : pr.clim ? ` Climate: ${what}; it weighs more than the climate hazards you drew, so it counts instead of them.`
    : ` Climate: ${what}, counted as a threat.`;
}

/* ================= FEEDBACK LOOPS =================
   Every relation has a sign: + where more of one gives more of the next, − where it gives less. It follows the type of
   relation and can be flipped. A closed chain is a loop: an even number of − reinforces a change (R), an odd number
   pushes back against it (B). */
const SIGN_DEFAULT = { supports: 1, supplies: 1, threatens: -1, moves: 1, transitions: -1 };
function signDefault(r) {
  if (r.type === "mitigates") { const t = byId(r.to); return t && t.kind === "driver" ? -1 : 1; }
  return SIGN_DEFAULT[r.type] || 1;
}
const relSign = r => r.sign === 1 || r.sign === -1 ? r.sign : signDefault(r);
function findLoops(p) {
  const act = S.relations.filter(r => relActiveAt(r, p) && byId(r.from) && byId(r.to));
  const adj = {}; act.forEach(r => (adj[r.from] = adj[r.from] || []).push(r));
  const loops = [], seen = new Set(), MAX = 60;
  const walk = (start, cur, path, rels) => {
    if (loops.length >= MAX) return;
    for (const r of adj[cur] || []) {
      if (r.to === start) { const k = rels.concat(r.id).sort().join(); if (!seen.has(k)) { seen.add(k); loops.push({ nodes: path.slice(), rels: rels.concat(r.id), key: k }); } }
      else if (!path.includes(r.to) && r.to > start) walk(start, r.to, path.concat(r.to), rels.concat(r.id));
    }
  };
  for (const e of S.entities) walk(e.id, e.id, [e.id], []);
  loops.forEach(l => { l.neg = l.rels.filter(id => relSign(relById(id)) < 0).length; l.kind = l.neg % 2 ? "B" : "R"; });
  loops.sort((a, b) => a.kind === b.kind ? a.rels.length - b.rels.length : a.kind === "R" ? -1 : 1);
  let nR = 0, nB = 0;
  loops.forEach(l => l.label = l.kind + (l.kind === "R" ? ++nR : ++nB));
  return loops;
}
function setLoops(on) {
  loopView = !!on && ADV && !!R; loopFocus = null;
  if (loopView) { trace = null; if (sel && sel.t !== "e" && sel.t !== "r") sel = null; }
  toolbar(); render(); inspector(); status();
}
const LOOP_COL = { R: "#e07020", B: "#1f8f86" };
/* the same curve as the relation's arrow */
function relCurve(r) {
  const a = byId(r.from), b = byId(r.to), [x1, y1] = edgePoint(a, b.x, b.y), [x2, y2] = edgePoint(b, a.x, a.y);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, nx = -(y2 - y1), ny = x2 - x1, L = Math.hypot(nx, ny) || 1;
  return { x1, y1, x2, y2, cx: mx + nx / L * 18 * U, cy: my + ny / L * 18 * U };
}
const onCurve = (q, t) => [(1 - t) * (1 - t) * q.x1 + 2 * (1 - t) * t * q.cx + t * t * q.x2, (1 - t) * (1 - t) * q.y1 + 2 * (1 - t) * t * q.cy + t * t * q.y2];
function drawLoops(LP) {
  const halo = $("#gHalo"), top = $("#gLoop");
  halo.innerHTML = ""; top.innerHTML = "";
  if (!LP) return;
  const show = loopFocus ? LP.filter(l => l.key === loopFocus) : LP, inLoop = new Set(show.flatMap(l => l.rels));
  show.forEach(l => l.rels.forEach(id => { const r = relById(id), q = relCurve(r);
    mk("path", { d: `M${q.x1},${q.y1} Q${q.cx},${q.cy} ${q.x2},${q.y2}`, fill: "none", stroke: LOOP_COL[l.kind], "stroke-opacity": 0.28, "stroke-width": 13 * U, "stroke-linecap": "round" }, halo); }));
  for (const r of S.relations) {
    if (!relActiveAt(r, P) || !relShown(r)) continue;
    const q = relCurve(r), [x, y] = onCurve(q, 0.7), s = relSign(r);
    const g = mk("g", { transform: `translate(${x},${y}) scale(${U})`, opacity: inLoop.has(r.id) ? 1 : 0.3 }, top);
    mk("circle", { r: 8.5, fill: "#fff", stroke: s < 0 ? "#d9583b" : "#555", "stroke-width": 1.4 }, g);
    mk("text", { y: 4.5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: s < 0 ? "#d9583b" : "#222" }, g).textContent = s < 0 ? "−" : "+";
  }
  show.forEach(l => {
    const ps = l.nodes.map(byId), cx = ps.reduce((t, e) => t + e.x, 0) / ps.length, cy = ps.reduce((t, e) => t + e.y, 0) / ps.length;
    let A = 0; ps.forEach((e, i) => { const f = ps[(i + 1) % ps.length]; A += e.x * f.y - f.x * e.y; });
    const cw = A > 0, col = LOOP_COL[l.kind], r = 19, a0 = -0.5, a1 = a0 + 5.1 * (cw ? 1 : -1);
    const g = mk("g", { transform: `translate(${cx},${cy}) scale(${U})` }, top);
    mk("circle", { r: 30, fill: "#fff", "fill-opacity": 0.94, stroke: col, "stroke-opacity": 0.35 }, g);
    const p0 = [r * Math.cos(a0), r * Math.sin(a0)], p1 = [r * Math.cos(a1), r * Math.sin(a1)];
    mk("path", { d: `M${p0[0]},${p0[1]} A${r},${r} 0 1 ${cw ? 1 : 0} ${p1[0]},${p1[1]}`, fill: "none", stroke: col, "stroke-width": 3, "stroke-linecap": "round" }, g);
    const tx = cw ? -Math.sin(a1) : Math.sin(a1), ty = cw ? Math.cos(a1) : -Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1);
    mk("path", { d: `M${p1[0] + tx * 8},${p1[1] + ty * 8} L${p1[0] + nx * 5.5},${p1[1] + ny * 5.5} L${p1[0] - nx * 5.5},${p1[1] - ny * 5.5} Z`, fill: col }, g);
    mk("text", { y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: col }, g).textContent = l.label;
  });
}
function loopsPanel(box) {
  const LP = findLoops(P);
  const nm = e => e.kind === "species" ? `<i>${esc(e.code)}</i>` : esc(e.kind === "efg" ? e.code + " " + e.label : e.label);
  const story = l => l.kind === "R"
    ? (l.neg ? `${l.neg} minus signs cancel out: ` : "No minus sign: ") + "a change runs once round the loop and comes back bigger. What declines, declines faster; what grows, grows faster."
    : (l.neg === 1 ? "One minus sign" : `${l.neg} minus signs, an odd number`) + ": the loop pushes back against a change and tends to hold things in balance.";
  const chain = l => l.nodes.map((id, i) => { const r = relById(l.rels[i]), s = relSign(r);
      return `<div class="ch-el">${nm(byId(id))}</div><div class="ch-lk"><span class="sg ${s < 0 ? "m" : ""}">${s < 0 ? "−" : "+"}</span>${REL_TYPES[r.type].label}</div>`; }).join("") +
    `<div class="ch-el back">back to ${nm(byId(l.nodes[0]))}</div>`;
  const card = l => `<button class="lp ${l.kind} ${loopFocus === l.key ? "on" : ""}" data-key="${l.key}"><div class="lp-h"><span class="lp-tag ${l.kind}">${l.label}</span>${l.kind === "R" ? "Reinforcing" : "Balancing"}<span class="n">${plural(l.rels.length, "relation")}</span></div>
      <div class="lp-chain">${chain(l)}</div><div class="small">${story(l)}</div></button>`;
  box.innerHTML = `<h2>Feedback loops</h2><div class="kind">${PER[P]} · ${LP.length ? plural(LP.length, "loop") + " in your network" : "no loop yet"}</div>
    ${LP.length ? LP.map(card).join("") : `<p class="small dimtxt">A loop is a chain of relations that comes back to where it started: A affects B, B affects C, C affects A. Connect your elements until one closes.</p>`}
    <div class="src" style="margin-top:4px"><b>+</b> more of one gives more of the next. <b>−</b> more gives less. The signs follow the type of relation: supports, supplies and moves +; threatens and transitions −; mitigates + for what it protects and − for a hazard it reduces. Flip any of them in the relation's panel. An even number of − reinforces (R), an odd number balances (B). Only relations active in ${PER[P]} count${LP.length ? "; click a loop to show it alone" : ""}.</div>`;
  $$("#inspector .lp").forEach(b => b.onclick = () => { loopFocus = loopFocus === b.dataset.key ? null : b.dataset.key; render(); inspector(); });
}
function signField(r) {
  if (!ADV) return "";
  const s = relSign(r), d = signDefault(r);
  return `<div class="field"><label>Sign <span class="dimtxt">· for feedback loops</span></label>
    <div class="seg mini" id="rSign"><button data-s="1" class="${s > 0 ? "on" : ""}">+ more gives more</button><button data-s="-1" class="${s < 0 ? "on" : ""}">− more gives less</button></div>
    <div class="hintline">${r.sign && r.sign !== d ? `Changed by you; “${REL_TYPES[r.type].label}” is ${d > 0 ? "+" : "−"} by default.` : `“${REL_TYPES[r.type].label}” is ${d > 0 ? "+" : "−"} by default.`}</div></div>`;
}
function wireSign(r) {
  $$("#rSign button").forEach(b => b.onclick = () => { const s = +b.dataset.s; r.sign = s === signDefault(r) ? null : s; save(); render(); inspector(); });
}

/* ================= COMPARE =================
   A line across the block: one period and scenario on its left, another on its right, for temperature, summer rain or
   rain per year (the other layers are one map each, so there is nothing to compare). */
let cmp = null;
const CMP_LAYERS = [["temp", "Temperature", "temp", "°C"], ["precs", "Summer rain", "psum", "mm"], ["prec", "Rain per year", "pann", "mm"]];
function setCompare(on) {
  cmpOn = !!on && ADV && !!R && !exploded && R.layers.temp.some(Boolean);
  if (cmpOn && !cmp) cmp = { key: "temp", L: { p: 0, s: SCN }, R: { p: P || 2, s: SCN }, f: 0.5 };
  if (cmpOn) buildCmpUI();
  applyCompare(); toolbar(); render(); status();
}
function cmpHref(side) {
  const set = R.scen[side.s] || R.scen[SCN], list = (set && set.layers[cmp.key]) || R.layers[cmp.key] || [];
  return list[side.p] || (R.layers[cmp.key] || [])[side.p] || "";
}
function applyCompare() {
  const gc = $("#gCmp"); if (!gc) return;
  const on = cmpOn && !exploded;
  gc.style.display = on ? "" : "none";
  ["LG_efg", "LG_landcover", "LG_temp", "LG_prec"].forEach(id => { const el = $("#" + id); if (el) el.style.display = on ? "none" : ""; });
  $("#cmpUI").classList.toggle("hidden", !on);
  if (!on) return;
  $("#cmpA").setAttribute("href", cmpHref(cmp.L)); $("#cmpB").setAttribute("href", cmpHref(cmp.R));
  updateCmpClip();
}
/* the divider sits at a share of the canvas width; the clip follows it in block coordinates, whatever the zoom */
function updateCmpClip() {
  if (!cmpOn || !cmp) return;
  const cv = $("#canvas").getBoundingClientRect(), wrap = $(".canvasWrap").getBoundingClientRect();
  if (!cv.width) return;
  const sx = cv.left + cv.width * cmp.f, ux = svgPoint(sx, cv.top + cv.height / 2).x;
  $("#cmpClipL rect").setAttribute("width", ux + 1e5); $("#cmpClipR rect").setAttribute("x", ux);
  $("#cmpA").dataset.cx1 = ux; $("#cmpB").dataset.cx0 = ux;
  const left = sx - wrap.left, line = $("#cmpLine");
  if (line) line.style.left = left + "px";
  const pl = $("#cmpPL"), pr = $("#cmpPR");
  if (pl) pl.style.right = (wrap.width - left + 14) + "px";
  if (pr) pr.style.left = (left + 14) + "px";
}
function buildCmpUI() {
  const ui = $("#cmpUI");
  const side = (k, s) => `<div class="cmp-pill2" id="cmpP${k}">
      <div class="row"><select data-side="${k}" data-f="p" aria-label="Period">${PER.map((p, i) => `<option value="${i}" ${i === s.p ? "selected" : ""}>${p}</option>`).join("")}</select>
      <select data-side="${k}" data-f="s" aria-label="Scenario" ${s.p === 0 ? "disabled" : ""}>${s.p === 0 ? `<option>observed</option>` : R.scenarioLabels.map(l => `<option ${l === s.s ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="mean" id="cmpM${k}">Block mean …</div></div>`;
  ui.innerHTML = `<div class="cmp" id="cmpLine"><div class="cmp-line"></div><div class="cmp-knob" id="cmpKnob" title="Drag to move the line" role="slider" tabindex="0" aria-label="Divider"><svg width="22" height="14" viewBox="0 0 22 14" fill="#161616"><path d="M7 1 1 7l6 6z"/><path d="M15 1l6 6-6 6z"/></svg></div></div>
    <div class="cmp-seg"><span>Compare</span><div class="seg">${CMP_LAYERS.filter(([k]) => R.layers[k].some(Boolean)).map(([k, n]) => `<button data-k="${k}" class="${k === cmp.key ? "on" : ""}">${n}</button>`).join("")}</div></div>
    ${side("L", cmp.L)}${side("R", cmp.R)}`;
  $$("#cmpUI .cmp-seg button").forEach(b => b.onclick = () => { cmp.key = b.dataset.k; buildCmpUI(); applyCompare(); });
  $$("#cmpUI select").forEach(s => s.onchange = () => {
    const sd = cmp[s.dataset.side];
    if (s.dataset.f === "p") sd.p = +s.value; else sd.s = s.value;
    if (!R.scen[sd.s]) sd.s = SCN;
    buildCmpUI(); applyCompare();
  });
  const knob = $("#cmpKnob");
  knob.addEventListener("pointerdown", ev => {
    ev.preventDefault(); ev.stopPropagation(); knob.setPointerCapture(ev.pointerId);
    const mv = m => { const cv = $("#canvas").getBoundingClientRect(); cmp.f = Math.max(0.04, Math.min(0.96, (m.clientX - cv.left) / cv.width)); updateCmpClip(); };
    const up = () => { knob.removeEventListener("pointermove", mv); knob.removeEventListener("pointerup", up); };
    knob.addEventListener("pointermove", mv); knob.addEventListener("pointerup", up);
  });
  knob.addEventListener("keydown", ev => {
    const d = ev.key === "ArrowLeft" ? -0.02 : ev.key === "ArrowRight" ? 0.02 : 0;
    if (d) { ev.preventDefault(); cmp.f = Math.max(0.04, Math.min(0.96, cmp.f + d)); updateCmpClip(); }
  });
  cmpMeans();
}
const meanCache = {};
async function cmpMeans() {
  const lay = CMP_LAYERS.find(x => x[0] === cmp.key), key = lay[2], unit = lay[3];
  for (const k of ["L", "R"]) {
    const sd = cmp[k], label = R.scen[sd.s] ? sd.s : SCN, id = `${R.id}:${label}:${key}:${sd.p}`;
    let m = meanCache[id];
    if (m === undefined) {
      const img = await scenarioSheet(label, key), E = (R.scen[label].enc || {})[key] || {};
      m = null;
      if (img) { let s = 0, n = 0; const d = img.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { s += d[i + sd.p] * (E.s || 1) + (E.o || 0); n++; } m = n ? s / n : null; }
      meanCache[id] = m;
    }
    const el = $("#cmpM" + k);
    if (el) el.innerHTML = m == null ? "" : `Block mean <b>${unit === "°C" ? m.toFixed(1) : Math.round(m)} ${unit}</b>`;
  }
}

/* ================= ISOTHERM =================
   The line where the yearly mean temperature is one value, in each period: drawn from the temperature sheet of the
   scenario on view. Its height is read from the terrain under it. */
let isoLevel = null, isoCache = {}, isoDrawn = null;
const ISO_STYLE = [{ c: "#2b2b2b", d: "" }, { c: "#d07a12", d: "8 5" }, { c: "#b3261e", d: "2.5 3.5" }];
function setIso(on) {
  isoOn = !!on && ADV && !!R && !exploded && !!VAL.temp;
  if (isoOn && isoLevel === null) isoLevel = isoStart();
  drawIso(); toolbar(); status();
}
/* A first value: the freezing line where the block has one in 1981–2010 and still some of it in 2071–2100. Otherwise the
   temperature with a line in 1981–2010 and in as many of the later periods as possible, the most even split first. */
function isoStart() {
  const d = VAL.temp.data, E = R.enc.temp, per = [[], [], []];
  for (let i = 0; i < d.length; i += 4 * 5) if (d[i + 3] === 255) for (let k = 0; k < 3; k++) per[k].push(d[i + k] * E.s + E.o);
  if (!per[0].length) return 10;
  per.forEach(a => a.sort((x, y) => x - y));
  const below = (a, L) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < L) lo = m + 1; else hi = m; } return lo / a.length; };
  if (below(per[0], 0) > 0.1 && below(per[2], 0) > 0.02) return 0;
  const lo = Math.ceil(Math.min(...per.map(a => a[0]))), hi = Math.floor(Math.max(...per.map(a => a[a.length - 1])));
  let best = null, bestN = 0, bestS = 0;
  for (let L = lo; L <= hi; L++) {
    const sp = per.map(a => { const f = below(a, L); return Math.min(f, 1 - f); });
    if (sp[0] <= 0.01) continue;
    const has = sp.filter(v => v > 0.01), n = has.length, m = Math.min(...has);
    if (n > bestN || (n === bestN && m > bestS)) { best = L; bestN = n; bestS = m; }
  }
  return best !== null ? best : Math.round(per[0][per[0].length >> 1]);
}
function elevAt(x, y) {
  const px = Math.round(x), py = Math.round(y);
  if (VAL.elev) { const W = VAL.elev.width, i = (py * W + px) * 4, d = VAL.elev.data; if (d[i + 3] === 255) return (d[i] * 256 + d[i + 1]) * R.enc.elevf.s + R.enc.elevf.o; }
  if (VAL.lc) { const W = VAL.lc.width, i = (py * W + px) * 4, d = VAL.lc.data; if (d[i + 3] === 255) return d[i + 2] * R.enc.elev.s; }
  return null;
}
/* Contours with marching squares on half-resolution cells; jumps at slopes hidden from the camera break the line. */
function isoContour(img, ch, E, level) {
  const S2 = 2, W = img.width, H = img.height, w = Math.floor(W / S2), h = Math.floor(H / S2), d = img.data;
  const T = new Float32Array(w * h), ok = new Uint8Array(w * h);
  let cold = 0, all = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let s = 0, n = 0;
    for (let b = 0; b < S2; b++) for (let a = 0; a < S2; a++) { const k = ((j * S2 + b) * W + i * S2 + a) * 4; if (d[k + 3] === 255) { s += d[k + ch]; n++; } }
    if (n === S2 * S2) { const t = s / n * E.s + (E.o || 0); T[j * w + i] = t; ok[j * w + i] = 1; all++; if (t < level) cold++; }
  }
  const good = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (!ok[k]) continue;
    let g = 1;
    if (i > 0 && ok[k - 1] && Math.abs(T[k - 1] - T[k]) > 2.5) g = 0;
    if (i < w - 1 && ok[k + 1] && Math.abs(T[k + 1] - T[k]) > 2.5) g = 0;
    if (j > 0 && ok[k - w] && Math.abs(T[k - w] - T[k]) > 2.5) g = 0;
    if (j < h - 1 && ok[k + w] && Math.abs(T[k + w] - T[k]) > 2.5) g = 0;
    good[k] = g;
  }
  let A = T;
  for (let pass = 0; pass < 2; pass++) {                              // a light smoothing, inside what is good
    const B = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i; if (!good[k]) continue;
      let s = 0, n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= w || jj >= h) continue;
        const kk = jj * w + ii; if (good[kk]) { s += A[kk]; n++; }
      }
      B[k] = s / n;
    }
    A = B;
  }
  const P0 = i => i * S2 + S2 / 2, pts = [];
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const k0 = j * w + i, k1 = k0 + 1, k2 = k0 + w + 1, k3 = k0 + w;
    if (!good[k0] || !good[k1] || !good[k2] || !good[k3]) continue;
    const a = A[k0], b = A[k1], c = A[k2], e = A[k3];
    const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (e > level ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const top = () => [k0 * 2, P0(i) + (level - a) / (b - a) * S2, P0(j)];
    const right = () => [k1 * 2 + 1, P0(i + 1), P0(j) + (level - b) / (c - b) * S2];
    const bottom = () => [k3 * 2, P0(i) + (level - e) / (c - e) * S2, P0(j + 1)];
    const left = () => [k0 * 2 + 1, P0(i), P0(j) + (level - a) / (e - a) * S2];
    switch (idx) {
      case 1: case 14: pts.push(left(), bottom()); break;
      case 2: case 13: pts.push(bottom(), right()); break;
      case 3: case 12: pts.push(left(), right()); break;
      case 4: case 11: pts.push(top(), right()); break;
      case 6: case 9: pts.push(top(), bottom()); break;
      case 7: case 8: pts.push(left(), top()); break;
      default: {                                                      // 5 and 10: a saddle, decided by the middle
        const mid = (a + b + c + e) / 4 > level;
        if ((idx === 5) === mid) pts.push(left(), top(), bottom(), right()); else pts.push(left(), bottom(), top(), right());
      }
    }
  }
  /* join the pieces into lines through the cell edges they share */
  const n = pts.length / 2, used = new Uint8Array(n), at = new Map();
  for (let s = 0; s < n; s++) for (const p of [pts[2 * s], pts[2 * s + 1]]) { const l = at.get(p[0]); l ? l.push(s) : at.set(p[0], [s]); }
  const grow = (end, out) => {
    for (;;) {
      const s = (at.get(end[0]) || []).find(x => !used[x]);
      if (s === undefined) return;
      used[s] = 1;
      const p = pts[2 * s], q = pts[2 * s + 1];
      end = p[0] === end[0] ? q : p; out.push(end);
    }
  };
  const lines = [];
  for (let s = 0; s < n; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const fwd = [pts[2 * s], pts[2 * s + 1]], back = [];
    grow(fwd[1], fwd); grow(fwd[0], back);
    const all = back.reverse().concat(fwd).map(p => [p[1], p[2]]);
    let len = 0; for (let k = 1; k < all.length; k++) len += Math.hypot(all[k][0] - all[k - 1][0], all[k][1] - all[k - 1][1]);
    if (len >= 30) lines.push(smoothLine(simplify(all, 0.8)));
  }
  return { lines, cold: cold * S2 * S2, all: all * S2 * S2 };
}
function simplify(p, tol) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bd = tol;
    const [ax, ay] = p[a], [bx, by] = p[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    for (let k = a + 1; k < b; k++) {
      const dd = L ? Math.abs(dy * p[k][0] - dx * p[k][1] + bx * ay - by * ax) / L : Math.hypot(p[k][0] - ax, p[k][1] - ay);
      if (dd > bd) { bd = dd; best = k; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return p.filter((_, k) => keep[k]);
}
function smoothLine(p) {
  for (let r = 0; r < 2; r++) {
    if (p.length < 3) return p;
    const q = [p[0]];
    for (let k = 0; k < p.length - 1; k++) {
      const [x0, y0] = p[k], [x1, y1] = p[k + 1];
      q.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
    }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}
function isoData() {
  const id = `${R.id}:${SCN}:${isoLevel}`;
  if (isoCache[id]) return isoCache[id];
  const out = [0, 1, 2].map(ch => {
    const c = isoContour(VAL.temp, ch, R.enc.temp, isoLevel), el = [];
    c.lines.forEach(l => l.forEach(([x, y], k) => { if (k % 3 === 0) { const z = elevAt(x, y); if (z != null) el.push(z); } }));
    el.sort((a, b) => a - b);
    return { lines: c.lines, height: el.length ? el[Math.floor(el.length / 2)] : null, cold: c.cold, all: c.all };
  });
  return isoCache[id] = out;
}
function drawIso() {
  const g = $("#gIso"), card = $("#isoCard");
  if (!g || !card) return;
  const on = isoOn && !exploded && !!VAL.temp;
  card.classList.toggle("hidden", !on);
  if (!on) { g.innerHTML = ""; isoDrawn = null; return; }
  const data = isoData(), id = `${R.id}:${SCN}:${isoLevel}`;
  if (isoDrawn !== id) {
    g.innerHTML = "";
    data.forEach((per, k) => {
      const d = per.lines.map(l => "M" + l.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L")).join("");
      if (!d) return;
      mk("path", { d, class: "iso-halo", "data-k": k, fill: "none", stroke: "#fff", "stroke-opacity": 0.8, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
    });
    data.forEach((per, k) => {
      const d = per.lines.map(l => "M" + l.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L")).join("");
      if (!d) return;
      mk("path", { d, class: "iso-line", "data-k": k, fill: "none", stroke: ISO_STYLE[k].c, "stroke-dasharray": ISO_STYLE[k].d, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
    });
    isoDrawn = id;
  }
  g.querySelectorAll("path").forEach(p => {
    const k = +p.dataset.k, cur = k === P, halo = p.classList.contains("iso-halo");
    p.setAttribute("stroke-width", halo ? (cur ? 5 : 4) : (cur ? 2.6 : k === 0 ? 1.6 : 1.9));
  });
  isoCardHTML(data);
}
function isoCardHTML(data) {
  const card = $("#isoCard"), area = pxArea(), sw = k => `<svg width="40" height="10" aria-hidden="true"><line x1="2" y1="5" x2="38" y2="5" stroke="#fff" stroke-width="5" stroke-linecap="round"/><line x1="2" y1="5" x2="38" y2="5" stroke="${ISO_STYLE[k].c}" stroke-width="${k === P ? 2.6 : 2}" stroke-dasharray="${ISO_STYLE[k].d}" stroke-linecap="round"/></svg>`;
  const h = v => v == null ? "–" : "about " + (Math.round(v / 50) * 50).toLocaleString("en-GB") + " m";
  const climb = data[0].height != null && data[2].height != null ? Math.round((data[2].height - data[0].height) / 50) * 50 : null;
  const block = R.extentKm ? R.extentKm[0] * R.extentKm[1] : null;
  const km = k => block && data[k].all ? fmtKm2(data[k].cold / data[k].all * block).toLocaleString("en-GB") : area ? fmtKm2(data[k].cold * area).toLocaleString("en-GB") : null;
  const lines = data.map((per, k) => `<div class="iso-row ${k === P ? "cur" : ""}">${sw(k)}<b>${PER[k]}</b><span>${per.lines.length ? h(per.height) : !per.cold ? "warmer everywhere" : per.cold > per.all / 2 ? "colder everywhere" : "small patches only"}</span></div>`).join("");
  const note = [climb != null ? `The line ${climb >= 0 ? "climbs" : "drops"} about ${Math.abs(climb).toLocaleString("en-GB")} m by ${PER[2]}.` : "",
    km(0) != null ? `Land colder than ${isoLevel} °C: about ${km(0)} → ${km(2)} km².` : ""].filter(Boolean).join(" ");
  const keep = document.activeElement && document.activeElement.id === "isoVal";
  card.innerHTML = `<div class="h mv" title="Drag to move">Isotherm <input id="isoVal" type="number" step="1" min="-20" max="30" value="${isoLevel}" aria-label="Temperature of the line"><span class="u">°C</span><span class="sub">yearly mean</span></div>
    ${lines}<div class="sub" style="margin-top:7px">Height: the middle of the line. ${esc(SCN)}. ${note}</div>`;
  const inp = $("#isoVal");
  inp.onchange = () => { const v = Math.round(parseFloat(inp.value)); if (isFinite(v)) { isoLevel = Math.max(-20, Math.min(30, v)); drawIso(); } };
  inp.onkeydown = ev => { if (ev.key === "Enter") inp.blur(); };
  if (keep) inp.focus();
  movable(card);
}

/* ================= SEA LEVEL =================
   The land below a rise of the sea you choose, as long as it is open to the sea: filled from the water at sea level
   through every cell no higher than the new level. A rough sketch: no dikes, no sinking ground, no storm surge. */
let seaLevel = null, seaPrep = null, seaMask = null, seaRaf = 0;
const SEA_MAX = 2;
function seaPossible() {
  if (!R || !VAL.elev || !VAL.lc) return false;
  return !!seaSetup().seeds;
}
function seaSetup() {
  if (seaPrep && seaPrep.id === R.id) return seaPrep;
  const E = VAL.elev, L = VAL.lc, W = E.width, H = E.height, n = W * H, ed = E.data, ld = L.data, f = R.enc.elevf;
  const el = new Float32Array(n), ok = new Uint8Array(n), water = new Uint8Array(n);
  const wcls = new Set(R.landcover.map((c, i) => /water|sea|lagoon|estuar/i.test(c.name || "") ? i : -1).filter(i => i >= 0));
  let seeds = 0;
  for (let i = 0; i < n; i++) {
    if (ed[i * 4 + 3] !== 255) continue;
    ok[i] = 1; el[i] = (ed[i * 4] * 256 + ed[i * 4 + 1]) * f.s + f.o;
    if (wcls.has(ld[i * 4])) { water[i] = 1; if (el[i] <= 1) seeds++; }
  }
  return seaPrep = { id: R.id, W, H, el, ok, water, seeds };
}
function setSea(on) {
  seaOn = !!on && ADV && !exploded && seaPossible();
  if (seaOn && seaLevel === null) seaLevel = (SEA_MARKS.find(m => m.scn === SCN) || SEA_MARKS[1]).m;
  drawSea(true); toolbar(); status();
}
function seaFlood(level) {
  const { W, H, el, ok, water } = seaSetup(), n = W * H, out = new Uint8Array(n), q = new Int32Array(n);
  let h = 0, t = 0;
  for (let i = 0; i < n; i++) if (ok[i] && water[i] && el[i] <= 1) { out[i] = 2; q[t++] = i; }
  while (h < t) {
    const i = q[h++], x = i % W;
    const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W];
    for (const j of nb) if (j >= 0 && j < n && !out[j] && ok[j] && el[j] <= level) { out[j] = water[j] ? 2 : 1; q[t++] = j; }
  }
  return out;
}
function drawSea(full) {
  const im = $("#L_sea"), card = $("#seaCard");
  if (!im || !card) return;
  const on = seaOn && !exploded;
  card.classList.toggle("hidden", !on);
  if (!on) { im.setAttribute("href", ""); im.style.display = "none"; return; }
  im.style.display = "";
  if (seaMask && seaMask.id === R.id && seaMask.level === seaLevel && im.getAttribute("href")) return seaCardHTML(full);
  const { W, H } = seaSetup(), m = seaFlood(seaLevel), c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"), d = x.createImageData(W, H), p = d.data, cnt = {}, L = VAL.lc.data;
  let total = 0;
  for (let i = 0; i < W * H; i++) {
    if (m[i] !== 1) continue;
    total++; const k = L[i * 4]; cnt[k] = (cnt[k] || 0) + 1;
    const px = i % W, py = (i - px) / W, edge = (px > 0 && m[i - 1] !== 1) || (px < W - 1 && m[i + 1] !== 1) || (py > 0 && m[i - W] !== 1) || (py < H - 1 && m[i + W] !== 1);
    const o = i * 4;
    // red: a solid edge, dashed diagonal hatching inside and a faint tint, so the land cover stays readable under it
    if (edge) { p[o] = 196; p[o + 1] = 32; p[o + 2] = 32; p[o + 3] = 235; }
    else if ((px + py) % 9 < 2 && (px - py + 9000) % 14 < 9) { p[o] = 206; p[o + 1] = 36; p[o + 2] = 36; p[o + 3] = 215; }
    else { p[o] = 220; p[o + 1] = 60; p[o + 2] = 50; p[o + 3] = 34; }
  }
  x.putImageData(d, 0, 0);
  im.setAttribute("href", c.toDataURL());
  seaMask = { id: R.id, level: seaLevel, total, cnt };
  seaCardHTML(full);
}
let seaOpen = false, seaInfo = false;   // the list by land cover and the note, opened by hand
const CHEV = `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function seaCardHTML(full) {
  const card = $("#seaCard"), area = pxArea(), y = m => 176 - m * 78, X = 36;
  const rows = Object.entries(seaMask.cnt).map(([k, n]) => [R.landcoverClasses[+k] || "Other", n]).sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, 5), rest = rows.slice(5).reduce((s, r) => s + r[1], 0);
  const km = n => area ? fmtKm2(n * area).toLocaleString("en-GB") + " km²" : plural(n, "cell");
  const stat = seaMask.total
    ? `<div class="sea-stat"><i class="sea-sw" aria-hidden="true"></i><span><b>About ${km(seaMask.total)}</b> of land below, open to the sea</span>
        <button class="lx sea-more ${seaOpen ? "on" : ""}" aria-expanded="${seaOpen}" title="${seaOpen ? "Hide" : "Show"} which land">${CHEV}</button></div>
       <div class="sea-cls ${seaOpen ? "" : "hidden"}">${top.map(([nm, n]) => `<span>${esc(nm)}</span><span>${km(n)}</span>`).join("")}${rest ? `<span>Other</span><span>${km(rest)}</span>` : ""}</div>`
    : `<div class="sea-stat"><span>No land below this level is open to the sea.</span></div>`;
  const wireStat = () => {
    const b = card.querySelector(".sea-more");
    if (b) b.onclick = () => { seaOpen = !seaOpen; card.querySelector(".sea-cls").classList.toggle("hidden", !seaOpen); b.classList.toggle("on", seaOpen); b.setAttribute("aria-expanded", seaOpen); b.title = (seaOpen ? "Hide" : "Show") + " which land"; };
  };
  if (!full && $("#seaGauge")) {                                      // while dragging: only the numbers change
    $("#seaVal").textContent = "+" + seaLevel.toFixed(2) + " m"; $("#seaStat").innerHTML = stat; wireStat();
    const k = $("#seaKnob"), fill = $("#seaFill"); k.setAttribute("cy", y(seaLevel)); fill.setAttribute("y", y(seaLevel)); fill.setAttribute("height", y(0) - y(seaLevel) + 4);
    return;
  }
  let g = `<svg id="seaGauge" width="214" height="196" viewBox="0 0 214 196" font-family="Inter,Arial" font-size="10" role="slider" tabindex="0" aria-label="Sea level rise" aria-valuemin="0" aria-valuemax="${SEA_MAX}" aria-valuenow="${seaLevel}">
    <rect x="${X - 8}" y="${y(SEA_MAX) - 4}" width="16" height="${y(0) - y(SEA_MAX) + 8}" rx="8" fill="#eef2f6" stroke="#c9d3dd"/>
    <rect id="seaFill" x="${X - 8}" y="${y(seaLevel)}" width="16" height="${y(0) - y(seaLevel) + 4}" rx="8" fill="#2f78bf" fill-opacity=".85"/>`;
  [0, 0.5, 1, 1.5, 2].forEach(m => { g += `<line x1="${X - 14}" x2="${X - 10}" y1="${y(m)}" y2="${y(m)}" stroke="#999"/><text x="${X - 17}" y="${y(m) + 3.5}" text-anchor="end" fill="#8c8c8c">${m}</text>`; });
  g += `<text x="${X + 28}" y="88" fill="#8c8c8c" font-size="9.5">IPCC AR6 · median by 2100</text>`;
  SEA_MARKS.slice().reverse().forEach((s, i) => {
    const ty = 104 + i * 17;
    g += `<line x1="${X - 8}" x2="${X + 8}" y1="${y(s.m)}" y2="${y(s.m)}" stroke="#7d8a97" stroke-width="1.4"/>
      <path d="M${X + 10},${y(s.m)} L${X + 20},${ty} L${X + 25},${ty}" fill="none" stroke="#9aa7b4"/>
      <text class="sea-mk" data-m="${s.m}" x="${X + 28}" y="${ty + 3.5}" fill="#333"><tspan font-weight="700">${s.m.toFixed(2)} m</tspan>  ${s.scn}</text>`;
  });
  g += `<path d="M${X + 10},${y(2)} L${X + 25},${y(2)}" stroke="#9aa7b4"/>
    <text class="sea-mk" data-m="2" x="${X + 28}" y="${y(2) + 3.5}" fill="#333" font-weight="700">2 m</text><text x="${X + 28}" y="${y(2) + 15}" fill="#8c8c8c" font-size="9.5">can't be ruled out by 2100</text><text x="${X + 28}" y="${y(2) + 26}" fill="#8c8c8c" font-size="9.5">(low confidence)</text>
    <text x="${X}" y="${y(0) + 17}" text-anchor="middle" fill="#8c8c8c" font-size="9.5">1995–2014</text>
    <circle id="seaKnob" cx="${X}" cy="${y(seaLevel)}" r="8" fill="#fff" stroke="#161616" stroke-width="1.6"/></svg>`;
  card.innerHTML = `<div class="h mv" title="Drag to move">Sea level <button class="dr-i ${seaInfo ? "on" : ""}" aria-expanded="${seaInfo}" title="About this estimate">i</button><span class="sea-val" id="seaVal">+${seaLevel.toFixed(2)} m</span></div>
    <div class="sub dr-note ${seaInfo ? "" : "hidden"}">Global mean rise from 1995–2014 (IPCC AR6). A rough sketch: no dikes, no sinking ground, no storm surge. On flat land the terrain model itself can be off by a metre or more.</div>
    ${g}<div id="seaStat">${stat}</div>`;
  wireStat();
  const ib = card.querySelector(".dr-i");
  ib.onclick = () => { seaInfo = !seaInfo; card.querySelector(".dr-note").classList.toggle("hidden", !seaInfo); ib.classList.toggle("on", seaInfo); ib.setAttribute("aria-expanded", seaInfo); };
  movable(card);
  const gauge = $("#seaGauge");
  const setFrom = ev => {
    const r = gauge.getBoundingClientRect(), yy = (ev.clientY - r.top) * 196 / r.height;
    seaLevel = Math.max(0, Math.min(SEA_MAX, Math.round((176 - yy) / 78 * 20) / 20));
    if (!seaRaf) seaRaf = requestAnimationFrame(() => { seaRaf = 0; drawSea(false); });
  };
  gauge.addEventListener("pointerdown", ev => {
    const mk2 = ev.target.closest && ev.target.closest(".sea-mk");
    if (mk2) { seaLevel = +mk2.dataset.m; return drawSea(false); }
    ev.preventDefault(); gauge.setPointerCapture(ev.pointerId); setFrom(ev);
    const mv = m => setFrom(m), up = () => { gauge.removeEventListener("pointermove", mv); gauge.removeEventListener("pointerup", up); };
    gauge.addEventListener("pointermove", mv); gauge.addEventListener("pointerup", up);
  });
  gauge.addEventListener("keydown", ev => {
    const d = ev.key === "ArrowUp" ? 0.05 : ev.key === "ArrowDown" ? -0.05 : 0;
    if (d) { ev.preventDefault(); seaLevel = Math.max(0, Math.min(SEA_MAX, Math.round((seaLevel + d) * 20) / 20)); drawSea(false); }
  });
}

/* A card on the block can be moved by its title, so it never has to cover what one wants to see. It stays inside the
   drawing area and keeps its place while the tool is switched off and on. */
function movable(card) {
  if (card.dataset.mv) return;
  card.dataset.mv = "1";
  card.addEventListener("pointerdown", ev => {
    const h = ev.target.closest(".mv");
    if (!h || ev.target.closest("button, input, select, a") || ev.button !== 0) return;
    ev.preventDefault();
    const wrap = card.parentNode.getBoundingClientRect(), r0 = card.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY;
    const rib = parseFloat(getComputedStyle(card.parentNode).getPropertyValue("--rib")) || 0;   // not under the ribbon
    card.style.right = "auto"; card.style.bottom = "auto";
    card.style.left = (r0.left - wrap.left) + "px"; card.style.top = (r0.top - wrap.top) + "px";
    card.classList.add("moving");
    const mv = m => {
      const w = card.offsetWidth, hh = card.offsetHeight;
      card.style.left = Math.max(4, Math.min(wrap.width - w - 4, r0.left - wrap.left + m.clientX - x0)) + "px";
      card.style.top = Math.max(rib + 4, Math.min(wrap.height - Math.min(hh, 60), r0.top - wrap.top + m.clientY - y0)) + "px";
    };
    const up = () => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); card.classList.remove("moving"); };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
  });
}

/* ================= SETTLEMENTS =================
   The larger towns of the block and its built-up land. Who lives there comes with the region; what a town is known for
   and how the climate touches it is written by the students, in the town's card. */
const TOWN_KEY = "atlas:v3:towns2";   // a new key: everybody starts from 100,000
const TOWNS = { min: 100000, seats: true, built: true };
try { Object.assign(TOWNS, JSON.parse(localStorage.getItem(TOWN_KEY)) || {}); } catch (_) {}
const townRadius = t => 2.6 + Math.sqrt(Math.max(t.pop || 0, 4000) / 1000) * 0.72;
const townsShown = () => (R && R.towns || []).filter(t => t.pop >= TOWNS.min || (TOWNS.seats && t.seat));
const SEAT_NAMES = { "2": "National capital", "yes": "Capital", "3": "Seat of a region", "4": "Seat of a state or region", "5": "Seat of a region", "6": "Seat of a district" };
const townRole = t => t.role || (t.seat ? SEAT_NAMES[String(t.capital || "")] || "Seat of government" : "");
let builtFor = null, builtURL = "";
function hasTowns() { return !!R && (!!(R.towns && R.towns.length) || (!!R.values.lc && R.landcoverClasses.some(n => /^Built/i.test(n)))); }
function drawTowns() {
  const g = $("#gTowns"), bu = $("#L_built");
  if (!g) return;
  g.innerHTML = "";
  if (bu && VAL.lc && builtFor !== VAL.lc) {
    builtFor = VAL.lc;   // drawn again whenever the land-cover sheet is loaded anew
    const L = VAL.lc, W = L.width, H = L.height, ks = new Set(R.landcoverClasses.map((n, i) => /^Built/i.test(n) ? i : -1).filter(i => i >= 0));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), d = x.createImageData(W, H), p = d.data;
    for (let i = 0; i < W * H; i++) if (L.data[i * 4 + 3] === 255 && ks.has(L.data[i * 4])) { p[i * 4] = 52; p[i * 4 + 1] = 52; p[i * 4 + 2] = 58; p[i * 4 + 3] = 205; }
    x.putImageData(d, 0, 0); builtURL = c.toDataURL();
  }
  if (bu && builtFor === VAL.lc && builtURL && bu.getAttribute("href") !== builtURL) bu.setAttribute("href", builtURL);
  if (!layerOn("towns")) return;
  const list = townsShown().slice().sort((a, b) => b.pop - a.pop);
  const boxes = list.map(t => { const r = (townRadius(t) + (t.seat ? 3 : 0)) * U; return [t.u - r, t.v - r, t.u + r, t.v + r]; });
  const fs = t => t.pop >= 150000 ? 13 : 11.5;
  for (const t of list) {
    const q = mk("g", { transform: `translate(${t.u},${t.v}) scale(${U})`, opacity: t.hidden ? 0.55 : 1 }, g), r = townRadius(t);
    if (t.seat) mk("circle", { r: r + 3, fill: "none", stroke: "#161616", "stroke-width": 1 }, q);
    mk("circle", { r, fill: "#fff", "fill-opacity": 0.6, stroke: "#161616", "stroke-width": 1.5, "stroke-dasharray": t.hidden ? "3 2" : "" }, q);
    mk("circle", { r: 1.7, fill: "#161616" }, q);
    if (sel && sel.t === "town" && sel.id === t.id) mk("circle", { r: r + 7, fill: "none", stroke: "#1f5fbf", "stroke-width": 2.4 }, q);
  }
  /* names beside the dots: right if there is room, else left; small towns lose their name when both sides are taken */
  for (const t of list) {
    const r = townRadius(t) + (t.seat ? 3 : 0) + 4.5, w = t.name.length * fs(t) * 0.58 * U, hgt = 14 * U;
    const box = side => side > 0 ? [t.u + r * U, t.v - hgt / 2, t.u + r * U + w, t.v + hgt / 2] : [t.u - r * U - w, t.v - hgt / 2, t.u - r * U, t.v + hgt / 2];
    const free = b => !boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    let side = free(box(1)) ? 1 : free(box(-1)) ? -1 : 0;
    if (!side) { if (t.pop < 60000 && !t.seat) continue; side = 1; }
    boxes.push(box(side));
    const q = mk("g", { transform: `translate(${t.u},${t.v}) scale(${U})` }, g);
    mk("text", { x: side * r, y: 4, "text-anchor": side > 0 ? "start" : "end", "font-size": fs(t), "font-weight": t.pop >= 150000 ? 750 : 600, fill: "#161616", "paint-order": "stroke", stroke: "#fff", "stroke-width": 3.6, "stroke-linejoin": "round" }, q).textContent = t.name;
  }
}
/* the town under a point on the screen, if any */
function townAt(cx, cy) {
  if (!R || !R.towns || !layerOn("towns")) return null;
  const m = svg.getScreenCTM(); if (!m) return null;
  let best = null, bd = Infinity;
  for (const t of townsShown()) {
    const p = svg.createSVGPoint(); p.x = t.u; p.y = t.v; const s = p.matrixTransform(m);
    const d = Math.hypot(s.x - cx, s.y - cy), lim = (townRadius(t) + 6) * U * m.a;
    if (d <= Math.max(lim, 9) && d < bd) { bd = d; best = t; }
  }
  return best;
}
function townsLegend() {
  const leg = [[50000, 14], [150000, 46], [300000, 86]].map(([p, x]) => { const r = townRadius({ pop: p }); return `<circle cx="${x}" cy="${33 - r}" r="${r}" fill="#fff" stroke="#161616" stroke-width="1.2"/><text x="${x}" y="50" text-anchor="middle">${p / 1000}k</text>`; }).join("");
  return `<div class="tw-f"><span class="tw-min">Over <input id="twMin" type="number" min="0" max="5000" step="5" value="${TOWNS.min / 1000}" aria-label="Smallest town shown, in thousands of people"> thousand people</span>
      <label class="tw-seat"><input type="checkbox" id="twSeats" ${TOWNS.seats ? "checked" : ""}> and every seat of a district or higher</label></div>
    <div class="tw-leg"><svg width="226" height="56" font-family="Inter,Arial" font-size="10.5" fill="#555" aria-hidden="true">${leg}
      <circle cx="132" cy="24" r="7" fill="#fff" stroke="#161616" stroke-width="1.2"/><circle cx="132" cy="24" r="10" fill="none" stroke="#161616"/><text x="147" y="15">seat of a</text><text x="147" y="27">district</text><text x="147" y="39">or higher</text></svg>
      <label class="tw-bu"><input type="checkbox" id="twBuilt" ${TOWNS.built ? "checked" : ""}><i></i>Built-up land, from the land cover</label></div>
    ${townsHint()}`;
}
function refreshTownsHint() {
  const leg = $("#twMin") && $("#twMin").closest(".ldet"); if (!leg) return;
  const old = leg.querySelector(".hintline"), h = townsHint();
  if (old) old.remove();
  if (h) leg.insertAdjacentHTML("beforeend", h);
}
/* why no town shows: none in the list, the list could not be fetched, or none passes the size chosen */
function townsHint() {
  const line = t => `<div class="hintline">${t}</div>`;
  if (!(R.towns && R.towns.length)) {
    const v = (/(\d+)\.(\d+)/.exec(R.generator || "") || []).slice(1).map(Number);
    if ((R.warnings || []).some(w => /town list/i.test(w)) || !v.length || v[0] < 1 || (v[0] === 1 && v[1] < 9))
      return line("This region has no town list yet: it comes with the next build of the region.");
    return line("No town in this block has 20,000 people or more, or is the seat of a district.");
  }
  if (townsShown().length) return "";
  const big = R.towns.slice().sort((a, b) => b.pop - a.pop)[0];
  return line(`No town here passes this size. The largest, ${esc(big.name)}, has about ${(Math.round(big.pop / 1000) * 1000).toLocaleString("en-GB")} people.`);
}
function wireTownsLegend() {
  const m = $("#twMin"), s = $("#twSeats"), b = $("#twBuilt");
  const keep = () => { try { localStorage.setItem(TOWN_KEY, JSON.stringify(TOWNS)); } catch (_) {} };
  if (m) {
    m.oninput = () => { const v = parseFloat(m.value); if (isFinite(v) && v >= 0) { TOWNS.min = Math.round(v * 1000); render(); refreshTownsHint(); } };
    m.onchange = () => { m.value = TOWNS.min / 1000; keep(); };
    m.onkeydown = ev => { if (ev.key === "Enter") m.blur(); };
  }
  if (s) s.onchange = () => { TOWNS.seats = s.checked; keep(); render(); refreshTownsHint(); };
  if (b) b.onchange = () => { TOWNS.built = b.checked; keep(); applyLayers(); };
}
function townNotes(id) { S.towns = S.towns || {}; return S.towns[id] || (S.towns[id] = { known: "", link: "", src: "" }); }
function townPanel(box) {
  const t = (R.towns || []).find(x => x.id === sel.id);
  if (!t) { sel = null; return inspector(); }
  const n = (S.towns || {})[t.id] || { known: "", link: "", src: "" }, role = townRole(t);
  box.innerHTML = `<h2>${esc(t.name)}</h2><div class="kind">Settlement${role ? " · " + esc(role) : ""}</div>
    <div class="box"><div class="t">People</div><div class="tw-pop">${t.pop ? "about " + (Math.round(t.pop / 1000) * 1000).toLocaleString("en-GB") : "not known"}</div>${t.popNote ? `<div class="small dimtxt">${esc(t.popNote)}</div>` : ""}</div>
    <div class="field"><label>Known for</label><textarea id="twKnown" placeholder="Its industry, institutions, history, its role in the region">${esc(n.known)}</textarea></div>
    <div class="field"><label>Climate link</label><textarea id="twLink" placeholder="How the climate and its change touch it: heat, drought, floods, water, food, energy, transport">${esc(n.link)}</textarea></div>
    <div class="field"><label>Source <span class="warn" id="twSW"></span></label><input id="twSrc" value="${esc(n.src)}" placeholder="Where does this come from?"></div>
    ${readoutBox({ x: t.u, y: t.v })}
    <div class="src" style="margin:-2px 0 12px">${esc(t.source || "People and seat of government: OpenStreetMap contributors.")}${t.hidden ? " Seen from this side, the town lies behind higher ground." : ""}</div>
    <div class="row"><button class="btn" id="twAdd">+ Add to the block as a human asset</button></div>`;
  const flag = () => { const m = townNotes(t.id); $("#twSW").textContent = (m.known.trim() || m.link.trim()) && !m.src.trim() ? "· required" : ""; };
  const put = (f, el) => el.oninput = () => { townNotes(t.id)[f] = el.value; flag(); save(true); };
  put("known", $("#twKnown")); put("link", $("#twLink")); put("src", $("#twSrc"));
  flag();
  $("#twAdd").onclick = () => addElement({ kind: "human", label: t.name }, t.u, t.v);
}
