/* Transitions Atlas — start-up, time and scenario, selecting on the block, screenshot, the start screen, wiring */

function renderAll() {
  buildLibTabs(); buildLibExtras(); buildGbifBox(); buildLib(); buildLayers(); buildLegend(); toolbar(); buildScenarios();
  applyLayers(); inspector(); footer(); drawSlider();
  if (!$("#paneProgress").classList.contains("hidden")) buildProgress();
}

/* ---------- time: one slider, three periods ----------
   Dragging moves through time continuously and the climate maps blend; elements, relations and values always
   belong to the nearest of the three periods, and the slider settles on it when let go. */
function drawSlider() {
  const f = TT / 2 * 100;
  $("#tsKnob").style.left = f + "%"; $("#tsFill").style.width = f + "%";
  $$("#tsLabels button").forEach((b, i) => b.classList.toggle("on", i === P));
  $("#tslider").setAttribute("aria-valuenow", P); $("#tslider").setAttribute("aria-valuetext", PER[P]);
}
function periodChanged() {
  if (!R) return;
  render(); inspector(); explodedLabels(); buildLib(); drawIso();
}
function setTime(t) {
  TT = clampN(t, 0, 2);
  const p = Math.round(TT);
  if (p !== P) { P = p; periodChanged(); }
  if (R) applyTime();
  drawSlider();
}
let timeAnim = 0;
function animateTo(target, ms, done) {
  cancelAnimationFrame(timeAnim);
  const from = TT, t0 = performance.now(), d = ms || 420;
  const step = now => {
    const k = Math.min(1, (now - t0) / d), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    setTime(from + (target - from) * e);
    if (k < 1) timeAnim = requestAnimationFrame(step); else { setTime(target); done ? done() : settled(); }
  };
  timeAnim = requestAnimationFrame(step);
}
function setPeriod(p) { if (p === P && TT === p) return; animateTo(p); }
function settled() { checkLost(); }
let playTimer = null, playing = false;
const ICON_PLAY = `<svg viewBox="0 0 20 20" width="11" height="11"><path d="M6 4.2v11.6L15.6 10Z" fill="currentColor"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 20 20" width="11" height="11"><rect x="5" y="4.5" width="3.4" height="11" rx="1" fill="currentColor"/><rect x="11.6" y="4.5" width="3.4" height="11" rx="1" fill="currentColor"/></svg>`;
function togglePlay(force) {
  const on = force === undefined ? !playing : !!force;
  clearTimeout(playTimer); playTimer = null;
  if (playing && !on) { cancelAnimationFrame(timeAnim); const p = Math.round(TT); if (TT !== p) setTime(p); }
  playing = on;
  const b = $("#tsKnob");
  b.innerHTML = on ? ICON_PAUSE : ICON_PLAY; b.classList.toggle("on", on);
  b.title = on ? "Pause" : "Play through the periods, or drag";
  if (!on) return;
  const go = () => {
    if (!playing) return;
    animateTo((P + 1) % 3, P === 2 ? 700 : 900, () => {
      if (!playing) return;
      if (checkLost()) togglePlay(false); else playTimer = setTimeout(go, 1300);
    });
  };
  playTimer = setTimeout(go, 10);
}
function wireSlider() {
  $("#tsLabels").innerHTML = PER.map((p, i) => `<button data-p="${i}" style="left:${i * 50}%" title="Key ${i + 1}">${p}</button>`).join("");
  $$("#tsLabels button").forEach(b => b.onclick = () => { togglePlay(false); setPeriod(+b.dataset.p); });
  const el = $("#tslider"), track = el.querySelector(".ts-track");
  const at = ev => { const r = track.getBoundingClientRect(); return (ev.clientX - r.left) / r.width * 2; };
  /* the knob plays and pauses when clicked, and scrubs when dragged; anywhere else on the track jumps there */
  el.addEventListener("pointerdown", ev => {
    if (ev.target.closest("#tsLabels")) return;
    ev.preventDefault();
    const onKnob = !!ev.target.closest("#tsKnob"), x0 = ev.clientX;
    let scrub = !onKnob;
    el.setPointerCapture(ev.pointerId);
    const start = () => { togglePlay(false); cancelAnimationFrame(timeAnim); document.body.classList.add("scrub"); };
    if (scrub) { start(); setTime(at(ev)); }
    const mv = m => { if (!scrub && Math.abs(m.clientX - x0) > 3) { scrub = true; start(); } if (scrub) setTime(at(m)); };
    const up = () => {
      el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      if (!scrub) { togglePlay(); return; }
      document.body.classList.remove("scrub"); animateTo(Math.round(TT), 260);
    };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
  el.addEventListener("keydown", ev => {
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") { ev.preventDefault(); setPeriod(Math.min(2, P + 1)); }
    if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") { ev.preventDefault(); setPeriod(Math.max(0, P - 1)); }
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); togglePlay(); }
  });
  drawSlider();
}

/* ---------- scenario: the IPCC pathway behind the two future periods; the worst one the region has comes first ---------- */
function buildScenarios() {
  const have = R ? R.scenarioLabels : [SCENARIO];
  $("#scen").innerHTML = SCENARIOS.slice().reverse().map(s => `<option value="${s.label}" ${s.label === SCN ? "selected" : ""} ${have.includes(s.label) ? "" : "disabled"}>${s.label}${have.includes(s.label) ? "" : " (not in this region yet)"}</option>`).join("");
  $("#scen").title = (SCENARIOS.find(x => x.label === SCN) || {}).name || "";
}
const worstScenario = () => R.scenarioLabels[R.scenarioLabels.length - 1];
function useScenario(label) {
  const set = R.scen[label]; if (!set) return;
  SCN = label;
  Object.assign(R.layers, set.layers); Object.assign(R.values, set.values); Object.assign(R.enc, set.enc);
}
function setScenario(label) {
  if (!R || !R.scen[label] || label === SCN) return buildScenarios();
  useScenario(label);
  S.scenario = label; lastJSON = JSON.stringify(S); persist();          // remembered with the report, but not an undo step
  /* swap the climate images in place, so zoom and selection stay */
  const swap = (id, href) => { const el = document.getElementById(id); if (el && href) el.setAttribute("href", href); };
  for (let i = 0; i < 3; i++) {
    swap("L_temp_" + i, R.layers.temp[i]); swap("X_temp_" + i, R.layers.temp[i]);
    for (const c of ["prec", "precs"]) { swap(`L_${c}_${i}`, R.layers[c][i]); swap(`X_${c}_${i}`, R.layers[c][i]); }
  }
  buildScenarios(); buildLayers(); applyLayers();
  loadValues(() => { render(); inspector(); applyAdvanced(); });
  status(label + " · " + SCENARIOS.find(x => x.label === label).name);
}

/* ---------- failed state: when something is lost in the period on view ---------- */
const announced = new Set();
const JOKES = ["Respawn is not available in this version of the Earth.", "No save point since 1981.", "Achievement unlocked: Anthropocene.",
               "The planet has stopped responding. Wait, or force quit?", "Have you tried turning the climate off and on again?", "Insert coin to continue the Holocene."];
function checkLost() {
  if (!R || exploded) return false;
  const lost = S.entities.filter(e => e.states[P] === "lost" && e.kind !== "driver" && kindShown(e) && !announced.has(`${R.id}:${e.id}:${P}`));
  if (!lost.length) return false;
  failedState(lost, false);
  return true;
}
function failedState(list, fromEdit) {
  list.forEach(e => announced.add(`${R.id}:${e.id}:${P}`));
  const n = e => e.kind === "species" ? `<i>${esc(e.code)}</i>` : esc(nameOf(e));
  const who = list.length === 1 ? n(list[0]) + " is" : list.length === 2 ? n(list[0]) + " and " + n(list[1]) + " are" : `${n(list[0])} and ${list.length - 1} more are`;
  const o = $("#failed");
  o.innerHTML = `<div class="fs-in"><div class="fs-title" data-t="FAILED STATE">FAILED STATE</div>
    <div class="fs-sub">${who} lost in ${PER[P]}.</div>
    <div class="fs-joke">${JOKES[Math.floor(Math.random() * JOKES.length)]}</div>
    <div class="fs-btns"><button class="btn" id="fsOk">Accept reality</button>${fromEdit ? `<button class="btn ghost" id="fsUndo">Undo</button>` : ""}</div>
    <div class="fs-hint">press any key</div></div>`;
  o.classList.remove("hidden");
  const close = () => { o.classList.add("hidden"); removeEventListener("keydown", key, true); };
  const key = ev => { ev.preventDefault(); ev.stopPropagation(); close(); };
  setTimeout(() => addEventListener("keydown", key, true), 250);
  o.onclick = ev => { if (ev.target.id !== "fsUndo") close(); };
  const u = $("#fsUndo"); if (u) u.onclick = () => { close(); undo(); };
}

/* ---------- screenshot: the block as it is on screen, without any buttons, as a PNG ----------
   The map layers are painted onto a canvas here (with the same blending as on screen), and the network is laid
   over them as a drawing. Browsers differ in how they draw pictures inside a picture, so nothing depends on that. */
const dataUrlCache = {}, imgCache = {};
async function toDataUrl(href) {
  if (!href || href.startsWith("data:")) return href;
  if (dataUrlCache[href]) return dataUrlCache[href];
  const b = await (await fetch(href)).blob();
  return dataUrlCache[href] = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
}
const loadImg = href => imgCache[href] || (imgCache[href] = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("image")); im.src = href; }));
let fontCss = null;
async function interCss() {          // the page's typeface, embedded so the picture looks the same
  if (fontCss !== null) return fontCss;
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap")).text();
    const blocks = css.split("}").filter(b => /\/\* latin \*\//.test(b));
    fontCss = (await Promise.all(blocks.map(async b => { const u = (b.match(/url\(([^)]+)\)/) || [])[1]; return u ? b.slice(b.indexOf("@font-face")).replace(u, await toDataUrl(u)) + "}" : ""; }))).join("\n");
  } catch (_) { fontCss = ""; }
  return fontCss;
}
const shown = (el, stop) => { for (let p = el; p && p !== stop; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === "none" || +c.opacity === 0) return false; } return true; };
const opOf = el => +getComputedStyle(el).opacity;
async function paintImage(x, im) {
  const href = im.getAttribute("href"); if (!href) return;
  const pic = await loadImg(href);
  const c0 = im.getAttribute("data-cx0"), c1 = im.getAttribute("data-cx1");          // compare: each picture only on its side of the line
  if (c0 !== null && c1 !== null) { x.save(); x.beginPath(); x.rect(+c0, -1e5, +c1 - +c0, 2e5); x.clip(); }
  x.drawImage(pic, +im.getAttribute("x") || 0, +im.getAttribute("y") || 0, +im.getAttribute("width"), +im.getAttribute("height"));
  if (c0 !== null && c1 !== null) x.restore();
}
/* the pale copy of the terrain each lifted sheet lies on: grey, lighter, flatter, and only where the block is */
async function ghostCanvas() {
  const [W, H] = R.size, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(await loadImg(R.layers.base), 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    let v = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255 * 1.22;
    v = Math.max(0, Math.min(1, (v - 0.5) * 0.62 + 0.5)) * 255;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  x.putImageData(d, 0, 0);
  const m = document.querySelector("#surfMask image");
  if (m) { x.globalCompositeOperation = "destination-in"; x.drawImage(await loadImg(m.getAttribute("href")), 0, 0, W, H); }
  return c;
}
/* The picture of what is on screen as a canvas: used by the screenshot button and by the printed field report. */
async function shotCanvas(scale) {
  scale = scale || 2;
  const src = exploded ? $("#svgEx") : $("#svg"), box = src.getBoundingClientRect();
  const Wc = Math.round(box.width * scale), Hc = Math.round(box.height * scale);
  const vb = src.viewBox.baseVal, k = Math.min(Wc / vb.width, Hc / vb.height);
  const T = [k, 0, 0, k, (Wc - vb.width * k) / 2 - vb.x * k, (Hc - vb.height * k) / 2 - vb.y * k];
  const sheet = (ty = 0) => { const c = document.createElement("canvas"); c.width = Wc; c.height = Hc; const x = c.getContext("2d"); x.setTransform(T[0], 0, 0, T[3], T[4], T[5] + ty * k); return [c, x]; };
  const put = (dst, c, alpha, mode) => { dst.save(); dst.setTransform(1, 0, 0, 1, 0, 0); dst.globalAlpha = alpha; dst.globalCompositeOperation = mode || "source-over"; dst.drawImage(c, 0, 0); dst.restore(); };
  /* a group of surface images: blended normally among themselves, then multiplied onto what lies below */
  /* the colours of the excerpt fade into the white towards its edges, as on screen */
  const fadePic = R.layers.fade ? await loadImg(R.layers.fade).catch(() => null) : null;
  const colourFade = (x, el) => {
    if (!fadePic || (el.getAttribute("mask") || "").indexOf("colFade") < 0) return;
    x.save(); x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; x.drawImage(fadePic, 0, 0, R.size[0], R.size[1]); x.restore();
  };
  const surface = async (dst, g, ty) => {
    const [c, x] = sheet(ty);
    for (const im of g.querySelectorAll("image")) if (shown(im, g)) { x.globalAlpha = opOf(im); await paintImage(x, im); }
    colourFade(x, g);
    put(dst, c, opOf(g), "multiply");
  };
  /* one picture on its own sheet: for the ones that fade */
  const single = async (dst, im) => {
    const [c, x] = sheet(); await paintImage(x, im);
    colourFade(x, im);
    if ((im.getAttribute("mask") || "").indexOf("ctxFade") >= 0) {
      const bx = +im.getAttribute("x"), by = +im.getAttribute("y"), bw = +im.getAttribute("width"), bh = +im.getAttribute("height");
      x.save(); x.globalCompositeOperation = "destination-in";
      for (const [x1, y1, x2, y2, f] of [[bx, 0, bx + bw, 0, 0.16], [0, by, 0, by + bh, 0.2]]) {
        const gr = x.createLinearGradient(x1, y1, x2, y2); [[0, 0], [f, 1], [1 - f, 1], [1, 0]].forEach(([o, a]) => gr.addColorStop(o, `rgba(0,0,0,${a})`));
        x.fillStyle = gr; x.fillRect(bx, by, bw, bh);
      }
      x.restore();
    }
    put(dst, c, opOf(im));
  };
  /* the isotherm lines: drawn on their own sheet, so they fade towards the edges of the excerpt as on screen */
  const isoSheet = dst => {
    const gi = $("#gIso");
    if (!gi || !gi.firstChild || !shown(gi, src)) return;
    const [c, x] = sheet();
    x.lineJoin = x.lineCap = "round";
    for (const p of gi.querySelectorAll("path")) {
      x.strokeStyle = p.getAttribute("stroke"); x.globalAlpha = +(p.getAttribute("stroke-opacity") || 1);
      x.lineWidth = +p.getAttribute("stroke-width") * scale / k;
      const da = (p.getAttribute("stroke-dasharray") || "").trim();
      x.setLineDash(da ? da.split(/[\s,]+/).map(v => +v * scale / k) : []);
      x.stroke(new Path2D(p.getAttribute("d")));
    }
    colourFade(x, gi);
    put(dst, c, 1);
  };
  /* the surroundings and the grid: faded towards the edges of the picture, as on screen */
  const faded = async (dst, g) => {
    const [c, x] = sheet();
    for (const im of g.querySelectorAll("image")) if (shown(im, g)) await single(x, im);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "destination-in";
    const fx = Math.min(0.2, 70 * scale / Wc), fy = Math.min(0.2, 60 * scale / Hc);
    const gx = x.createLinearGradient(0, 0, Wc, 0); [[0, 0], [fx, 1], [1 - fx, 1], [1, 0]].forEach(([o, a]) => gx.addColorStop(o, `rgba(0,0,0,${a})`));
    x.fillStyle = gx; x.fillRect(0, 0, Wc, Hc);
    const gy = x.createLinearGradient(0, 0, 0, Hc); [[0, 0], [fy, 1], [1 - fy, 1], [1, 0]].forEach(([o, a]) => gy.addColorStop(o, `rgba(0,0,0,${a})`));
    x.fillStyle = gy; x.fillRect(0, 0, Wc, Hc);
    put(dst, c, opOf(g));
  };
  {
    const [out, ox] = sheet(); ox.save(); ox.setTransform(1, 0, 0, 1, 0, 0); ox.fillStyle = "#fff"; ox.fillRect(0, 0, Wc, Hc); ox.restore();
    if (!exploded) {
      for (const el of $("#gLayers").children) {
        if (!shown(el, src)) continue;
        if (el.tagName === "image") { if (el.hasAttribute("mask")) await single(ox, el); else { ox.globalAlpha = opOf(el); await paintImage(ox, el); ox.globalAlpha = 1; } }
        else if (el.classList.contains("surfg")) await surface(ox, el, 0);
        else if (el.id === "gBack" || el.id === "gGrid") await faded(ox, el);
      }
      isoSheet(ox);
    } else {
      const ghost = await ghostCanvas();
      const mi = document.querySelector("#surfMask image"), sheetMask = mi ? await loadImg(mi.getAttribute("href")) : null;
      for (const grp of $("#gExLayers").children) {
        if (!/^XG_/.test(grp.id) || !shown(grp, src)) continue;
        const ty = +((grp.getAttribute("transform") || "").match(/translate\(0 (-?[\d.]+)\)/) || [0, 0])[1];
        const [c, x] = sheet(ty);
        for (const el of grp.children) {
          if (!shown(el, grp)) continue;
          if (el.tagName === "image" && el.classList.contains("ghost")) x.drawImage(ghost, 0, 0, R.size[0], R.size[1]);
          else if (el.tagName === "image" && (el.getAttribute("mask") || "").indexOf("surfMask") >= 0 && sheetMask) {
            /* cut to the excerpt, as on screen (the grid image is larger than the excerpt) */
            const [c2, x2] = sheet(ty); await paintImage(x2, el);
            x2.save(); x2.globalCompositeOperation = "destination-in"; x2.drawImage(sheetMask, 0, 0, R.size[0], R.size[1]); x2.restore();
            put(x, c2, opOf(el));
          }
          else if (el.tagName === "image") { x.globalAlpha = opOf(el); await paintImage(x, el); x.globalAlpha = 1; }
          else if (el.classList.contains("surfg")) await surface(x, el, ty);
          else if (el.id === "XO_base") {                       // the edges of the base block belong to its sheet, under the sheets above
            x.save(); x.strokeStyle = "#161616"; x.lineWidth = 0.9 * scale / k; x.lineJoin = "round";
            for (const pl of el.querySelectorAll("polyline")) {
              const pts = pl.getAttribute("points").trim().split(/\s+/).map(p => p.split(",").map(Number));
              x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke();
            }
            x.restore();
          }
        }
        put(ox, c, opOf(grp));
      }
    }
    /* the drawing on top: outline, relations, elements, labels; no pictures inside it */
    const c = src.cloneNode(true);
    c.querySelectorAll("image, mask, .hd, title, animate, #XO_base").forEach(x => x.remove());
    c.querySelectorAll("[mask]").forEach(x => x.removeAttribute("mask"));
    c.querySelectorAll("#gOver, #gIso").forEach(x => x.innerHTML = "");
    const style = document.createElementNS(NS, "style");
    style.textContent = `${await interCss()}
      text{font-family:Inter,"Helvetica Neue",Arial,sans-serif} .dim{opacity:.1}
      .outline{fill:none;stroke:#161616;stroke-width:${0.9 * scale}px;stroke-linejoin:round;vector-effect:non-scaling-stroke}
      line.guide{stroke:#c4c4c0;stroke-width:${0.6 * scale}px;stroke-dasharray:${3 * scale} ${5 * scale};vector-effect:non-scaling-stroke}`;
    c.insertBefore(style, c.firstChild);
    c.setAttribute("width", Wc); c.setAttribute("height", Hc); c.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: "image/svg+xml" }));
    try { const top = await loadImg(url); ox.save(); ox.setTransform(1, 0, 0, 1, 0, 0); ox.drawImage(top, 0, 0, Wc, Hc); ox.restore(); }
    finally { URL.revokeObjectURL(url); delete imgCache[url]; }
    return out;
  }
}
async function takeShot() {
  if (!R) return;
  status("Making the picture…");
  try {
    const out = await shotCanvas(2);
    const blob = await new Promise(res => out.toBlob(res, "image/png"));
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `Transitions_${R.id}_${exploded ? "layers" : PER[P].replace("–", "-")}_${SCN}.png`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status("Saved " + a.download);
  } catch (err) { status("The picture could not be made in this browser"); }
}

/* ---------- the two side panels: drag their inner edge to make them wider or narrower ----------
   The widths are CSS variables on <main>, kept in this browser. Double-click an edge for the standard width. */
const PANEL_W = { L: { v: "--lw", std: 256, min: 210, max: 560 }, R: { v: "--rw", std: 300, min: 250, max: 620 } };
function setPanelWidth(side, w, keep) {
  const p = PANEL_W[side], max = Math.min(p.max, Math.round(innerWidth * 0.42));
  w = Math.max(p.min, Math.min(max, Math.round(w)));
  $("main").style.setProperty(p.v, w + "px");
  if (keep) try { localStorage.setItem("atlas:panel:" + side, String(w)); } catch (_) {}
  return w;
}
function wirePanelResize() {
  for (const side of ["L", "R"]) {
    let w0 = null;
    try { w0 = +localStorage.getItem("atlas:panel:" + side) || null; } catch (_) {}
    if (w0) setPanelWidth(side, w0);
    const h = $(side === "L" ? "#rzL" : "#rzR");
    h.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      const sx = ev.clientX, start = $(side === "L" ? "aside.left" : "aside.right").getBoundingClientRect().width;
      h.classList.add("on"); document.body.classList.add("resizing");
      const mv = m => { setPanelWidth(side, start + (side === "L" ? m.clientX - sx : sx - m.clientX)); };
      const up = m => {
        removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
        h.classList.remove("on"); document.body.classList.remove("resizing");
        setPanelWidth(side, start + (side === "L" ? m.clientX - sx : sx - m.clientX), true);
        if (R) render();
      };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
    });
    h.addEventListener("dblclick", () => { setPanelWidth(side, PANEL_W[side].std, true); try { localStorage.removeItem("atlas:panel:" + side); } catch (_) {} if (R) render(); });
  }
}

/* ---------- left panes ---------- */
function showPane(t) {
  $$("#leftTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  $("#paneLib").classList.toggle("hidden", t !== "lib");
  $("#libHead").classList.toggle("hidden", t !== "lib");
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
  sel = null; msel.clear(); trace = null; connect = false; connectFrom = null; riskView = false; reading = false; solo = null; namesMode = null; mapHidden = false;
  hiddenKinds.clear(); filt.type = filt.status = null;
  exploded = false; tempBefore = null;
  $("#canvas").classList.remove("hidden"); $("#canvasEx").classList.add("hidden"); $("#tools").classList.remove("off"); $(".legendWrap").classList.remove("off"); $("#viewCtl").classList.remove("hidden");
  gbif.state = "idle"; gbif.items = []; gbif.live = false; gbif.err = "";
  /* one surface layer to start with: the IUCN ecosystems where the package has them, else the vegetation */
  /* a region opens on the landscape render; the map layers that colour the block are one click away (Clay brings the
     ecosystems back). A package without that render starts on the clay with the ecosystems, as before. */
  SURFACE.forEach(k => LS[k].on = false); LS.base.on = true; LS.towns.on = false;
  const firstSurface = hasLayer("efg") ? "efg" : "landcover";
  if (R.layers.landscape) { LS.base.mode = "landscape"; surfBeforeLandscape = [firstSurface]; }
  else { LS.base.mode = "clay"; LS[firstSurface].on = true; surfBeforeLandscape = null; }
  resetAdvanced();
  for (const k in VAL) delete VAL[k];   // the values of the region shown before must not be read while this one loads

  document.title = "Transitions · " + R.name;
  $("#regionName").textContent = R.name;
  $("#regionMeta").textContent = R.extent || "";
  $("#demoPill").classList.toggle("hidden", !R.demo);
  $("#samplePill").classList.toggle("hidden", !R.sample);
  $("#mDemo").textContent = R.demo ? "Back to my region" : "Open the demo";
  $("#mNew").textContent = R.demo ? "Reset the demo" : "New empty report";
  $("#start").classList.add("hidden");

  SCN = worstScenario();
  loadReport();
  /* a report that has been worked on keeps the scenario it was made with; a new one starts with the worst */
  useScenario(S.entities.length && R.scen[S.scenario] ? S.scenario : worstScenario());
  S.scenario = SCN; lastJSON = JSON.stringify(S);
  TT = P;
  buildLayerImages(); showPane("lib"); renderAll();
  loadValues(() => { render(); inspector(); footer(); toolbar(); });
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
    status(rec ? `${entry.name} was updated. Your work is unchanged.` : `${entry.name} loaded.`);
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

/* ---------- start screen: the regions on a map of Europe ----------
   Every region is drawn to scale (its 100 × 75 km box). Pointing at a region in the list lights it up on the map and the
   other way round; a click on either opens it. The outline is Natural Earth, projected like EPSG:3035 (assets/europe.js). */
const DEMO_AREA = { id: "demo", name: "Pfalz, Germany", bbox: [48.986, 49.6704, 7.4716, 8.8592] };
function euProj(lon, lat) {
  const P = EUROPE.proj, d = Math.PI / 180, s1 = Math.sin(P.lat0 * d), c1 = Math.cos(P.lat0 * d), ph = lat * d, dl = (lon - P.lon0) * d;
  const k = Math.sqrt(2 / (1 + s1 * Math.sin(ph) + c1 * Math.cos(ph) * Math.cos(dl)));
  const x = P.r * k * Math.cos(ph) * Math.sin(dl), y = P.r * k * (c1 * Math.sin(ph) - s1 * Math.cos(ph) * Math.cos(dl));
  return [(x - P.x0) * P.sc, (P.y1 - y) * P.sc];
}
let mapItems = [];
async function drawStartMap(hosted, recs) {
  const box = $("#stMap");
  try { if (!window.EUROPE) await loadScript("assets/europe.js" + (window.ATLAS_V ? "?v=" + window.ATLAS_V : "")); }
  catch (_) { box.classList.add("hidden"); $("#start").classList.remove("withmap"); return; }
  const items = hosted.map(h => ({ id: h.id, name: h.name, bbox: Array.isArray(h.bbox) ? h.bbox : null, kind: "hosted", open: () => openHosted(h.id) }))
    .concat(recs.filter(r => r.meta && Array.isArray(r.meta.bbox) && r.meta.bbox.length === 4).map(r => ({ id: r.id, name: r.name, bbox: r.meta.bbox.map(Number), kind: "local", open: () => openStored(r.id) })))
    .concat([Object.assign({ kind: "demo", open: openDemo }, DEMO_AREA)]);
  /* a list written by an older generator has no coordinates: read them from each region's region.json */
  await Promise.all(items.filter(i => !i.bbox && i.kind === "hosted").map(async i => {
    try { const m = await (await fetch(`regions/${encodeURIComponent(i.id)}/region.json`, { cache: "no-store" })).json(); if (Array.isArray(m.bbox)) i.bbox = m.bbox.map(Number); } catch (_) {}
  }));
  const E = window.EUROPE;
  /* regions outside the map of Europe (Escazú, for example) are in the list only */
  const onMap = b => { const p = euProj((b[2] + b[3]) / 2, (b[0] + b[1]) / 2); return p[0] >= 0 && p[0] <= E.w && p[1] >= 0 && p[1] <= E.h; };
  mapItems = items.filter(i => i.bbox && i.bbox.every(n => isFinite(n)) && onMap(i.bbox));
  const cur = R ? (R.demo ? "demo" : R.id) : null;
  const shapes = mapItems.map((it, k) => {
    const [la0, la1, lo0, lo1] = it.bbox, pts = [[lo0, la0], [lo1, la0], [lo1, la1], [lo0, la1]].map(p => euProj(p[0], p[1]));
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4, right = cx < E.w * 0.72;
    const short = String(it.name).split(",")[0];
    return `<g class="mr ${it.kind} ${it.id === cur ? "cur" : ""}" data-id="${esc(it.id)}" tabindex="-1">
      <circle class="ping" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10"/>
      <polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}"/>
      <circle class="hit" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="26"/>
      <text x="${(cx + (right ? 22 : -22)).toFixed(1)}" y="${(cy + 6).toFixed(1)}" text-anchor="${right ? "start" : "end"}">${esc(it.kind === "demo" ? short + " · demo" : short)}</text></g>`;
  }).join("");
  box.innerHTML = `<svg viewBox="0 0 ${E.w} ${E.h}" role="img" aria-label="Map of Europe with the regions"><path class="eu-grat" d="${E.grat}"/><path class="eu-land" d="${E.land}"/><path class="eu-lake" d="${E.lakes}"/><path class="eu-border" d="${E.borders}"/><g class="eu-regions">${shapes}</g></svg>
`;
  box.classList.remove("hidden"); $("#start").classList.add("withmap");
  $("#stMap svg").addEventListener("mouseleave", () => $$("#stMap .mr.hl, #hosted .st-open.hl, #stored .st-row.hl, #startDemo.hl").forEach(el => el.classList.remove("hl")));
  $$("#stMap .mr").forEach(g => {
    const id = g.dataset.id, it = mapItems.find(i => i.id === id);
    g.onmouseenter = () => mapLight(id, true); g.onmouseleave = () => mapLight(id, false);
    g.onclick = () => it && it.open();
  });
  const rows = [...$$("#hosted .st-open")].map(b => [b, b.dataset.id]).concat([...$$("#stored .st-row")].map(r => [r, r.dataset.id]), [[$("#startDemo"), "demo"]]);
  rows.forEach(([el, id]) => { if (!el || el.dataset.mapWired === id) return; el.dataset.mapWired = id;
    el.addEventListener("mouseenter", () => mapLight(id, true)); el.addEventListener("mouseleave", () => mapLight(id, false));
    el.addEventListener("focus", () => mapLight(id, true)); el.addEventListener("blur", () => mapLight(id, false)); });
}
function mapLight(id, on) {
  if (on) $$("#stMap .mr.hl, #hosted .st-open.hl, #stored .st-row.hl, #startDemo.hl").forEach(el => el.classList.remove("hl"));   // one region lit at a time
  const g = document.querySelector(`#stMap .mr[data-id="${CSS.escape(id)}"]`);
  if (g) { g.classList.toggle("hl", on); if (on) g.parentNode.appendChild(g); }
  $$(`#hosted .st-open[data-id="${CSS.escape(id)}"], #stored .st-row[data-id="${CSS.escape(id)}"]`).forEach(el => el.classList.toggle("hl", on));
  if (id === "demo") $("#startDemo").classList.toggle("hl", on);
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
    const bits = [h.extent_km ? `${h.extent_km[0]} × ${h.extent_km[1]} km` : "", here ? (n ? plural(n, "element") + " in your report" : "on this computer") : ""].filter(Boolean);
    return `<div class="st-row"><button class="st-open" data-id="${esc(h.id)}"><b>${esc(h.name)}</b><span>${esc(bits.join(" · "))}</span></button></div>`;
  }).join("") : "";
  $$("#hosted .st-open").forEach(b => b.onclick = () => openHosted(b.dataset.id));
  recs.splice(0, recs.length, ...recs.filter(r => !hosted.some(h => h.id === r.id && r.hosted)));   // listed above already
  drawStartMap(hosted, recs);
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

/* ---------- intro: the title page, for a moment ---------- */
function intro() {
  const o = $("#intro");
  let gone = false;
  const out = () => { if (gone) return; gone = true; o.classList.add("out"); setTimeout(() => o.remove(), 800); removeEventListener("keydown", out, true); };
  o.addEventListener("pointerdown", out); addEventListener("keydown", out, true);
  setTimeout(out, 1800);
}

/* ---------- start ---------- */
const isTyping = () => { const a = document.activeElement; return !!a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable); };
async function boot() {
  intro();
  wireSlider();
  addEventListener("resize", () => { if (R) { render(); if (exploded) layoutExploded(); } });

  /* header */
  $("#scen").onchange = ev => setScenario(ev.target.value);
  $("#btnUndo").onclick = undo;
  $("#btnSave").onclick = saveFile;
  $("#btnShot").onclick = takeShot;
  $("#fileOpen").onchange = ev => { if (ev.target.files[0]) openFile(ev.target.files[0]); ev.target.value = ""; };
  $("#btnReport").onclick = openReport;
  $("#btnSources").onclick = () => { if (R) openSources(); };
  const closeMenu = () => $("#menu").removeAttribute("open");
  $("#mRegions").onclick = () => { closeMenu(); showStart(); };
  $("#mGuide").onclick = () => { closeMenu(); openGuide(); };
  $("#startGuide").onclick = () => openGuide();
  wireGuide();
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
  const left = $("aside.left");
  left.addEventListener("scroll", () => $("#lhead").classList.toggle("stuck", left.scrollTop > 2), { passive: true });
  wirePanelResize();
  $("#q").oninput = buildLib;

  /* toolbar */
  $("#btnIso").onclick = () => {
    if (!sel || sel.t !== "e") return status("Select an element first");
    trace = trace ? null : "both"; toolbar(); render();
  };
  $("#btnRisk").onclick = () => { riskView = !riskView; toolbar(); buildLegend(); render(); };
  $("#btnRead").onclick = () => setReading(!reading);
  $("#btnCmp").onclick = () => setCompare(!cmpOn);
  $("#btnIsoT").onclick = () => setIso(!isoOn);
  $("#btnSea").onclick = () => setSea(!seaOn);
  $("#btnLoops").onclick = () => setLoops(!loopView);
  wireMode(); watchRibbon();
  $("#btnWide").onclick = () => { const on = $("main").classList.toggle("wide"); $("#btnWide").title = on ? "Show the library" : "Hide the library"; render(); };
  $("#spread").oninput = ev => setSpread(+ev.target.value / 100);

  /* block: drawing a box selects what is inside it; Space + drag (or the middle or right mouse button) moves the view */
  const cv = $("#canvas");
  let spaceDown = false;
  addEventListener("keydown", ev => { if (ev.code === "Space" && !isTyping() && !/BUTTON/.test(document.activeElement.tagName)) { if (!spaceDown) { spaceDown = true; svg.classList.add("panmode"); } ev.preventDefault(); } });
  addEventListener("keyup", ev => { if (ev.code === "Space") { spaceDown = false; svg.classList.remove("panmode"); } });
  cv.addEventListener("contextmenu", ev => ev.preventDefault());
  cv.addEventListener("pointerdown", ev => {
    if (!R) return;
    if (connect) setConnect(false);
    const sx = ev.clientX, sy = ev.clientY;
    let moved = false;
    if (spaceDown || ev.button === 1 || ev.button === 2) {
      const ox = VIEW.x, oy = VIEW.y;
      svg.classList.add("panning");
      const mv = m => { const dx = m.clientX - sx, dy = m.clientY - sy, s = VIEW.w / svg.getBoundingClientRect().width; VIEW.x = ox - dx * s; VIEW.y = oy - dy * s; applyView(); };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); svg.classList.remove("panning"); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
      return;
    }
    if (ev.button) return;
    const a = svgPoint(sx, sy), add = ev.shiftKey || ev.metaKey || ev.ctrlKey;
    let rect = null;
    const mv = m => {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
      moved = true;
      const b = svgPoint(m.clientX, m.clientY);
      if (!rect) rect = mk("rect", { class: "marquee", rx: 3 * U, "stroke-width": 1.2 * U, "stroke-dasharray": `${5 * U} ${4 * U}` }, gOver);
      rect.setAttribute("x", Math.min(a.x, b.x)); rect.setAttribute("y", Math.min(a.y, b.y));
      rect.setAttribute("width", Math.abs(b.x - a.x)); rect.setAttribute("height", Math.abs(b.y - a.y));
    };
    const up = m => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
      if (rect) rect.remove();
      if (!moved) { const t = townAt(m.clientX, m.clientY); if (t) return select({ t: "town", id: t.id }); if (!add) select(null); return; }
      const b = svgPoint(m.clientX, m.clientY), x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
      const inside = S.entities.filter(e => kindShown(e) && e.x >= x0 && e.x <= x1 && e.y >= y0 && e.y <= y1).map(e => e.id);
      const before = !add ? [] : sel && sel.t === "e" ? [sel.id] : sel && sel.t === "m" ? [...msel] : [];
      setMulti([...new Set(before.concat(inside))]);
    };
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
  /* Read: the values of the value sheets under the pointer, for the period and scenario on screen */
  cv.addEventListener("pointermove", ev => { if (reading) showReading(ev); });
  cv.addEventListener("pointerleave", () => { if (reading) $("#readTip").classList.add("hidden"); });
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
    if (!$("#guide").classList.contains("hidden")) return;
    if (!R || !$("#start").classList.contains("hidden")) { if (ev.key === "Escape" && R) $("#start").classList.add("hidden"); return; }
    const typing = isTyping();
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (mod && k === "z") { if (!typing) { ev.preventDefault(); undo(); } return; }
    if (typing) return;
    if (mod && k === "a" && !exploded) { ev.preventDefault(); setMulti(S.entities.filter(kindShown).map(e => e.id)); return; }
    if (ev.key === "Escape") { if (!$("#report").classList.contains("hidden")) return $("#report").classList.add("hidden"); if (reading) return setReading(false); setConnect(false); msel.clear(); select(null); }
    else if (k === "c" && !mod) setConnect(!connect);
    else if (k === "r" && !mod && !exploded && ADV) setReading(!reading);
    else if (ev.key === "1" || ev.key === "2" || ev.key === "3") { togglePlay(false); setPeriod(+ev.key - 1); }
    else if (!exploded && (ev.key === "+" || ev.key === "=")) zoomTo(Z * 1.5);
    else if (!exploded && ev.key === "-") zoomTo(Z / 1.5);
    else if (!exploded && ev.key === "0") { resetView(); render(); }
    else if ((ev.key === "Delete" || ev.key === "Backspace") && sel) { ev.preventDefault(); deleteSelected(); }
  });

  /* Coming back: straight into the region that was open, with the work as it was left. ?r=<id> opens one region, ?demo the demo. */
  const cur = getCurrent(), q = new URLSearchParams(location.search);
  try {
    if (q.get("r")) return await openHosted(q.get("r").toLowerCase());
    if (q.has("demo") || (cur && cur.mode === "demo")) return await openDemo();
    if (cur && cur.id) { const rec = await dbGet(cur.id); if (rec) return rec.hosted ? await openHosted(cur.id, true) : openWorkspace(regionFromRecord(rec)); }
  } catch (_) {}
  showStart();
}
boot();
