/* Transitions Atlas — core: state, saving, value lookup, climate check, risk, open issues */

let R = null;                            // the region that is open (see store.js); null on the start screen
const storeKey = () => `atlas:v3:${R.demo ? "demo" : "region"}:${R.id}`;

let S;                                   // the field report (everything that gets saved)
let P = 0;                               // selected period, 0..2
let sel = null;                          // { t: "e" | "r" | "g", id }: what the properties panel shows
const msel = new Set();                  // elements selected together (shift-click or a box drawn on the background)
let connect = false, connectFrom = null; // connect mode (key C)
let trace = null;                        // isolate: null | "both" | "up" (what it depends on) | "down" (what it affects)
let riskView = false, exploded = false, solo = null;
let TT = 0;                              // the time slider, 0…2; between two periods the climate layers blend
let SCN = SCENARIO;                      // scenario on view (label, e.g. "SSP5-8.5")
let precMode = "summer";                 // precipitation layer: "summer" = warmest quarter, "year" = annual total
const hiddenKinds = new Set();           // kinds switched off in the toolbar
const filt = { type: null, status: null };   // legend filters
const LS = {                             // layer switches and opacity (not saved with the report)
  efg: { on: true, op: 0.8 }, landcover: { on: false, op: 0.8 }, temp: { on: false, op: 0.8 }, prec: { on: false, op: 0.8 },
  hydro: { on: true, op: 0.9 }, grid: { on: true, op: 0.3 }, network: { on: true, op: 1 }, base: { on: true, op: 1, mode: "clay" },
  towns: { on: false, op: 1 }
};

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = p => p + Math.random().toString(36).slice(2, 8);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const byId = id => S.entities.find(e => e.id === id);
const relById = id => S.relations.find(r => r.id === id);
const nameOf = e => e.code || e.label;
const plural = (n, w, many) => `${n} ${n === 1 ? w : many || w + "s"}`;

/* ---------- report structure ---------- */
function blankReport() {
  return { app: "transitions-atlas", version: 3, scenario: SCN, periods: PER, author: "",
           region: { id: R.id, name: R.name, bbox: R.bbox ? R.bbox.slice() : null },
           custom: { driver: [], human: [], flow: [], intervention: [] }, entities: [], relations: [], groups: [], notes: "", towns: {} };
}
/* Flora or fauna: from the GBIF group the species came from, else from its common name. */
function guessTaxon(e) {
  const grp = R && R.species && R.species.groups.find(g => (g.species || []).some(x => x.name === e.code));
  if (grp) { const g = GBIF_GROUPS.find(x => x.label === grp.label); if (g) return g.taxon; }
  const s = SAMPLE_SPECIES.find(x => x[0] === e.code); if (s) return s[2];
  return FLORA_WORDS.test(e.label || "") ? "flora" : "fauna";
}
const GROUP_COLORS = ["#2f7fc1", "#d9583b", "#2e8b57", "#b5179e", "#c79a1e", "#5f6368"];
/* Accepts older files and anything hand-edited; drops what it can't understand. */
function migrate(d) {
  d = d || {};
  const out = blankReport();
  out.author = d.author || out.author;
  out.notes = typeof d.notes === "string" ? d.notes.slice(0, 20000) : "";
  const txt = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
  if (d.towns && typeof d.towns === "object") for (const k in d.towns) {
    const t = d.towns[k] || {};
    if (txt(t.known, 4000).trim() || txt(t.link, 4000).trim() || txt(t.src, 1000).trim()) out.towns[k] = { known: txt(t.known, 4000), link: txt(t.link, 4000), src: txt(t.src, 1000) };
  }
  if (SCENARIOS.some(x => x.label === d.scenario)) out.scenario = d.scenario;
  for (const k in out.custom) if (d.custom && Array.isArray(d.custom[k])) out.custom[k] = d.custom[k].filter(x => typeof x === "string" && x.trim()).map(x => x.trim().slice(0, 60));
  if (d.region && Array.isArray(d.region.bbox) && d.region.bbox.length === 4 && d.region.bbox.every(n => n !== null && n !== "" && isFinite(+n))) out.region.bbox = d.region.bbox.map(Number);
  out.entities = (d.entities || []).filter(e => e && KINDS[e.kind]).map(e => ({
    id: e.id || uid("e"), kind: e.kind, code: e.code || "", label: e.label || "", realm: e.realm || (EFGS[e.code] || {}).realm || null,
    x: +e.x || 0, y: +e.y || 0,
    states: Array.isArray(e.states) && e.states.length === 3 ? e.states.map(s => STATES.includes(s) ? s : "present") : ["present", "present", "present"],
    note: e.note || "", memo: e.memo || "", src: e.src || "", vuln: [1, 2, 3].includes(+e.vuln) ? +e.vuln : 2,
    rl: e.rl && RED_LIST[e.rl.code] ? { code: e.rl.code, scope: RL_SCOPES[e.rl.scope] ? e.rl.scope : "own", src: e.rl.src || "" } : null,
    gbifKey: e.gbifKey || null, cls: e.cls || null, regional: !!e.regional, env: e.env || null,
    thr: Array.isArray(e.thr) ? e.thr.filter(t => t && ["t", "pa", "ps"].includes(t.v) && isFinite(+t.lim)).slice(0, 12)
      .map(t => ({ v: t.v, op: t.op === "above" ? "above" : "below", lim: +t.lim, src: typeof t.src === "string" ? t.src.slice(0, 1000) : "" })) : [],
    taxon: e.kind !== "species" ? undefined : ["flora", "fauna"].includes(e.taxon) ? e.taxon : guessTaxon(e)
  }));
  const ids = new Set(out.entities.map(e => e.id));
  out.relations = (d.relations || []).filter(r => r && ids.has(r.from) && ids.has(r.to) && REL_TYPES[r.type]).map(r => ({
    id: r.id || uid("r"), from: r.from, to: r.to, type: r.type, status: STATUS[r.status] ? r.status : "inferred",
    int: Array.isArray(r.int) && r.int.length === 3 ? r.int.map(n => Math.max(0, Math.min(3, Math.round(+n) || 0)))
       : (Array.isArray(r.periods) ? r.periods : [true, true, true]).map(b => b ? 2 : 0),
    because: r.because || "", src: r.src || "", sign: r.sign === 1 || r.sign === -1 ? r.sign : null
  }));
  const taken = new Set();                        // an element belongs to one group at most
  out.groups = (d.groups || []).filter(g => g && Array.isArray(g.ids)).map(g => ({
    id: g.id || uid("g"), name: String(g.name || "Group").slice(0, 60),
    color: GROUP_COLORS.includes(g.color) ? g.color : GROUP_COLORS[0],
    ids: g.ids.filter(id => ids.has(id) && !taken.has(id) && taken.add(id))
  })).filter(g => g.ids.length);
  return out;
}

/* ---------- saving and undo ---------- */
let lastJSON = "", lastPush = 0;
const undoStack = [];
let savedAt = 0;
function persist() { try { localStorage.setItem(storeKey(), lastJSON); savedAt = Date.now(); } catch (_) { savedAt = -1; } }
/* typing = true while the user types in a text field: a burst of keystrokes becomes one undo step. */
function save(typing) {
  const now = JSON.stringify(S);
  if (now === lastJSON) return;
  const t = Date.now();
  if (lastJSON && !(typing && t - lastPush < 900)) { undoStack.push(lastJSON); if (undoStack.length > 60) undoStack.shift(); }
  if (typing) lastPush = t;
  lastJSON = now; persist();
  refreshChrome();
}
function undo() {
  if (!undoStack.length) return;
  S = JSON.parse(undoStack.pop()); lastJSON = JSON.stringify(S); lastPush = 0; persist();
  sel = null; msel.clear(); trace = null; renderAll();
}
/* Your own region starts empty. The demo starts with its example report, and keeps its own separate copy. */
function loadReport() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(storeKey())); } catch (_) {}
  if (R.demo) {                                  // a new example network replaces the copy an earlier visit left in this browser
    const v = String(window.ATLAS_DEMO.version || 1);
    try { if (localStorage.getItem(storeKey() + ":v") !== v) { d = null; localStorage.setItem(storeKey() + ":v", v); } } catch (_) {}
  }
  S = migrate(d && d.entities ? d : (R.demo ? window.ATLAS_DEMO : null));
  lastJSON = JSON.stringify(S); undoStack.length = 0; lastPush = 0;
}
function replaceReport(d) { undoStack.push(lastJSON); S = migrate(d); lastJSON = JSON.stringify(S); persist(); sel = null; msel.clear(); trace = null; renderAll(); }

/* ---------- hidden value sheets ----------
   One image per variable, rendered with the same camera as the layers. A pixel stores numbers, not colours:
     temperature, rain per year, rain in the warmest quarter:  value = byte × scale + offset   (R, G, B = the three periods)
     land cover:  R = class, G = valley floor or water (0/1), B = elevation / scale
   Scale and offset come from the region package (R.enc). */
const VAL = {};
function loadValues(done) {
  for (const k in VAL) delete VAL[k];
  const region = R, keys = Object.keys(R.values || {}).filter(k => R.values[k]);
  let n = keys.length;
  if (!n) return done();
  const fin = () => { if (--n === 0 && region === R) done(); };
  keys.forEach(k => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        if (region === R) VAL[k] = x.getImageData(0, 0, c.width, c.height);
      } catch (_) {}
      fin();
    };
    im.onerror = fin;
    im.src = R.values[k];
  });
}
/* Average of the values in a small radius around a point on the block. null = not on the terrain. */
function sample(x, y, radius) {
  const ref = VAL.temp || VAL.lc;
  if (!ref) return null;
  const W = ref.width, H = ref.height, r = radius != null ? radius : Math.max(3, Math.round(5 * R.size[0] / 1400)), E = R.enc;
  let n = 0, fl = 0, el = 0;
  const t = [0, 0, 0], pa = [0, 0, 0], ps = [0, 0, 0], cls = {}, ecl = {};
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const px = Math.round(x + dx), py = Math.round(y + dy);
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const i = (py * W + px) * 4;
    if (ref.data[i + 3] < 255) continue;
    n++;
    for (let k = 0; k < 3; k++) {
      if (VAL.temp) t[k] += VAL.temp.data[i + k] * E.temp.s + E.temp.o;
      if (VAL.pann) pa[k] += VAL.pann.data[i + k] * E.pann.s;
      if (VAL.psum) ps[k] += VAL.psum.data[i + k] * E.psum.s;
    }
    if (VAL.lc) { const c = VAL.lc.data[i]; cls[c] = (cls[c] || 0) + 1; fl += VAL.lc.data[i + 1]; el += VAL.elev ? (VAL.elev.data[i] * 256 + VAL.elev.data[i + 1]) * E.elevf.s + E.elevf.o : VAL.lc.data[i + 2] * E.elev.s; }
    if (VAL.efg) { const c = VAL.efg.data[i]; ecl[c] = (ecl[c] || 0) + 1; }
  }
  if (!n) return null;
  const top = Object.keys(cls).sort((a, b) => cls[b] - cls[a])[0], etop = Object.keys(ecl).sort((a, b) => ecl[b] - ecl[a])[0];
  return { efg: VAL.efg && R.efg[etop] && R.efg[etop].code ? R.efg[etop] : null, t: VAL.temp ? t.map(v => v / n) : null, pa: VAL.pann ? pa.map(v => v / n) : null, ps: VAL.psum ? ps.map(v => v / n) : null,
           lc: VAL.lc ? (R.landcoverClasses[top] || "") : "", flood: VAL.lc ? fl / n > 0.5 : null, elev: VAL.lc ? el / n : null };
}

/* ---------- activity ---------- */
const presentAt = (e, p) => !!e && e.states[p] !== "absent";
const relActiveAt = (r, p) => r.int[p] > 0 && presentAt(byId(r.from), p) && presentAt(byId(r.to), p);

/* ---------- climate check (ecosystems only) ---------- */
function rangeOf(e) { return e.env || CLIMATE_RANGE[e.code] || null; }
const fullRange = env => !!env && [env.t[0], env.t[1], env.p[0], env.p[1]].every(x => typeof x === "number" && isFinite(x));
function inRange(env, t, p) { return t >= env.t[0] && t <= env.t[1] && p >= env.p[0] && p <= env.p[1]; }
function climateCheck(e) {
  if (e.kind !== "efg") return null;
  const v = sample(e.x, e.y);
  if (!v) return null;
  const env = rangeOf(e);
  if (fullRange(env) && v.t && v.pa) {
    const out = [0, 1, 2].map(i => presentAt(e, i) && !inRange(env, v.t[i], v.pa[i]));
    const why = [0, 1, 2].map(i => !out[i] ? "" : v.t[i] > env.t[1] ? "too warm" : v.t[i] < env.t[0] ? "too cold" : v.pa[i] < env.p[0] ? "too dry" : "too wet");
    const first = out.indexOf(true);
    const cands = first < 0 ? [] : Object.keys(CLIMATE_RANGE).filter(c => c !== e.code && inRange(CLIMATE_RANGE[c], v.t[first], v.pa[first]));
    return { kind: "range", env, v, out, why, first, cands };
  }
  const sm = SUMMER_WATER[e.code];
  if (sm && v.ps) {
    const out = [0, 1, 2].map(i => presentAt(e, i) && v.ps[i] < sm.min);
    const first = out.indexOf(true);
    return { kind: "summer", sm, v, out, first, cands: first < 0 ? [] : [sm.to] };
  }
  if (/^T7|^F3|^MT3/.test(e.code)) return { kind: "managed", v };
  /* a land ecosystem whose climate range is not set yet: the student enters it, with its source */
  if (/^T[1-6]\./.test(e.code)) return { kind: "norange", v, env };
  return { kind: "water", v };
}

/* ---------- pressure and risk ----------
   Risk follows the IPCC logic: hazard × exposure × vulnerability.
   hazard     = intensity of a "threatens" relation in that period
   exposure   = the relation exists
   vulnerability = the rating the student gives the element (1 low … 3 high)
   A "mitigates" relation lowers pressure when it points at the element, or at a non-regional driver. */
function pressure(e, p) {
  let threat = 0, clim = 0, relief = 0, nT = 0, nM = 0;
  for (const r of S.relations) {
    if (r.to !== e.id || !relActiveAt(r, p)) continue;
    if (r.type === "threatens") {
      const d = byId(r.from);
      if (d && d.regional) clim += r.int[p]; else threat += r.int[p];
      nT++;
      if (d && !d.regional) for (const m of S.relations) if (m.type === "mitigates" && m.to === d.id && relActiveAt(m, p)) { relief += m.int[p]; nM++; }
    } else if (r.type === "mitigates") { relief += r.int[p]; nM++; }
  }
  /* A crossed threshold (Advanced) is a climate threat as well. The climate counts once: the drawn climate hazards or the
     threshold, whichever weighs more. */
  const thr = typeof thrCrossed === "function" ? thrCrossed(e, p) : null;
  if (thr) nT++;
  threat += Math.max(clim, thr ? thr.lvl : 0);
  return { threat, relief, net: Math.max(0, threat - relief), nT, nM, thr, clim };
}
function riskLevel(e, p) {
  const pr = pressure(e, p);
  if (!pr.nT || !presentAt(e, p)) return { lvl: -1, pr };
  const score = pr.net * (e.vuln || 2);
  return { lvl: score <= 0 ? 0 : score <= 2 ? 1 : score <= 5 ? 2 : 3, pr, score };
}
/* Inherited risk: what an element depends on passes its risk on. "A supports B" and "A supplies B" mean B depends on A.
   A strong dependence passes A's risk level on unchanged, a medium one a level lower, a weak one two levels lower, and a
   lost supplier passes on "high". It carries on down the chain. An element's risk is the higher of its own and the
   highest it inherits; "from" names the element it comes from. */
const DEPENDS = ["supports", "supplies"];
function riskOf(e, p, seen) {
  const own = riskLevel(e, p), res = { lvl: own.lvl, own, inh: -1, from: null };
  if (!e || !presentAt(e, p) || e.kind === "driver") return res;
  seen = seen || new Set();
  if (seen.has(e.id)) return res;                                   // a loop in the network: stop here
  seen.add(e.id);
  for (const r of S.relations) {
    if (r.to !== e.id || !DEPENDS.includes(r.type) || !relActiveAt(r, p)) continue;
    const x = byId(r.from);
    const xl = x.states[p] === "lost" ? 3 : riskOf(x, p, seen).lvl;
    const passed = xl - (3 - r.int[p]);
    if (xl >= 1 && passed >= 1 && passed > res.inh) res.inh = passed, res.from = { e: x, r, lvl: xl, lost: x.states[p] === "lost" };
  }
  seen.delete(e.id);
  res.lvl = Math.max(own.lvl, res.inh);
  return res;
}

/* ---------- open issues: what the report still owes the reader ---------- */
function issues() {
  const out = [];
  const add = (text, s, need) => out.push({ text, sel: s, need: !!need });
  const rname = r => `${nameOf(byId(r.from))} → ${nameOf(byId(r.to))}`;
  for (const r of S.relations) {
    if (!r.because.trim()) add(`${rname(r)}: no justification`, { t: "r", id: r.id }, true);
    else if (STATUS[r.status].needsSource && !r.src.trim()) add(`${rname(r)}: ${r.status}, but no source`, { t: "r", id: r.id }, true);
    const to = byId(r.to);
    if (r.type === "mitigates" && to.kind === "driver" && to.regional) add(`${rname(r)}: an intervention can't reduce a regional climate hazard`, { t: "r", id: r.id }, true);
  }
  for (const e of S.entities) {
    const rels = S.relations.filter(r => r.from === e.id || r.to === e.id);
    if (!rels.length) add(`${nameOf(e)}: not connected to anything`, { t: "e", id: e.id }, true);
    if (e.kind === "species" && !e.rl) add(`${nameOf(e)}: no threat status`, { t: "e", id: e.id });
    if (e.kind === "intervention" && rels.length && !rels.some(r => r.from === e.id)) add(`${nameOf(e)}: doesn't act on anything yet`, { t: "e", id: e.id }, true);
    const changes = new Set(e.states).size > 1;
    if (changes && !e.note.trim() && e.kind !== "intervention") add(`${nameOf(e)}: changes over time, but no explanation`, { t: "e", id: e.id });
    const ck = climateCheck(e);
    if (ck && ck.out) { const i = ck.out.findIndex((o, k) => o && (e.states[k] === "present" || e.states[k] === "expanding")); if (i >= 0) add(`${nameOf(e)}: leaves its climate range in ${PER[i]} but is marked “${e.states[i]}”`, { t: "e", id: e.id }); }
    if (e.thr && e.thr.length && typeof thrCrossed === "function") {
      if (e.thr.some(t => !String(t.src || "").trim())) add(`${nameOf(e)}: a threshold without a source`, { t: "e", id: e.id }, true);
      const i = [0, 1, 2].find(k => ["present", "expanding", "new"].includes(e.states[k]) && thrCrossed(e, k));
      if (i !== undefined) add(`${nameOf(e)}: crosses its threshold in ${PER[i]} but is marked “${e.states[i]}”`, { t: "e", id: e.id });
    }
  }
  for (const id in S.towns || {}) {
    const t = S.towns[id], town = R && R.towns && R.towns.find(x => x.id === id);
    if (town && (t.known.trim() || t.link.trim()) && !t.src.trim()) add(`${town.name}: written up, but no source`, { t: "town", id }, true);
  }
  return out;
}

/* ---------- progress: one step per session of the seminar (SESSIONS in library.js) ---------- */
function progress() {
  const of = k => S.entities.filter(e => e.kind === k), n = k => of(k).length;
  const rel = S.relations, kindOf = id => (byId(id) || {}).kind;
  const linked = e => rel.some(r => r.from === e.id || r.to === e.id);
  const eco = rel.filter(r => ["efg", "species"].includes(kindOf(r.from)) && ["efg", "species"].includes(kindOf(r.to))).length;
  const clim = of("driver").filter(e => e.regional), threats = rel.filter(r => r.type === "threatens" && (byId(r.from) || {}).regional).length;
  const flowsIn = of("flow").filter(linked).length;
  const pressures = of("driver").filter(e => !e.regional).length;
  const changing = S.entities.filter(e => new Set(e.states).size > 1).length;
  const shifts = rel.filter(r => r.type === "transitions" || r.type === "moves").length, varying = rel.filter(r => new Set(r.int).size > 1).length;
  const acting = of("intervention").filter(e => rel.some(r => r.from === e.id)).length;
  const just = rel.filter(r => r.because.trim()).length, open = issues().filter(i => i.need).length;
  const res = [
    { d: `${plural(n("efg"), "ecosystem")} · ${n("species")} species · ${plural(eco, "relation")} between them`, ok: n("efg") >= 3 && n("species") >= 2 && eco >= 3 },
    { d: `${plural(clim.length, "climate hazard")} · ${plural(threats, "threat")} drawn`, ok: clim.length >= 1 && threats >= 2 },
    { d: `${plural(n("flow"), "flow")} · ${flowsIn} connected`, ok: n("flow") >= 2 && flowsIn === n("flow") },
    { d: `${plural(n("human"), "human asset")} · ${plural(pressures, "human pressure")}`, ok: n("human") >= 2 && pressures >= 1 },
    { d: `${plural(changing, "element")} change · ${plural(varying, "relation")} change strength · ${plural(shifts, "move or transition", "moves or transitions")}`, ok: changing >= 3 && (varying >= 2 || shifts >= 1) },
    { d: `${plural(n("intervention"), "intervention")} · ${acting} acting on the network`, ok: n("intervention") >= 1 && acting === n("intervention") },
    { d: `${just} of ${plural(rel.length, "relation")} justified · ${open} to resolve`, ok: rel.length >= 5 && just === rel.length && open === 0 }
  ];
  return SESSIONS.map((s, i) => Object.assign({ n: i + 1, t: s.title, task: s.task }, res[i]));
}
