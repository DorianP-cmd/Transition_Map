/* Transitions Atlas — the block: drawing the network, dragging, connecting, layers, exploded view */

const NS = "http://www.w3.org/2000/svg";
const svg = $("#svg"), gRel = $("#gRel"), gNode = $("#gNode");
function mk(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}
const REL_WIDTH = [0, 1.3, 2.3, 3.6];

/* U scales elements and arrows so that labels keep the same size on screen, however small the block is drawn
   and whatever the resolution of the region's images (sizes are designed for an image 1400 px wide). */
let U = 1;
const unit0 = () => R.size[0] / 1400;
const PAD = { top: 120, bottom: 90, side: 24 };      // white space around the block where elements may also sit (design px)
const pad = () => { const u = unit0(); return { top: PAD.top * u, bottom: PAD.bottom * u, side: PAD.side * u }; };
/* ---------- zoom, pan and element size ----------
   Zooming changes the view box of the one SVG, so images, elements and arrows stay exactly aligned.
   Elements keep their size on screen while you zoom (like labels on a map), so zooming in also untangles a dense network.
   ESIZE is the size the user picked for the boxes (S, M, L); it is remembered in this browser. */
const UI_KEY = "atlas:v3:ui", ZMAX = 8, ESIZES = [0.75, 1, 1.25];
let Z = 1, VIEW = null, ESIZE = 1;
try { const v = +JSON.parse(localStorage.getItem(UI_KEY)).esize; if (ESIZES.includes(v)) ESIZE = v; } catch (_) {}
const clampN = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
function baseBox() { const [W, H] = R.size, p = pad(); return { x: -p.side, y: -p.top, w: W + 2 * p.side, h: H + p.top + p.bottom }; }
function fullBox() {                       // the block with its white space, grown to the shape of the canvas
  const b = baseBox(), r = svg.getBoundingClientRect();
  if (!r.width || !r.height) return b;
  const a = r.width / r.height;
  if (b.w / b.h < a) { const w = b.h * a; return { x: b.x - (w - b.w) / 2, y: b.y, w, h: b.h }; }
  const h = b.w / a; return { x: b.x, y: b.y - (h - b.h) / 2, w: b.w, h };
}
function applyView() {
  const f = fullBox(), w = f.w / Z, h = f.h / Z;
  if (!VIEW) VIEW = { x: f.x, y: f.y };
  VIEW.x = clampN(VIEW.x, f.x, f.x + f.w - w); VIEW.y = clampN(VIEW.y, f.y, f.y + f.h - h); VIEW.w = w; VIEW.h = h;
  svg.setAttribute("viewBox", `${VIEW.x.toFixed(2)} ${VIEW.y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  svg.classList.toggle("zoomed", Z > 1.001);
  const zf = $("#zFit"); if (zf) { zf.textContent = Math.round(Z * 100) + " %"; $("#zOut").disabled = Z <= 1.001; $("#zIn").disabled = Z >= ZMAX - 0.001; }
}
function zoomTo(z, px, py) {               // (px, py): the point of the picture that stays where it is on screen
  z = clampN(z, 1, ZMAX);
  if (!VIEW) applyView();
  if (px == null) { px = VIEW.x + VIEW.w / 2; py = VIEW.y + VIEW.h / 2; }
  const k = Z / z;
  VIEW.x = px - (px - VIEW.x) * k; VIEW.y = py - (py - VIEW.y) * k; Z = z;
  render();
}
function resetView() { Z = 1; VIEW = null; }
const viewCentre = () => VIEW ? [VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2] : [R.size[0] / 2, R.size[1] / 2];
function setElementSize(v) {
  ESIZE = v; try { localStorage.setItem(UI_KEY, JSON.stringify({ esize: v })); } catch (_) {}
  $$("#eSize button").forEach(b => b.classList.toggle("on", +b.dataset.es === ESIZE));
  render();
}
function measure() {
  const r = svg.getBoundingClientRect(), b = baseBox(), u0 = unit0();
  const k = Math.min(r.width / b.w, r.height / b.h) * u0;
  const u = u0 * (k > 0 ? Math.max(1, Math.min(2.4, 1 / k)) : 1) * ESIZE / Z;
  applyView();
  if (Math.abs(u - U) > 0.004 * U || !$("#defs").children.length) { U = u; buildMarkers(); }
}
const dash = st => STATUS[st].dash.split(" ").filter(Boolean).map(n => (+n * U).toFixed(1)).join(" ");

function buildMarkers() {
  const defs = $("#defs"); defs.innerHTML = "";
  for (const k in REL_TYPES) for (let i = 1; i <= 3; i++) {
    const s = (7 + i * 2.2) * U;
    const m = mk("marker", { id: `m_${k}_${i}`, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: s, markerHeight: s, markerUnits: "userSpaceOnUse", orient: "auto-start-reverse" }, defs);
    mk("path", { d: "M0,1 L10,5 L0,9 z", fill: REL_TYPES[k].c }, m);
  }
}

/* ---------- geometry ---------- */
/* Short labels keep the block visible when it is drawn small; the selected element always shows its full name. */
let namesMode = null;                                  // null = decide from the room there is: full names on a large block or when zoomed in
const fullNames = () => namesMode === null ? U / ESIZE / unit0() <= 1.2 : namesMode;
const isFull = e => fullNames() || !!(sel && sel.t === "e" && sel.id === e.id);
const clip = (t, n) => t.length > n ? t.slice(0, n - 1) + "…" : t;
const shortSpecies = c => { const p = c.split(" "); return p.length > 1 ? p[0][0] + ". " + p.slice(1).join(" ") : c; };
function nodeText(e, full) {
  if (e.kind === "efg") return e.code;
  if (e.kind === "species") return full ? e.code : shortSpecies(e.code);
  return full ? e.label : clip(e.label, 18);
}
const NODE_H = 28;
const efgSub = (e, full) => e.kind === "efg" && full ? clip(e.label, 28) : "";
function nodeBox(e, full) {      // size before scaling: icon tile + name (+ full name, local temperature, Red List category)
  const main = nodeText(e, full), sub = efgSub(e, full);
  let w = NODE_H + 8 + main.length * (e.kind === "efg" ? 7.4 : 6.5) + (sub ? 6 + sub.length * 5.25 : 0) + 9;
  if (e.kind === "efg" && VAL.temp) w += 33;
  if (e.kind === "species" && e.rl) w += 27;
  return { w, h: NODE_H };
}
function edgePoint(e, tx, ty) {
  const b = nodeBox(e, isFull(e)), w = b.w * U, h = b.h * U, dx = tx - e.x, dy = ty - e.y;
  if (!dx && !dy) return [e.x, e.y];
  const s = Math.min((w / 2 + 4 * U) / Math.abs(dx || 1e-6), (h / 2 + 4 * U) / Math.abs(dy || 1e-6));
  return [e.x + dx * s, e.y + dy * s];
}
function svgPoint(cx, cy) {
  const p = svg.createSVGPoint(); p.x = cx; p.y = cy;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}

/* ---------- what is shown ---------- */
const kindShown = e => !hiddenKinds.has(e.kind);
function relShown(r) {
  const a = byId(r.from), b = byId(r.to);
  if (!a || !b || !kindShown(a) || !kindShown(b)) return false;
  if (filt.type && r.type !== filt.type) return false;
  if (filt.status && r.status !== filt.status) return false;
  return true;
}
/* Elements and relations kept bright by Affects / Depends on: the whole cascade, not only direct neighbours. */
function traceSet() {
  if (!trace || !sel || sel.t !== "e") return null;
  const n = new Set([sel.id]), rs = new Set();
  const act = S.relations.filter(r => relActiveAt(r, P) && relShown(r));
  const q = [sel.id];
  while (q.length) {
    const id = q.shift();
    for (const r of act) {
      const [a, b] = trace === "down" ? [r.from, r.to] : [r.to, r.from];
      if (a === id) { rs.add(r.id); if (!n.has(b)) { n.add(b); q.push(b); } }
    }
  }
  return { n, rs };
}

/* ---------- drawing ---------- */
function render() {
  measure();
  const ts = traceSet();
  gRel.innerHTML = ""; gNode.innerHTML = "";
  const netOn = solo ? solo === "network" : LS.network.on;
  const op = netOn ? LS.network.op : 0;
  gRel.style.opacity = op; gNode.style.opacity = op;
  svg.style.pointerEvents = netOn ? "auto" : "none";

  const filtering = !!(filt.type || filt.status);
  const touched = new Set();

  for (const r of S.relations) {
    const a = byId(r.from), b = byId(r.to);
    if (!a || !b) continue;
    const isSel = sel && sel.t === "r" && sel.id === r.id;
    const active = relActiveAt(r, P);
    if ((!active || !relShown(r)) && !isSel) continue;
    touched.add(a.id); touched.add(b.id);
    const lvl = Math.max(1, r.int[P]);
    const [x1, y1] = edgePoint(a, b.x, b.y), [x2, y2] = edgePoint(b, a.x, a.y);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, nx = -(y2 - y1), ny = x2 - x1, L = Math.hypot(nx, ny) || 1;
    const cx = mx + nx / L * 18 * U, cy = my + ny / L * 18 * U;
    const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
    const g = mk("g", { class: "rel" }, gRel);
    mk("path", { d, stroke: "transparent", "stroke-width": 14 * U, fill: "none" }, g);
    if (isSel) mk("path", { d, fill: "none", stroke: "#161616", "stroke-width": (REL_WIDTH[lvl] + 5) * U, "stroke-linecap": "round", opacity: 0.13 }, g);
    const path = mk("path", { d, fill: "none", stroke: REL_TYPES[r.type].c, "stroke-width": REL_WIDTH[lvl] * U, "stroke-dasharray": dash(r.status), "stroke-linecap": "round", "marker-end": `url(#m_${r.type}_${lvl})` }, g);
    if (!active) path.setAttribute("opacity", 0.3);
    if (ts && !ts.rs.has(r.id)) g.classList.add("dim");
    const needs = !r.because.trim() || (STATUS[r.status].needsSource && !r.src.trim());
    if (needs) {
      const q = mk("g", { transform: `translate(${(cx + mx) / 2},${(cy + my) / 2}) scale(${U})` }, g);
      mk("circle", { r: 7, fill: "#fff", stroke: "#d9583b", "stroke-width": 1.2 }, q);
      mk("text", { y: 3.5, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "#d9583b" }, q).textContent = "?";
    }
    g.addEventListener("pointerdown", ev => { ev.stopPropagation(); select({ t: "r", id: r.id }); });
  }

  for (const e of S.entities) {
    if (!kindShown(e)) continue;
    const st = e.states[P], isSel = sel && sel.t === "e" && sel.id === e.id, full = isFull(e), { w, h } = nodeBox(e, full);
    const col = KINDS[e.kind].c, x0 = -w / 2, y0 = -h / 2, rx = 6;
    const g = mk("g", { class: "node" + (isSel ? " sel" : ""), "data-id": e.id, transform: `translate(${e.x},${e.y}) scale(${U})` }, gNode);
    mk("title", {}, g).textContent = (e.code ? e.code + " · " : "") + e.label + " · " + st;
    mk("rect", { x: x0 - 13, y: y0 - 13, width: w + 26, height: h + 26, fill: "transparent" }, g);       // keeps the handles reachable
    const text = (x, y, t, a) => { const el = mk("text", Object.assign({ x, y }, a), g); el.textContent = t; return el; };
    const absent = st === "absent" && !isSel;
    if (absent) g.setAttribute("opacity", 0.4);
    else if (st === "lost") g.setAttribute("opacity", 0.5);
    if (!absent && ((ts && !ts.n.has(e.id)) || (filtering && !touched.has(e.id) && !isSel))) g.classList.add("dim");

    /* rings: risk level, or the state in this period */
    const rk = riskView && !absent ? riskLevel(e, P) : null;
    if (rk) {
      if (rk.lvl >= 0) mk("rect", { x: x0 - 5, y: y0 - 5, width: w + 10, height: h + 10, rx: rx + 4, fill: "none", stroke: LEVEL_COLORS[rk.lvl], "stroke-width": rk.lvl ? 4 : 2 }, g);
      else if (!isSel && e.kind !== "driver" && e.kind !== "intervention") g.setAttribute("opacity", 0.55);
    } else if (!absent) {
      const ring = { declining: "#e09a2b", expanding: "#2e8b57", new: "#1f5fbf", lost: "#888" }[st];
      if (ring) mk("rect", { x: x0 - 4, y: y0 - 4, width: w + 8, height: h + 8, rx: rx + 3, fill: "none", stroke: ring, "stroke-width": 1.6, "stroke-dasharray": st === "new" ? "4 3" : "" }, g);
    }
    if (isSel) mk("rect", { x: x0 - 8, y: y0 - 8, width: w + 16, height: h + 16, rx: rx + 6, fill: "none", stroke: "#161616" }, g);

    /* the box: the same for every kind; colour and icon say what it is */
    mk("rect", { class: "body", x: x0, y: y0, width: w, height: h, rx, fill: "#fff", stroke: absent ? "#999" : col, "stroke-width": 1.2, "stroke-dasharray": absent ? "3 3" : "" }, g);
    mk("path", { d: `M${x0 + rx},${y0} H${x0 + h} V${y0 + h} H${x0 + rx} a${rx},${rx} 0 0 1 ${-rx},${-rx} V${y0 + rx} a${rx},${rx} 0 0 1 ${rx},${-rx} Z`, fill: absent ? "#aaa" : col }, g);
    mk("g", { transform: `translate(${x0 + (h - 19) / 2},${y0 + (h - 19) / 2}) scale(${19 / 24})`, color: "#fff", "pointer-events": "none" }, g).innerHTML = ICONS[e.kind];
    const tx = x0 + h + 8, main = nodeText(e, full), sub = efgSub(e, full);
    text(tx, 4, main, { "font-size": e.kind === "efg" ? 11.5 : 11, "font-weight": e.kind === "species" ? 500 : 650, "font-style": e.kind === "species" ? "italic" : "normal", fill: "#161616" });
    if (sub) text(tx + main.length * 7.4 + 6, 4, sub, { "font-size": 10, fill: "#666" });
    if (e.kind === "efg" && VAL.temp) {
      const v = sample(e.x, e.y);
      if (v && v.t) text(w / 2 - 7, 4, v.t[P].toFixed(1) + "°", { "font-size": 10, "text-anchor": "end", fill: "#b8542f", "font-weight": 600 });
      const ck = climateCheck(e);
      if (!riskView && !absent && ck && ck.out && ck.out[P] && st !== "lost") {
        mk("circle", { cx: x0, cy: y0, r: 8, fill: "#6a4fb3" }, g);
        text(x0, y0 + 3.5, "!", { "font-size": 11, "text-anchor": "middle", fill: "#fff", "font-weight": 700 });
      }
    }
    if (e.kind === "species" && e.rl) {
      const c = RED_LIST[e.rl.code];
      mk("rect", { x: w / 2 - 29, y: -8, width: 23, height: 16, rx: 8, fill: c.bg, stroke: e.rl.code === "NE" ? "#999" : c.bg }, g);
      text(w / 2 - 17.5, 3.5, e.rl.code, { "font-size": 9, "text-anchor": "middle", fill: c.fg, "font-weight": 700 });
    }
    if (st === "lost") mk("line", { x1: x0 + h, y1: 0, x2: w / 2, y2: 0, stroke: "#555", "stroke-width": 1.2 }, g);
    if (rk && rk.lvl >= 0) {
      const lab = LEVELS[rk.lvl], tw = 14 + lab.length * 5.4;
      mk("rect", { x: w / 2 - tw + 6, y: y0 - 13, width: tw, height: 14, rx: 7, fill: LEVEL_COLORS[rk.lvl] }, g);
      text(w / 2 - tw / 2 + 6, y0 - 2.5, lab, { "font-size": 9, "text-anchor": "middle", fill: rk.lvl > 1 ? "#fff" : "#222", "font-weight": 700 });
    } else if (!riskView && !absent) {
      const tag = { new: ["NEW", "#1f5fbf"], expanding: ["▲", "#2e8b57"], declining: ["▼", "#c47d12"] }[st];
      if (tag) {
        const tw = tag[0].length > 1 ? 28 : 16;
        mk("rect", { x: w / 2 - 6, y: y0 - 10, width: tw, height: 14, rx: 7, fill: "#fff", stroke: tag[1] }, g);
        text(w / 2 - 6 + tw / 2, y0 + 0.5, tag[0], { "font-size": 8.5, "text-anchor": "middle", fill: tag[1], "font-weight": 700 });
      }
    }
    /* connection handles: appear on hover; drag from one to another element to draw a relation */
    for (const [hx, hy] of [[0, y0 - 8], [w / 2 + 8, 0], [0, h / 2 + 8], [x0 - 8, 0]]) {
      const hd = mk("circle", { class: "hd", cx: hx, cy: hy, r: 4.2 }, g);
      hd.addEventListener("pointerdown", ev => { ev.stopPropagation(); ev.preventDefault(); startLink(e, ev); });
    }
    attachNode(g, e);
  }
  status();
}

/* ---------- interaction on the block ---------- */
function defaultRelation(a, b) {
  let type = "supports", status = "inferred";
  if (a.kind === "driver") type = "threatens";
  else if (a.kind === "intervention") { type = "mitigates"; status = "proposed"; }
  else if (a.kind === "flow" || (a.kind === "efg" && b.kind === "flow")) type = "supplies";
  else if (a.kind === "efg" && b.kind === "efg" && a.realm !== "F" && b.realm !== "F") type = "transitions";
  /* Medium strength wherever both ends exist; the student then tunes it per period. */
  return { id: uid("r"), from: a.id, to: b.id, type, status, int: [0, 1, 2].map(i => presentAt(a, i) && presentAt(b, i) ? 2 : 0), because: "", src: "" };
}
function attachNode(g, e) {
  g.addEventListener("pointerdown", ev => {
    ev.stopPropagation();
    if (connect) {
      if (!connectFrom) { connectFrom = e.id; select({ t: "e", id: e.id }); return; }
      if (connectFrom !== e.id) {
        const r = defaultRelation(byId(connectFrom), e);
        S.relations.push(r); setConnect(false); save(); select({ t: "r", id: r.id }); return;
      }
    }
    const keepTrace = sel && sel.t === "e" && sel.id === e.id;
    if (!keepTrace) { sel = { t: "e", id: e.id }; render(); inspector(); }
    const s = svgPoint(ev.clientX, ev.clientY), ox = e.x, oy = e.y;
    let moved = false;
    const mv = m => { const p = svgPoint(m.clientX, m.clientY); e.x = Math.round(ox + p.x - s.x); e.y = Math.round(oy + p.y - s.y); moved = true; render(); };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (moved) { save(); inspector(); } };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
}
/* Drag from a handle to another element: the relation is created with a sensible default and opens in the inspector. */
let linking = false;
function startLink(e, ev) {
  const line = mk("path", { fill: "none", stroke: "#161616", "stroke-width": 1.6 * U, "stroke-dasharray": `${5 * U} ${4 * U}`, "stroke-linecap": "round", "pointer-events": "none" }, gRel);
  let target = null;
  linking = true; svg.classList.add("linking"); status();
  const mv = m => {
    const p = svgPoint(m.clientX, m.clientY), el = document.elementFromPoint(m.clientX, m.clientY);
    const n = el && el.closest ? el.closest(".node") : null, id = n && n.dataset.id !== e.id ? n.dataset.id : null;
    if (id !== target) { $$(".node.target").forEach(x => x.classList.remove("target")); if (id) n.classList.add("target"); target = id; }
    const [x1, y1] = edgePoint(e, p.x, p.y);
    line.setAttribute("d", `M${x1},${y1} L${p.x},${p.y}`);
  };
  const up = () => {
    removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
    line.remove(); linking = false; svg.classList.remove("linking");
    const b = target && byId(target);
    if (b) { const r = defaultRelation(e, b); S.relations.push(r); save(); select({ t: "r", id: r.id }); }
    else render();
  };
  addEventListener("pointermove", mv); addEventListener("pointerup", up);
  mv(ev);
}
function select(s) {
  if (!s || !sel || s.id !== sel.id) ccOpen = null;
  sel = s;
  if (!s || s.t !== "e") trace = null;
  render(); inspector(); toolbar();
}
function setConnect(on, fromId) {
  connect = on; connectFrom = on ? (fromId || null) : null;
  toolbar(); status();
}
function addElement(p, x, y) {
  /* Present in every period by default; an intervention starts in the period being viewed (mid-century at the earliest). */
  let st = ["present", "present", "present"];
  if (p.kind === "intervention") { const s = Math.max(P, 1); st = [0, 1, 2].map(i => i < s ? "absent" : (i === s ? "new" : "present")); }
  const e = migrate({ entities: [Object.assign({}, p, { id: uid("e"), x: Math.round(x), y: Math.round(y), states: st })] }).entities[0];
  S.entities.push(e); hiddenKinds.delete(e.kind); save(); select({ t: "e", id: e.id });
}
function deleteSelected() {
  if (!sel) return;
  if (sel.t === "e") { S.entities = S.entities.filter(x => x.id !== sel.id); S.relations = S.relations.filter(r => r.from !== sel.id && r.to !== sel.id); }
  else S.relations = S.relations.filter(x => x.id !== sel.id);
  save(); select(null);
}

/* ---------- layers ---------- */
const CLIMATE = ["temp", "prec"];                      // layers with one image per period
const SURFACE = ["efg", "landcover", "temp", "prec"];  // layers that colour the whole terrain: on the flat block one at a time
const hasLayer = k => k === "network" || (k === "prec" ? R.layers.prec.some(Boolean) || R.layers.precs.some(Boolean) : CLIMATE.includes(k) ? R.layers[k].some(Boolean) : !!R.layers[k]);
/* Yearly rain hardly changes under SSP3-7.0 in most of Europe; the warmest quarter does. Both are kept, summer shows first. */
const precNow = () => (precMode === "summer" && R.layers.precs.some(Boolean)) || !R.layers.prec.some(Boolean) ? "precs" : "prec";
const layerOn = k => hasLayer(k) && (solo ? solo === k : LS[k].on);
/* Builds the image stack once. The three temperature images are all loaded, so switching period doesn't flicker. */
function buildLayerImages() {
  const [W, H] = R.size;
  resetView(); applyView();
  const img = (parent, id, href, cls) => href ? mk("image", Object.assign({ id, href, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" }, cls ? { class: cls } : {}), parent) : null;
  const g = $("#gLayers"); g.innerHTML = "";
  /* Surface layers are multiplied onto the terrain, so its light and shadow show through the colours. */
  img(g, "imgBase", R.layers.base); img(g, "L_efg", R.layers.efg, "surf"); img(g, "L_landcover", R.layers.landcover, "surf");
  for (const c of ["temp", "prec", "precs"]) R.layers[c].forEach((f, i) => img(g, `L_${c}_${i}`, f, "surf"));
  img(g, "L_hydro", R.layers.hydro);

  /* Exploded view: the same images, lifted one above the other. Each lifted sheet lies on a pale copy of the terrain surface. */
  const order = ["base", "hydro", "prec", "temp", "landcover", "efg"].filter(k => k === "base" || hasLayer(k));
  const n = order.length - 1, gap = H * (n > 4 ? 0.4 : n > 3 ? 0.47 : 0.56), labelW = W * 0.27;
  const sx = $("#svgEx"), gx = $("#gExLayers");
  sx.setAttribute("viewBox", `0 ${-n * gap - 0.02 * H} ${W + labelW} ${H + n * gap + 0.04 * H}`);
  gx.innerHTML = "";
  const maskSrc = R.values.lc || R.values.temp || R.layers.temp.find(Boolean) || R.layers.landcover;
  if (maskSrc) { const m = mk("mask", { id: "surfMask", "mask-type": "alpha", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, mk("defs", {}, gx)); m.style.maskType = "alpha"; img(m, "", maskSrc); }
  exLayout = { order, gap, n };
  order.forEach((k, i) => {
    const grp = mk("g", { transform: `translate(0 ${-i * gap})`, id: "XG_" + k }, gx);
    if (k === "base") return img(grp, "X_base", R.layers.base);
    const ghost = img(grp, "", R.layers.base, "ghost"); if (maskSrc) ghost.setAttribute("mask", "url(#surfMask)");
    const cl = SURFACE.includes(k) ? "surf" : "";
    if (CLIMATE.includes(k)) (k === "prec" ? ["prec", "precs"] : [k]).forEach(c => R.layers[c].forEach((f, j) => img(grp, `X_${c}_${j}`, f, cl))); else img(grp, "X_" + k, R.layers[k], cl);
  });
  if (R.corners) for (const c of Object.values(R.corners)) mk("line", { x1: c[0], y1: c[1], x2: c[0], y2: c[1] - n * gap, class: "guide" }, gx);
}
let exLayout = { order: ["base"], gap: 0, n: 0 };
function applyLayers() {
  const set = (id, k, on) => { const el = $("#" + id); if (el) el.style.opacity = layerOn(k) && on !== false ? LS[k].op : 0; };
  const setX = (id, k, on) => { const el = $("#" + id); if (el) el.style.opacity = layerOn(k) && on !== false ? Math.min(1, LS[k].op * 1.25) : 0; };
  set("L_efg", "efg"); setX("X_efg", "efg");
  set("L_landcover", "landcover"); set("L_hydro", "hydro"); setX("X_landcover", "landcover"); setX("X_hydro", "hydro");
  const pn = precNow();
  for (let i = 0; i < 3; i++) {
    set("L_temp_" + i, "temp", i === P); setX("X_temp_" + i, "temp", i === P);
    for (const c of ["prec", "precs"]) { set(`L_${c}_${i}`, "prec", i === P && c === pn); setX(`X_${c}_${i}`, "prec", i === P && c === pn); }
  }
  for (const k of exLayout.order) { const grp = $("#XG_" + k); if (grp && k !== "base") grp.style.opacity = layerOn(k) ? 1 : 0.12; }
  explodedLabels(); render();
}
function explodedLabels() {
  const names = { efg: "Ecosystems (IUCN)", landcover: "Vegetation", temp: "Temperature · " + PER[P], prec: (precNow() === "precs" ? "Summer rain · " : "Rain per year · ") + PER[P], hydro: "Hydrology", base: "Terrain" };
  const [W, H] = R.size, g = $("#gExLabels"); g.innerHTML = "";
  /* u = one screen pixel in drawing units, so the labels keep their size however tall the stack is */
  const box = $("#svgEx").getBoundingClientRect(), vb = $("#svgEx").viewBox.baseVal;
  const u = box.width > 0 ? 1 / Math.min(box.width / vb.width, box.height / vb.height) * 0.72 : unit0() * 1.6;
  const anchor = R.corners && R.corners.ne ? R.corners.ne : [W * 0.97, H * 0.5];
  exLayout.order.forEach((k, i) => {
    const x = anchor[0], y = anchor[1] - i * exLayout.gap, on = k === "base" || layerOn(k), x2 = W + 34 * u, y2 = y - 26 * u;
    const grp = mk("g", { opacity: on ? 1 : 0.3 }, g);
    mk("circle", { cx: x, cy: y, r: 3 * u, fill: "#161616" }, grp);
    mk("polyline", { points: `${x},${y} ${x2 - 22 * u},${y2} ${x2},${y2}`, fill: "none", stroke: "#161616", "stroke-width": u }, grp);
    mk("text", { x: x2 + 8 * u, y: y2 - 2 * u, "font-size": 19 * u, "font-weight": 700, fill: "#161616" }, grp).textContent = names[k];
    const meta = LAYER_META[k];
    mk("text", { x: x2 + 8 * u, y: y2 + 19 * u, "font-size": 13.5 * u, fill: "#666" }, grp).textContent = meta ? meta.badge : "Reference";
  });
}
let tempBefore = null;
function setExploded(on) {
  if (on && !exploded) { tempBefore = SURFACE.map(c => LS[c].on); SURFACE.forEach(c => LS[c].on = true); }        // the stack shows all layers
  if (!on && exploded && tempBefore !== null) { SURFACE.forEach((c, i) => LS[c].on = tempBefore[i]); tempBefore = null; }
  exploded = on;
  $("#canvas").classList.toggle("hidden", on); $("#canvasEx").classList.toggle("hidden", !on);
  $("#tools").classList.toggle("off", on); $("#legend").classList.toggle("off", on); $("#viewCtl").classList.toggle("hidden", on);
  if (on) { setConnect(false); select(null); }
  buildLayers(); applyLayers();
}

/* ---------- legend (click an entry to isolate it) ---------- */
function buildLegend() {
  const row = (name, html) => `<div class="lrow"><span class="grp">${name}</span>${html}</div>`;
  const ev = Object.keys(STATUS).map(k => `<button class="lg ${filt.status === k ? "on" : ""}" data-f="status" data-k="${k}" title="Show only ${STATUS[k].label.toLowerCase()} relations"><svg width="30" height="8"><line x1="1" y1="4" x2="29" y2="4" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-dasharray="${STATUS[k].dash}"/></svg>${STATUS[k].label}</button>`).join("");
  const rl = Object.keys(REL_TYPES).map(k => `<button class="lg ${filt.type === k ? "on" : ""}" data-f="type" data-k="${k}" title="Show only “${REL_TYPES[k].label}”"><svg width="22" height="8"><line x1="1" y1="4" x2="16" y2="4" stroke="${REL_TYPES[k].c}" stroke-width="2"/><path d="M15,0 L22,4 L15,8z" fill="${REL_TYPES[k].c}"/></svg>${REL_TYPES[k].label}</button>`).join("");
  const st = riskView
    ? LEVELS.map((l, i) => `<span class="lgs"><i style="background:${LEVEL_COLORS[i]}"></i>${l}</span>`).join("")
    : `<span class="lgs" style="color:#1f5fbf">NEW</span><span class="lgs" style="color:#2e8b57">▲ expanding</span><span class="lgs" style="color:#c47d12">▼ declining</span><span class="lgs">— lost</span><span class="lgs dimtxt">thicker arrow = stronger relation</span>`;
  $("#legend").innerHTML = row("Evidence", ev) + row("Relation", rl) + row(riskView ? "Risk" : "State", st);
  $$("#legend .lg").forEach(b => b.onclick = () => { const f = b.dataset.f, k = b.dataset.k; filt[f] = filt[f] === k ? null : k; buildLegend(); render(); });
}

/* ---------- toolbar state and status line ---------- */
function toolbar() {
  $$("#tools [data-trace]").forEach(b => b.classList.toggle("on", trace === b.dataset.trace));
  $("#btnRisk").classList.toggle("on", riskView);
  $("#kindChips").innerHTML = Object.keys(KINDS).map(k => `<button class="chip ${hiddenKinds.has(k) ? "" : "on"}" data-k="${k}" title="Show or hide ${KINDS[k].label.toLowerCase()}"><i style="background:${KINDS[k].c}">${iconSvg(k, 11)}</i>${KINDS[k].label}</button>`).join("");
  $$("#kindChips .chip").forEach(b => b.onclick = () => { const k = b.dataset.k; hiddenKinds.has(k) ? hiddenKinds.delete(k) : hiddenKinds.add(k); toolbar(); render(); });
}
let flash = "";
function status(msg) {
  if (msg !== undefined) { flash = msg; setTimeout(() => { flash = ""; status(); }, 2200); }
  const t = flash || (linking ? "Drop it on the element it points to"
    : connect ? (connectFrom ? "Now click the element it points to" : "Click the element the relation starts from")
    : trace === "down" ? "Showing everything this affects"
    : trace === "up" ? "Showing everything this depends on"
    : riskView ? "Risk = pressure from threats × the vulnerability you rate" : "");
  $("#msg").textContent = t;
}
