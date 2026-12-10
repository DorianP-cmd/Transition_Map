/* Transitions Atlas — the block: drawing the network, selecting, dragging, connecting, layers, exploded view */

const NS = "http://www.w3.org/2000/svg";
const svg = $("#svg"), gRel = $("#gRel"), gNode = $("#gNode"), gGroup = $("#gGroup"), gOver = $("#gOver");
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
/* ---------- zoom, pan, element size and spread of the exploded view ----------
   Zooming changes the view box of the one SVG, so images, elements and arrows stay exactly aligned.
   Elements keep their size on screen while you zoom (like labels on a map). Size and spread are remembered in this browser. */
const UI_KEY = "atlas:v3:ui", ZMAX = 8, ESIZES = [0.75, 1, 1.25];
let Z = 1, VIEW = null, ESIZE = 1, SPREAD = null;
try { const v = JSON.parse(localStorage.getItem(UI_KEY)) || {}; if (ESIZES.includes(+v.esize)) ESIZE = +v.esize; if (+v.spread > 0) SPREAD = +v.spread; } catch (_) {}
const uiSave = () => { try { localStorage.setItem(UI_KEY, JSON.stringify({ esize: ESIZE, spread: SPREAD })); } catch (_) {} };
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
  updateEdgeFade();
  if (cmpOn) updateCmpClip();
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
  ESIZE = v; uiSave();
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
let namesMode = null;                                  // null = decide from the room there is: full names when the whole block is drawn large; zooming does not change it
const fullNames = () => namesMode === null ? U * Z / ESIZE / unit0() <= 1.2 : namesMode;
const isOne = e => !!(sel && sel.t === "e" && sel.id === e.id);
const isFull = e => fullNames() || isOne(e);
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
/* Isolate: the whole cascade around the selected element. "prior" = what it depends on, "next" = what it affects. */
function traceSet() {
  if (!trace || !sel || sel.t !== "e") return null;
  const act = S.relations.filter(r => relActiveAt(r, P) && relShown(r));
  const walk = dir => {
    const n = new Set([sel.id]), rs = new Set(), q = [sel.id];
    while (q.length) {
      const id = q.shift();
      for (const r of act) {
        const [a, b] = dir === "down" ? [r.from, r.to] : [r.to, r.from];
        if (a === id) { rs.add(r.id); if (!n.has(b)) { n.add(b); q.push(b); } }
      }
    }
    return { n, rs };
  };
  const up = trace !== "down" ? walk("up") : { n: new Set([sel.id]), rs: new Set() };
  const down = trace !== "up" ? walk("down") : { n: new Set([sel.id]), rs: new Set() };
  return { n: new Set([...up.n, ...down.n]), rs: new Set([...up.rs, ...down.rs]), up: up.n, down: down.n };
}

/* ---------- drawing ---------- */
function render() {
  measure();
  const ts = traceSet();
  gRel.innerHTML = ""; gNode.innerHTML = ""; gGroup.innerHTML = "";
  const netOn = solo ? solo === "network" : LS.network.on;
  const op = netOn ? LS.network.op * (cmpOn ? 0.3 : 1) : 0;
  /* feedback loops (Advanced): what is not part of a loop steps back */
  const LP = loopView ? findLoops(P) : null, LPs = LP && loopFocus ? LP.filter(l => l.key === loopFocus) : LP;
  const inLoop = LPs ? new Set(LPs.flatMap(l => l.rels)) : null, nodeInLoop = LPs ? new Set(LPs.flatMap(l => l.nodes)) : null;
  [gRel, gNode, gGroup].forEach(g => g.style.opacity = op);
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
    if (inLoop && !inLoop.has(r.id)) g.classList.add("faint");
    const needs = !r.because.trim() || (STATUS[r.status].needsSource && !r.src.trim());
    if (needs) {
      const q = mk("g", { transform: `translate(${(cx + mx) / 2},${(cy + my) / 2}) scale(${U})` }, g);
      mk("circle", { r: 7, fill: "#fff", stroke: "#d9583b", "stroke-width": 1.2 }, q);
      mk("text", { y: 3.5, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "#d9583b" }, q).textContent = "?";
    }
    g.addEventListener("pointerdown", ev => { ev.stopPropagation(); msel.clear(); select({ t: "r", id: r.id }); });
  }

  for (const e of S.entities) {
    if (!kindShown(e)) continue;
    const st = e.states[P], one = isOne(e), multi = sel && sel.t === "m" && msel.has(e.id), isSel = one || multi;
    const full = isFull(e), { w, h } = nodeBox(e, full);
    const col = KINDS[e.kind].c, x0 = -w / 2, y0 = -h / 2, rx = 6;
    const g = mk("g", { class: "node" + (one ? " sel" : "") + (multi ? " msel" : ""), "data-id": e.id, transform: `translate(${e.x},${e.y}) scale(${U})` }, gNode);
    mk("title", {}, g).textContent = (e.code ? e.code + " · " : "") + e.label + " · " + st;
    mk("rect", { x: x0 - 13, y: y0 - 13, width: w + 26, height: h + 26, fill: "transparent" }, g);       // keeps the handles reachable
    const text = (x, y, t, a) => { const el = mk("text", Object.assign({ x, y }, a), g); el.textContent = t; return el; };
    const absent = st === "absent" && !isSel;
    if (absent) g.setAttribute("opacity", 0.4);
    else if (st === "lost") g.setAttribute("opacity", 0.5);
    if (!absent && ((ts && !ts.n.has(e.id)) || (filtering && !touched.has(e.id) && !isSel))) g.classList.add("dim");
    if (nodeInLoop && !nodeInLoop.has(e.id) && !isSel) g.classList.add("faint");

    /* rings: risk level, or the state in this period */
    const rk = riskView && !absent ? riskOf(e, P) : null;
    if (rk) {
      /* a dashed ring: the risk is inherited from what the element depends on, not its own */
      if (rk.lvl >= 0) mk("rect", { x: x0 - 5, y: y0 - 5, width: w + 10, height: h + 10, rx: rx + 4, fill: "none", stroke: LEVEL_COLORS[rk.lvl], "stroke-width": rk.lvl ? 4 : 2, "stroke-dasharray": rk.inh > rk.own.lvl ? "7 4" : "" }, g);
      else if (!isSel && e.kind !== "driver" && e.kind !== "intervention") g.setAttribute("opacity", 0.55);
    } else if (!absent) {
      const ring = { declining: "#e09a2b", expanding: "#2e8b57", new: "#1f5fbf", lost: "#888" }[st];
      if (ring) mk("rect", { x: x0 - 4, y: y0 - 4, width: w + 8, height: h + 8, rx: rx + 3, fill: "none", stroke: ring, "stroke-width": 1.6, "stroke-dasharray": st === "new" ? "4 3" : "" }, g);
    }
    if (isSel) mk("rect", { x: x0 - 8, y: y0 - 8, width: w + 16, height: h + 16, rx: rx + 6, fill: "none", stroke: "#161616", "stroke-width": multi ? 1.4 : 1, "stroke-dasharray": multi ? "4 3" : "" }, g);

    /* the box: the same for every kind; colour and icon say what it is */
    mk("rect", { class: "body", x: x0, y: y0, width: w, height: h, rx, fill: "#fff", stroke: absent ? "#999" : col, "stroke-width": 1.2, "stroke-dasharray": absent ? "3 3" : "" }, g);
    mk("path", { d: `M${x0 + rx},${y0} H${x0 + h} V${y0 + h} H${x0 + rx} a${rx},${rx} 0 0 1 ${-rx},${-rx} V${y0 + rx} a${rx},${rx} 0 0 1 ${rx},${-rx} Z`, fill: absent ? "#aaa" : col }, g);
    mk("g", { transform: `translate(${x0 + (h - 19) / 2},${y0 + (h - 19) / 2}) scale(${19 / 24})`, color: "#fff", "pointer-events": "none" }, g).innerHTML = ICONS[iconKey(e)];
    const tx = x0 + h + 8, main = nodeText(e, full), sub = efgSub(e, full);
    text(tx, 4, main, { "font-size": e.kind === "efg" ? 11.5 : 11, "font-weight": e.kind === "species" ? 500 : 650, "font-style": e.kind === "species" ? "italic" : "normal", fill: "#161616" });
    if (sub) text(tx + main.length * 7.4 + 6, 4, sub, { "font-size": 10, fill: "#666" });
    let outside = false;                  // outside its climate range, or past a threshold: the same violet mark
    if (e.kind === "efg" && VAL.temp) {
      const v = sample(e.x, e.y);
      if (v && v.t) text(w / 2 - 7, 4, v.t[P].toFixed(1) + "°", { "font-size": 10, "text-anchor": "end", fill: "#b8542f", "font-weight": 600 });
      const ck = climateCheck(e);
      outside = !!(ck && ck.out && ck.out[P]);
    }
    if (e.thr && e.thr.length && thrCrossed(e, P)) outside = true;
    if (outside && !riskView && !absent && st !== "lost") {
      mk("circle", { cx: x0, cy: y0, r: 8, fill: "#6a4fb3" }, g);
      text(x0, y0 + 3.5, "!", { "font-size": 11, "text-anchor": "middle", fill: "#fff", "font-weight": 700 });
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
    if (!multi) for (const [hx, hy] of [[0, y0 - 8], [w / 2 + 8, 0], [0, h / 2 + 8], [x0 - 8, 0]]) {
      const hd = mk("circle", { class: "hd", cx: hx, cy: hy, r: 4.2 }, g);
      hd.addEventListener("pointerdown", ev => { ev.stopPropagation(); ev.preventDefault(); startLink(e, ev); });
    }
    attachNode(g, e);
  }
  drawLoops(LP);
  drawTowns();
  status();
  if (exploded) drawNetworkSheet();
}

/* ---------- groups: a tinted rounded rectangle behind a chain of elements, named at its top left ---------- */
function groupBox(gr) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of gr.ids) {
    const e = byId(id); if (!e || !kindShown(e)) continue;
    const b = nodeBox(e, isFull(e)), w = b.w * U / 2, h = b.h * U / 2;
    x0 = Math.min(x0, e.x - w); x1 = Math.max(x1, e.x + w); y0 = Math.min(y0, e.y - h); y1 = Math.max(y1, e.y + h);
  }
  if (!isFinite(x0)) return null;
  const p = 18 * U;
  return { x: x0 - p, y: y0 - p - 6 * U, w: x1 - x0 + 2 * p, h: y1 - y0 + 2 * p + 6 * U };
}
function drawGroups() {
  for (const gr of S.groups || []) {
    const b = groupBox(gr); if (!b) continue;
    const on = sel && sel.t === "g" && sel.id === gr.id;
    const g = mk("g", { class: "grp" + (on ? " on" : ""), "data-g": gr.id }, gGroup);
    mk("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14 * U, fill: gr.color, "fill-opacity": 0.1, stroke: gr.color, "stroke-opacity": on ? 0.9 : 0.45, "stroke-width": (on ? 2 : 1.3) * U, "pointer-events": "none" }, g);
    const name = gr.name || "Group", tw = (16 + name.length * 6.3) * U, th = 19 * U;
    const tab = mk("g", { class: "gtab", transform: `translate(${b.x + 10 * U},${b.y - th / 2})` }, g);
    mk("rect", { width: tw, height: th, rx: th / 2, fill: gr.color }, tab);
    mk("text", { x: 8 * U, y: th / 2 + 3.7 * U, "font-size": 10.5 * U, "font-weight": 650, fill: "#fff" }, tab).textContent = name;
    tab.addEventListener("pointerdown", ev => { ev.stopPropagation(); dragGroup(gr, ev); });
  }
}
function dragGroup(gr, ev) {
  msel.clear(); select({ t: "g", id: gr.id });
  const s = svgPoint(ev.clientX, ev.clientY), start = gr.ids.map(id => byId(id)).filter(Boolean).map(e => [e, e.x, e.y]);
  let moved = false;
  const mv = m => { const p = svgPoint(m.clientX, m.clientY); start.forEach(([e, x, y]) => { e.x = Math.round(x + p.x - s.x); e.y = Math.round(y + p.y - s.y); }); moved = true; render(); };
  const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (moved) save(); };
  addEventListener("pointermove", mv); addEventListener("pointerup", up);
}
function groupOf(id) { return null; }        // grouping is switched off: no frames, no group in the panel or the report
function makeGroup(ids) {
  ids = ids.filter(id => byId(id));
  if (ids.length < 1) return;
  S.groups.forEach(g => g.ids = g.ids.filter(id => !ids.includes(id)));
  S.groups = S.groups.filter(g => g.ids.length);
  const used = S.groups.map(g => g.color), color = GROUP_COLORS.find(c => !used.includes(c)) || GROUP_COLORS[S.groups.length % GROUP_COLORS.length];
  const gr = { id: uid("g"), name: "Group " + (S.groups.length + 1), color, ids };
  S.groups.push(gr); save(); msel.clear(); select({ t: "g", id: gr.id });
  const f = $("#gName"); if (f) { f.focus(); f.select(); }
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
/* Several elements at once: shift-click adds or removes one, a box drawn on the background picks all inside it. */
function setMulti(ids) {
  msel.clear(); ids.forEach(id => msel.add(id));
  trace = null;
  if (!msel.size) return select(null);
  if (msel.size === 1) { const id = [...msel][0]; msel.clear(); return select({ t: "e", id }); }
  sel = { t: "m" }; render(); inspector(); toolbar();
}
function toggleMulti(id) {
  const cur = sel && sel.t === "e" ? [sel.id] : sel && sel.t === "m" ? [...msel] : [];
  setMulti(cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id));
}
function attachNode(g, e) {
  g.addEventListener("pointerdown", ev => {
    ev.stopPropagation();
    if (ev.button > 0) return;
    if (connect) {
      if (!connectFrom) { connectFrom = e.id; select({ t: "e", id: e.id }); return; }
      if (connectFrom !== e.id) {
        const r = defaultRelation(byId(connectFrom), e);
        S.relations.push(r); setConnect(false); save(); select({ t: "r", id: r.id }); return;
      }
    }
    if (ev.shiftKey || ev.metaKey || ev.ctrlKey) return toggleMulti(e.id);
    const inMulti = sel && sel.t === "m" && msel.has(e.id);
    if (!inMulti && !isOne(e)) { msel.clear(); sel = { t: "e", id: e.id }; trace = null; render(); inspector(); toolbar(); }
    const s = svgPoint(ev.clientX, ev.clientY);
    const moving = (inMulti ? [...msel] : [e.id]).map(id => byId(id)).filter(Boolean).map(x => [x, x.x, x.y]);
    let moved = false;
    const mv = m => { const p = svgPoint(m.clientX, m.clientY); moving.forEach(([x, ox, oy]) => { x.x = Math.round(ox + p.x - s.x); x.y = Math.round(oy + p.y - s.y); }); moved = true; render(); };
    const up = () => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
      if (moved) { save(); inspector(); }
      else if (inMulti) { msel.clear(); select({ t: "e", id: e.id }); }       // a click inside a selection picks that one
    };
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
  const other = !s || !sel || s.id !== sel.id || s.t !== sel.t;
  if (other) ccOpen = null;
  if (s && s.t !== "m") msel.clear();
  sel = s;
  if (!s || s.t !== "e") trace = null;
  render(); inspector(); toolbar();
  if (other) { const a = $("aside.right"); if (a) a.scrollTop = 0; }   // a new selection opens at the top of its panel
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
function removeElements(ids) {
  const gone = new Set(ids);
  S.entities = S.entities.filter(x => !gone.has(x.id));
  S.relations = S.relations.filter(r => !gone.has(r.from) && !gone.has(r.to));
  S.groups.forEach(g => g.ids = g.ids.filter(id => !gone.has(id)));
  S.groups = S.groups.filter(g => g.ids.length);
}
function deleteSelected() {
  if (!sel) return;
  if (sel.t === "e") removeElements([sel.id]);
  else if (sel.t === "m") removeElements([...msel]);
  else if (sel.t === "g") S.groups = S.groups.filter(g => g.id !== sel.id);          // the elements stay
  else S.relations = S.relations.filter(x => x.id !== sel.id);
  msel.clear(); save(); select(null);
}

/* ---------- layers ---------- */
const CLIMATE = ["temp", "prec"];                      // layers with one image per period
const SURFACE = ["efg", "landcover", "temp", "prec"];  // layers that colour the whole terrain: on the flat block one at a time
const GRID_BASIC = 0.3;   // the grid in Basic: fixed, not a layer
/* Settlements and the grid as a layer belong to Advanced; in Basic the grid is always there, faint. */
const hasLayer = k => k === "network" || k === "base" || (k === "towns" ? ADV && hasTowns() : k === "grid" ? ADV && !!(R.layers.grid && R.gridBox) : k === "prec" ? R.layers.prec.some(Boolean) || R.layers.precs.some(Boolean) : CLIMATE.includes(k) ? R.layers[k].some(Boolean) : !!R.layers[k]);
/* Yearly rain hardly changes under most scenarios in most of Europe; the warmest quarter does. Both are kept, summer shows first. */
const precNow = () => (precMode === "summer" && R.layers.precs.some(Boolean)) || !R.layers.prec.some(Boolean) ? "precs" : "prec";
const layerOn = k => hasLayer(k) && (solo ? solo === k : LS[k].on);
let mapHidden = false;                                 // toolbar: hide every map layer, so only the network is left
/* Surface layers sit in their own group, which is multiplied onto the terrain as a whole: inside it the periods
   blend normally, so dragging the time slider fades one period into the next without the colours washing out. */
/* The base: one white clay terrain, the excerpt (layer_terrain.png) and its surroundings (layer_context.png) as one model.
   Only the excerpt carries colour: the landscape render and the map layers, fading into the white towards its edges
   (layer_fade.png). Over everything a grey coordinate grid at a fixed strength (layer_grid.png). Packages from before
   generator 1.9 have a block with sides instead: they are drawn as they are. */
const BASE_MODES = [["clay", "Clay"], ["landscape", "Landscape"]];
const baseModes = () => BASE_MODES.filter(([m]) => m === "clay" || !!R.layers[m]);
const baseMode = () => LS.base.mode === "landscape" && R.layers.landscape ? "landscape" : "clay";
const baseHref = () => R.layers.base;
const baseName = () => baseMode() === "landscape" || (exploded && R.layers.landscape) ? "Landscape" : "Terrain";
/* the colours of the excerpt fade into the white towards its edges; an older package without the fade keeps hard edges */
const fadeAttr = () => R.layers.fade ? { mask: "url(#colFade)" } : {};
let surfBeforeLandscape = null;
function setBaseMode(m) {
  const was = baseMode();
  LS.base.mode = m;
  /* the landscape shows the vegetation itself: the map layers that colour the whole block are switched off over it, and
     come back when the clay is chosen again */
  if (baseMode() === "landscape" && was !== "landscape") {
    surfBeforeLandscape = SURFACE.filter(k => LS[k].on);
    ["landcover", "efg"].forEach(k => LS[k].on = false);
  } else if (baseMode() !== "landscape" && was === "landscape" && surfBeforeLandscape) {
    if (!SURFACE.some(k => LS[k].on)) surfBeforeLandscape.forEach(k => LS[k].on = true);
    surfBeforeLandscape = null;
  }
  applyLayers();
}
/* The surroundings and the grid fade out towards the edges of the map area, so they never end in a hard line. */
function updateEdgeFade() {
  const m = document.getElementById("edgeFade"); if (!m || !R) return;
  const box = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  if (!box.width || !vb || !vb.width) return;
  const k = Math.min(box.width / vb.width, box.height / vb.height), w = box.width / k, h = box.height / k;
  const x = vb.x - (w - vb.width) / 2, y = vb.y - (h - vb.height) / 2;
  const my = document.getElementById("edgeFadeY");
  for (const el of [m, my, ...m.querySelectorAll("rect"), ...my.querySelectorAll("rect")]) { el.setAttribute("x", x); el.setAttribute("y", y); el.setAttribute("width", w); el.setAttribute("height", h); }
  const fx = Math.min(0.2, 70 / box.width), fy = Math.min(0.2, 60 / box.height);
  const st = (id, f) => { const g = document.getElementById(id); if (!g) return; const s = g.querySelectorAll("stop"); s[1].setAttribute("offset", f); s[2].setAttribute("offset", 1 - f); };
  st("edgeGX", fx); st("edgeGY", fy);
}
function buildLayerImages() {
  const [W, H] = R.size;
  resetView(); applyView();
  const img = (parent, id, href, cls) => href ? mk("image", Object.assign({ id, href, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" }, cls ? { class: cls } : {}), parent) : null;
  const surf = (parent, id) => mk("g", { id, class: "surfg" }, parent);
  const g = $("#gLayers"); g.innerHTML = "";
  /* the edge fade: two masks, one across and one down, each a white rectangle that turns black at its ends */
  const defs = mk("defs", {}, g);
  const grad = (id, x2, y2) => { const gr = mk("linearGradient", { id, x1: 0, y1: 0, x2, y2 }, defs); [[0, 0], [0.06, 1], [0.94, 1], [1, 0]].forEach(([o, a]) => mk("stop", { offset: o, "stop-color": "#fff", "stop-opacity": a }, gr)); };
  grad("edgeGX", 1, 0); grad("edgeGY", 0, 1);
  const mY = mk("mask", { id: "edgeFadeY", maskUnits: "userSpaceOnUse" }, defs); mk("rect", { fill: "url(#edgeGY)" }, mY);
  const mX = mk("mask", { id: "edgeFade", maskUnits: "userSpaceOnUse" }, defs); mk("rect", { fill: "url(#edgeGX)", mask: "url(#edgeFadeY)" }, mX);
  /* the colour fade of the excerpt, and the fade of the surroundings towards the edges of their own picture */
  if (R.layers.fade) { const m = mk("mask", { id: "colFade", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, defs); m.style.maskType = "alpha"; mk("image", { href: R.layers.fade, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" }, m); }
  if (R.layers.context && R.contextBox) {
    const [cx, cy, cw, ch] = R.contextBox;
    const gr2 = (id, x2, y2, f) => { const gr = mk("linearGradient", { id, x1: 0, y1: 0, x2, y2 }, defs); [[0, 0], [f, 1], [1 - f, 1], [1, 0]].forEach(([o, a]) => mk("stop", { offset: o, "stop-color": "#fff", "stop-opacity": a }, gr)); };
    gr2("ctxGX", 1, 0, 0.16); gr2("ctxGY", 0, 1, 0.2);
    const cY = mk("mask", { id: "ctxFadeY", maskUnits: "userSpaceOnUse", x: cx, y: cy, width: cw, height: ch }, defs); mk("rect", { x: cx, y: cy, width: cw, height: ch, fill: "url(#ctxGY)" }, cY);
    const cX = mk("mask", { id: "ctxFade", maskUnits: "userSpaceOnUse", x: cx, y: cy, width: cw, height: ch }, defs); mk("rect", { x: cx, y: cy, width: cw, height: ch, fill: "url(#ctxGX)", mask: "url(#ctxFadeY)" }, cX);
    const gb = mk("g", { id: "gBack", mask: "url(#edgeFade)" }, g);
    mk("image", Object.assign({ id: "imgContext", href: R.layers.context, x: cx, y: cy, width: cw, height: ch, preserveAspectRatio: "none" }, R.continuous ? { mask: "url(#ctxFade)" } : {}), gb);
  }
  img(g, "imgBase", baseHref());
  if (R.layers.landscape) { const il = img(g, "imgLand", R.layers.landscape); Object.entries(fadeAttr()).forEach(([k, v]) => il.setAttribute(k, v)); }
  const sfade = (id) => { const gg = surf(g, id); Object.entries(fadeAttr()).forEach(([k, v]) => gg.setAttribute(k, v)); return gg; };
  img(sfade("LG_efg"), "L_efg", R.layers.efg); img(sfade("LG_landcover"), "L_landcover", R.layers.landcover);
  const gt = sfade("LG_temp"), gp = sfade("LG_prec");
  R.layers.temp.forEach((f, i) => img(gt, `L_temp_${i}`, f));
  for (const c of ["prec", "precs"]) R.layers[c].forEach((f, i) => img(gp, `L_${c}_${i}`, f));
  /* compare (Advanced): two pictures of one climate layer, cut at the line */
  { const cl = (id, x, w) => mk("rect", { x, y: -1e5, width: w, height: 2e5 }, mk("clipPath", { id, clipPathUnits: "userSpaceOnUse" }, defs));
    cl("cmpClipL", -1e5, 1e5); cl("cmpClipR", 0, 2e5);
    const gc = sfade("gCmp"); gc.style.display = "none";
    mk("image", { id: "cmpA", x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none", "clip-path": "url(#cmpClipL)", "data-cx0": -1e5, "data-cx1": 0 }, gc);
    mk("image", { id: "cmpB", x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none", "clip-path": "url(#cmpClipR)", "data-cx0": 0, "data-cx1": 1e5 }, gc); }
  /* settlements: the built-up land, drawn from the land-cover values once they are loaded */
  { const bu = mk("image", { id: "L_built", x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" }, g); Object.entries(fadeAttr()).forEach(([k, v]) => bu.setAttribute(k, v)); }
  { const ih = img(g, "L_hydro", R.layers.hydro); if (ih) Object.entries(fadeAttr()).forEach(([k, v]) => ih.setAttribute(k, v)); }
  /* sea level (Advanced): the land under water, drawn when the tool is on */
  { const sl = mk("image", { id: "L_sea", x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" }, g); sl.style.display = "none"; }
  if (R.layers.grid && R.gridBox) {
    const [gx0, gy0, gw, gh] = R.gridBox, gg = mk("g", { id: "gGrid", mask: "url(#edgeFade)" }, g);
    mk("image", { id: "imgGrid", href: R.layers.grid, x: gx0, y: gy0, width: gw, height: gh, preserveAspectRatio: "none" }, gg);
  }
  if (R.outline && R.outline.length) { const go = mk("g", { id: "gOutline" }, g); R.outline.forEach(pl => mk("polyline", { points: pl.map(p => p.join(",")).join(" "), class: "outline" }, go)); }
  const gi = mk("g", { id: "gIso" }, g); Object.entries(fadeAttr()).forEach(([k, v]) => gi.setAttribute(k, v));   // the lines fade at the edges with the colours
  mk("g", { id: "gTowns" }, g);
  isoDrawn = null;

  /* Exploded view: the same images, lifted one above the other. Each lifted sheet lies on a pale copy of the terrain surface. */
  const order = ["base", "temp", "prec", "landcover", "hydro", "efg", "network"].filter(k => k === "base" || hasLayer(k));
  const gx = $("#gExLayers"); gx.innerHTML = "";
  const maskSrc = R.values.lc || R.values.temp || R.layers.temp.find(Boolean) || R.layers.landcover;
  if (maskSrc) { const m = mk("mask", { id: "surfMask", "mask-type": "alpha", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, mk("defs", {}, gx)); m.style.maskType = "alpha"; img(m, "", maskSrc); }
  order.forEach(k => {
    const grp = mk("g", { id: "XG_" + k }, gx);
    /* the bottom sheet: the land as a solid block, the landscape render (the clay where there is none) with its two near
       walls and its edges drawn as lines (the main view has no block; in the stack the land needs it to read as an object) */
    if (k === "base") {
      img(grp, "X_base", R.layers.landscape || baseHref());
      if (R.layers.sides) img(grp, "X_sides", R.layers.sides);
      if (R.blockOutline && R.blockOutline.length) { const go = mk("g", { id: "XO_base" }, grp); R.blockOutline.forEach(pl => mk("polyline", { points: pl.map(p => p.join(",")).join(" "), class: "outline" }, go)); }
      return;
    }
    /* water and network lie on a light sheet: the white terrain, faint, and/or the coordinate grid, cut to the excerpt */
    if (k === "hydro" || k === "network") {
      const sheetMode = "clay";                        // "clay", "grid" or "both" (chosen: the faint white terrain alone)
      if (sheetMode !== "grid") { const lb = img(grp, "", R.layers.base, "lightbase"); if (maskSrc) lb.setAttribute("mask", "url(#surfMask)"); }
      if (sheetMode !== "clay" && R.layers.grid && R.gridBox) { const [gx0, gy0, gw, gh] = R.gridBox; const gi = mk("image", { href: R.layers.grid, x: gx0, y: gy0, width: gw, height: gh, preserveAspectRatio: "none", class: "lightgrid" }, grp); if (maskSrc) gi.setAttribute("mask", "url(#surfMask)"); }
      return k === "hydro" ? img(grp, "X_hydro", R.layers.hydro) : mk("g", { id: "XN" }, grp);
    }
    const ghost = img(grp, "", R.layers.base, "ghost"); if (maskSrc) ghost.setAttribute("mask", "url(#surfMask)");
    const sg = surf(grp, "XS_" + k);
    if (k === "temp") R.layers.temp.forEach((f, j) => img(sg, `X_temp_${j}`, f));
    else if (k === "prec") ["prec", "precs"].forEach(c => R.layers[c].forEach((f, j) => img(sg, `X_${c}_${j}`, f)));
    else img(sg, "X_" + k, R.layers[k]);
  });
  mk("g", { id: "gExGuides" }, gx);
  exLayout = { order, n: order.length - 1, gap: 0 };
  layoutExploded();
  updateEdgeFade();
}
let exLayout = { order: ["base"], gap: 0, n: 0 };
const spreadDefault = n => n > 4 ? 0.4 : n > 3 ? 0.47 : 0.56;
/* Spread: the distance between the lifted sheets, one number for all, as a share of the block's height. */
function layoutExploded() {
  const [W, H] = R.size, n = exLayout.n, sp = SPREAD || spreadDefault(n), gap = H * sp;
  exLayout.gap = gap;
  /* room for the spread control on the left (70 px) and the labels on the right (390 px), in screen pixels */
  const bw = $("#svgEx").getBoundingClientRect().width || 1000, D = W / Math.max(0.35, 1 - 460 / bw), k = D / bw;
  $("#svgEx").setAttribute("viewBox", `${-70 * k} ${-n * gap - 0.04 * H} ${W + 460 * k} ${H + n * gap + 0.06 * H}`);
  exLayout.order.forEach((k, i) => { const grp = $("#XG_" + k); if (grp) grp.setAttribute("transform", `translate(0 ${-i * gap})`); });
  const sl = $("#spread"); if (sl && document.activeElement !== sl) sl.value = Math.round(sp * 100);
  exGuides(); explodedLabels(); drawNetworkSheet();
}
/* The top sheet of the exploded view: the network alone, as lines of flow between points, without boxes or colours.
   Thicker = stronger in this period; the dashes run in the direction of the relation. */
function drawNetworkSheet() {
  const g = $("#XN"); if (!g || !exploded) return;
  g.innerHTML = "";
  const u = exUnit(), deg = {};
  const rels = S.relations.filter(r => relActiveAt(r, P) && byId(r.from) && byId(r.to));
  /* elements placed beside the block (a hazard up in the white space) are pulled onto the sheet's nearest edge */
  const C = R.corners ? ["sw", "se", "ne", "nw"].map(k => R.corners[k]) : null;
  const ctr = C ? [C.reduce((t, c) => t + c[0], 0) / 4, C.reduce((t, c) => t + c[1], 0) / 4] : null;
  const Q = C ? C.map(c => [ctr[0] + (c[0] - ctr[0]) * 0.96, ctr[1] + (c[1] - ctr[1]) * 0.96]) : null;
  const inside = (x, y) => { let o = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = Q[i], [xj, yj] = Q[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
  const onSheet = e => {
    if (!Q || inside(e.x, e.y)) return [e.x, e.y];
    let best = null, bd = Infinity;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = Q[i], [bx, by] = Q[(i + 1) % 4], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((e.x - ax) * dx + (e.y - ay) * dy) / (dx * dx + dy * dy))), px = ax + t * dx, py = ay + t * dy, d = Math.hypot(e.x - px, e.y - py);
      if (d < bd) { bd = d; best = [px, py]; }
    }
    return best;
  };
  const pos = {}; S.entities.forEach(e => pos[e.id] = onSheet(e));
  rels.forEach(r => { deg[r.from] = (deg[r.from] || 0) + 1; deg[r.to] = (deg[r.to] || 0) + 1; });
  for (const r of rels) {
    const [ax, ay] = pos[r.from], [bx, by] = pos[r.to], w = [0, 1.2, 2, 3][r.int[P]] * u;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = -(by - ay), ny = bx - ax;
    const d = `M${ax},${ay} Q${mx + nx * 0.12},${my + ny * 0.12} ${bx},${by}`;
    mk("path", { d, fill: "none", stroke: "#161616", "stroke-opacity": 0.22, "stroke-width": w + 1.2 * u, "stroke-linecap": "round" }, g);
    const f = mk("path", { d, fill: "none", stroke: "#161616", "stroke-width": w, "stroke-linecap": "round", "stroke-dasharray": `${2 * u} ${7 * u}` }, g);
    mk("animate", { attributeName: "stroke-dashoffset", from: 0, to: -9 * u, dur: "0.9s", repeatCount: "indefinite" }, f);
  }
  for (const e of S.entities) {
    if (!deg[e.id] && !presentAt(e, P)) continue;
    const r = (2.2 + Math.min(4, deg[e.id] || 0) * 0.8) * u;
    const [x, y] = pos[e.id];
    mk("circle", { cx: x, cy: y, r: r + 1.6 * u, fill: "#fff" }, g);
    mk("circle", { cx: x, cy: y, r, fill: deg[e.id] ? "#161616" : "#9a9a96" }, g);
  }
}
function setSpread(v) { SPREAD = v; uiSave(); layoutExploded(); }
/* The four corners, carried up through the stack: thin grey dashed verticals. */
function exGuides() {
  const g = $("#gExGuides"); if (!g) return;
  g.innerHTML = "";
  if (!R.corners) return;
  const { n, gap } = exLayout, u = exUnit();
  for (const c of Object.values(R.corners)) mk("line", { x1: c[0], y1: c[1], x2: c[0], y2: c[1] - n * gap, class: "guide" }, g);
}
function exUnit() {      // one screen pixel in drawing units, so lines and labels keep their size however tall the stack is
  const box = $("#svgEx").getBoundingClientRect(), vb = $("#svgEx").viewBox.baseVal;
  return box.width > 0 && vb && vb.width ? 1 / Math.min(box.width / vb.width, box.height / vb.height) : unit0() * 1.6;
}
/* Climate layers blend between the two periods either side of the slider; P (the period of the network) is the nearest one. */
function periodWeights() { return [0, 1, 2].map(i => Math.max(0, 1 - Math.abs(TT - i))); }
function applyTime() {
  const w = periodWeights(), pn = precNow(), lo = Math.floor(Math.min(1.999, TT));
  /* inside each group the lower period is opaque and the upper one fades in over it */
  const a = i => i === lo ? 1 : i === lo + 1 ? w[i] : 0;
  for (let i = 0; i < 3; i++) {
    const vis = (id, on) => { const el = $("#" + id); if (el) { el.style.opacity = on ? a(i) : 0; el.style.display = on && a(i) > 0 ? "" : "none"; } };
    vis("L_temp_" + i, true); vis("X_temp_" + i, true);
    for (const c of ["prec", "precs"]) { vis(`L_${c}_${i}`, c === pn); vis(`X_${c}_${i}`, c === pn); }
  }
}
function applyLayers() {
  const set = (id, k) => { const el = $("#" + id); if (el) el.style.opacity = layerOn(k) ? LS[k].op : 0; };
  const setX = (id, k) => { const el = $("#" + id); if (el) el.style.opacity = layerOn(k) ? Math.min(1, LS[k].op * 1.25) : 0; };
  set("imgBase", "base"); set("gOutline", "base");
  const land = $("#imgLand"); if (land) land.style.opacity = layerOn("base") && baseMode() === "landscape" ? LS.base.op : 0;
  const grid = $("#gGrid"); if (grid) grid.style.opacity = !ADV ? GRID_BASIC : layerOn("grid") ? LS.grid.op : 0;
  /* the surroundings belong to the same white model as the excerpt, so they follow the terrain's switch and strength */
  const back = $("#gBack"); if (back) back.style.opacity = layerOn("base") ? (R.continuous ? LS.base.op : 1) : 0; set("LG_efg", "efg"); set("LG_landcover", "landcover"); set("LG_temp", "temp"); set("LG_prec", "prec"); set("L_hydro", "hydro");
  setX("XS_efg", "efg"); setX("XS_landcover", "landcover"); setX("XS_temp", "temp"); setX("XS_prec", "prec"); setX("X_hydro", "hydro");
  set("gTowns", "towns");
  const built = $("#L_built"); if (built) built.style.opacity = layerOn("towns") && TOWNS.built ? LS.towns.op : 0;   // the grey built-up land can be left out; names and dots stay
  $("#gLayers").style.display = mapHidden ? "none" : "";
  applyTime();
  applyAdvanced();
  for (const k of exLayout.order) { const grp = $("#XG_" + k); if (grp) grp.style.opacity = layerOn(k) ? 1 : 0.12; }
  explodedLabels(); render();
}
/* Labels of the exploded view: a dot on each sheet's corner, a leader line, the layer's name and the kind of data. */
function explodedLabels() {
  const names = { efg: "Ecosystems (IUCN)", landcover: "Vegetation", temp: "Temperature · " + PER[P], prec: (precNow() === "precs" ? "Summer rain · " : "Rain per year · ") + PER[P], hydro: "Hydrology", base: baseName(), network: "Network · " + PER[P] };
  const [W, H] = R.size, g = $("#gExLabels"); g.innerHTML = "";
  const u = exUnit() * 0.72;
  const anchor = R.corners && R.corners.ne ? R.corners.ne : [W * 0.97, H * 0.5];
  exLayout.order.forEach((k, i) => {
    const x = anchor[0], y = anchor[1] - i * exLayout.gap, on = k === "base" || layerOn(k), x2 = W + 34 * u, y2 = y - 26 * u;
    const grp = mk("g", { opacity: on ? 1 : 0.3 }, g);
    mk("circle", { cx: x, cy: y, r: 3 * u, fill: "#161616" }, grp);
    mk("polyline", { points: `${x},${y} ${x2 - 22 * u},${y2} ${x2},${y2}`, fill: "none", stroke: "#161616", "stroke-width": u }, grp);
    mk("text", { x: x2 + 8 * u, y: y2 - 2 * u, "font-size": 19 * u, "font-weight": 700, fill: "#161616" }, grp).textContent = names[k];
    const meta = LAYER_META[k];
    mk("text", { x: x2 + 8 * u, y: y2 + 19 * u, "font-size": 13.5 * u, fill: "#666" }, grp).textContent = meta ? meta.badge : "";
  });
}
let tempBefore = null;
function setExploded(on) {
  if (on && !exploded) { tempBefore = SURFACE.map(c => LS[c].on); SURFACE.forEach(c => LS[c].on = true); }        // the stack shows all layers
  if (!on && exploded && tempBefore !== null) { SURFACE.forEach((c, i) => LS[c].on = tempBefore[i]); tempBefore = null; }
  exploded = on; document.body.classList.toggle("exploded", on);
  if (on && reading) setReading(false);
  if (on) { cmpOn = isoOn = seaOn = false; }
  $("#canvas").classList.toggle("hidden", on); $("#canvasEx").classList.toggle("hidden", !on);
  $("#tools").classList.toggle("off", on); $(".legendWrap").classList.toggle("off", on); $("#viewCtl").classList.toggle("hidden", on);
  if (on) { setConnect(false); select(null); }
  buildLayers(); layoutExploded(); applyLayers();
}

/* ---------- legend (click an entry to isolate it) ---------- */
function buildLegend() {
  const row = (name, html) => `<div class="lrow"><span class="grp">${name}</span>${html}</div>`;
  const ev = Object.keys(STATUS).map(k => `<button class="lg ${filt.status === k ? "on" : ""}" data-f="status" data-k="${k}" title="Show only ${STATUS[k].label.toLowerCase()} relations"><svg width="30" height="8"><line x1="1" y1="4" x2="29" y2="4" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-dasharray="${STATUS[k].dash}"/></svg>${STATUS[k].label}</button>`).join("");
  const rl = Object.keys(REL_TYPES).map(k => `<button class="lg ${filt.type === k ? "on" : ""}" data-f="type" data-k="${k}" title="Show only “${REL_TYPES[k].label}”"><svg width="22" height="8"><line x1="1" y1="4" x2="16" y2="4" stroke="${REL_TYPES[k].c}" stroke-width="2"/><path d="M15,0 L22,4 L15,8z" fill="${REL_TYPES[k].c}"/></svg>${REL_TYPES[k].label}</button>`).join("");
  const st = riskView
    ? LEVELS.map((l, i) => `<span class="lgs"><i style="background:${LEVEL_COLORS[i]}"></i>${l}</span>`).join("") + `<span class="lgs dimtxt">dashed ring = inherited from what it depends on</span>`
    : `<span class="lgs" style="color:#1f5fbf">NEW</span><span class="lgs" style="color:#2e8b57">▲ expanding</span><span class="lgs" style="color:#c47d12">▼ declining</span><span class="lgs">— lost</span><span class="lgs dimtxt">thicker arrow = stronger relation</span>`;
  $("#legend").innerHTML = row("Evidence", ev) + row("Relation", rl) + row(riskView ? "Risk" : "State", st);
  $$("#legend .lg").forEach(b => b.onclick = () => { const f = b.dataset.f, k = b.dataset.k; filt[f] = filt[f] === k ? null : k; buildLegend(); render(); });
}

/* ---------- toolbar state and status line ---------- */
function toolbar() {
  $("#btnIso").classList.toggle("on", !!trace);
  $("#btnRisk").classList.toggle("on", riskView);
  $("#btnRead").classList.toggle("on", reading);
  advToolbar();
  $("#kindChips").innerHTML = Object.keys(KINDS).map(k => `<button class="chip ${hiddenKinds.has(k) ? "" : "on"}" data-k="${k}" title="Show or hide ${KINDS[k].label.toLowerCase()}"><i style="background:${KINDS[k].c}">${iconSvg(k, k === "species" ? 13 : 11)}</i>${KINDS[k].label}</button>`).join("") + `<span class="kinds-h">Elements (on/off)</span>`;
  $$("#kindChips .chip").forEach(b => b.onclick = () => { const k = b.dataset.k; hiddenKinds.has(k) ? hiddenKinds.delete(k) : hiddenKinds.add(k); toolbar(); render(); });
}
let flash = "";
function status(msg) {
  if (msg !== undefined) { flash = msg; setTimeout(() => { flash = ""; status(); }, 2200); }
  const box = $("#msg");
  box.textContent = flash || (linking ? "Drop it on the element it points to"
    : connect ? (connectFrom ? "Now click the element it points to" : "Click the element the relation starts from")
    : reading ? "Read: point anywhere on the block. R or Esc to stop"
    : cmpOn ? "Compare: drag the line; choose the layer, and the period and scenario of each side"
    : seaOn ? "Sea level: drag the gauge or click a mark"
    : loopView ? "Loops: closed chains of relations. R reinforces a change, B pushes back"
    : riskView ? "Risk = threats × the vulnerability you rate, or inherited from what an element depends on" : "");
}

/* ---------- Read: what the value sheets hold under the pointer ----------
   The same numbers as "At this location" under an element, but for any spot: a 3 × 3 pixel average instead of the
   wider circle an element reads, so a valley floor and the slope beside it read differently. */
let reading = false;
function setReading(on) {
  reading = !!on && !!R && !exploded && ADV;
  $("#canvas").classList.toggle("reading", reading);
  if (!reading) $("#readTip").classList.add("hidden");
  toolbar(); status();
}
function readingHTML(v) {
  const sgn = (d, f, u) => (d > 0 ? "+" : d < 0 ? "−" : "±") + f(Math.abs(d)) + u;
  const row = (lab, arr, f, unit, rel) => {
    if (!arr) return "";
    const now = arr[P], d = P ? (rel ? (arr[0] ? (now - arr[0]) / arr[0] * 100 : 0) : now - arr[0]) : null;
    return `<span>${lab}</span><b>${f(now)}${unit}</b><em>${d == null ? "" : rel ? sgn(d, x => Math.round(x), " %") : sgn(d, x => x.toFixed(1), " °C")}</em>`;
  };
  const facts = [v.lc ? esc(v.lc) : "", v.flood ? "valley floor by water" : "", v.elev != null ? Math.round(v.elev) + " m" : ""].filter(Boolean).join(" · ");
  return `<div class="rt-h">${esc(PER[P])}${P ? " · " + esc(SCN) + " · change since 1981–2010" : " · observed"}</div>
    <div class="rt-g">${row("Mean temperature", v.t, x => x.toFixed(1), " °C")}${row("Rain per year", v.pa, x => Math.round(x), " mm", true)}${row("Summer rain", v.ps, x => Math.round(x), " mm", true)}</div>
    ${efgLine(v)}${facts ? `<div class="rt-f">${facts}</div>` : ""}`;
}
function showReading(ev) {
  const tip = $("#readTip"), wrap = tip.parentNode.getBoundingClientRect();
  if (!Object.keys(VAL).length) tip.innerHTML = `<div class="dimtxt">This region has no value sheets to read.</div>`;
  else {
    const q = svgPoint(ev.clientX, ev.clientY), v = sample(q.x, q.y, 1), t = townAt(ev.clientX, ev.clientY);
    const town = t ? `<div class="rt-town"><b>${esc(t.name)}</b>${t.pop ? " · about " + (Math.round(t.pop / 1000) * 1000).toLocaleString("en-GB") + " people" : ""}<span>click for its card</span></div>` : "";
    tip.innerHTML = town + (v ? readingHTML(v) : `<div class="dimtxt">No values here: only the excerpt carries data.</div>`);
  }
  tip.classList.remove("hidden");
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX - wrap.left + 18, y = ev.clientY - wrap.top + 18;
  if (x + w > wrap.width - 6) x = ev.clientX - wrap.left - w - 18;
  if (y + h > wrap.height - 6) y = ev.clientY - wrap.top - h - 18;
  tip.style.left = Math.max(6, x) + "px"; tip.style.top = Math.max(6, y) + "px";
}

/* On wide screens the tool ribbon floats over the block. Its height goes to --rib, so what sits at the top of the block
   (the hint line, the compare controls, the sea-level card) starts below it, also when the ribbon wraps onto two lines. */
function watchRibbon() {
  const t = $("#tools"), w = $(".canvasWrap");
  if (!t || !w || w.dataset.rib) return;
  w.dataset.rib = "1";
  const set = () => w.style.setProperty("--rib", (getComputedStyle(t).position === "absolute" ? Math.ceil(t.getBoundingClientRect().height) : 0) + "px");
  set();
  if (window.ResizeObserver) new ResizeObserver(set).observe(t);
  window.addEventListener("resize", set);
}
