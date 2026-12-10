/* ================= GUIDE: what the tool does, page by page, opened from the start screen or the menu ================= */
const GUIDE = [
  { img: "assets/guide/01_block.jpg", t: "A landscape in transition",
    p: ["Every pair works on one block of real terrain, 100 by 75 km, with its climate, vegetation, water and the IUCN ecosystem groups found on it.",
        "On this block you build the network of how the landscape could change: which hazards press on which ecosystems and species, what depends on them, and what an intervention could do. Every link is argued, given its evidence, and set for three periods: 1981–2010, 2041–2070 and 2071–2100, under an IPCC scenario you choose."] },
  { img: "assets/guide/02_screen.jpg", t: "The screen", wide: true,
    p: ["The numbers mark the nine areas of the screen: time and scenario at the top, the library and the layers on the left, the block in the middle, the details of what you select on the right, and the legend below."] },
  { img: "assets/guide/03_connect.jpg", wide: true, t: "Place and connect",
    p: ["Drag ecosystems, species, hazards, human systems, flows and interventions from the library onto the block, where they are in the region.",
        "Hover an element and drag from one of its dots to another element to connect them. Then say what the relation does, how you know it (observed, projected, inferred or proposed) and why."] },
  { img: "assets/guide/04_time.jpg", wide: true, t: "Move through time",
    p: ["The time slider blends the climate maps from one period into the next, and a click on its knob plays through all three; drag the knob to move by hand. Change the IPCC scenario at the top to see a lower or a higher emissions path.",
        "Each element has a state in every period (present, declining, lost, new …) and each relation a strength, so the network itself changes over time."] },
  { img: "assets/guide/05_risk.jpg", wide: true, t: "Read the risk",
    p: ["The risk view colours every element by how much is at stake: the pressure from the threats on it, times the vulnerability you rate. An element also inherits the risk of what it depends on, through “supports” and “supplies”, shown as a dashed ring. Isolate follows one cascade through the network and greys out the rest."] },
  { img: "assets/guide/06_exploded.jpg", wide: true, t: "Take it apart",
    p: ["The exploded view lifts the layers apart: terrain, water, rainfall, temperature, vegetation and ecosystems, with the network on top as lines of flow. The slider on its left sets the distance between them."] },
  { img: "assets/guide/08_advanced.jpg", wide: true, t: "Advanced tools",
    p: ["Choose Advanced under Tools in the top bar for more tools. Read (R) shows, wherever you point on the block, the temperature, rain and summer rain of the period on screen, with the change since 1981–2010. Thresholds, in an element's panel: the limit it can't survive (mean temperature, rain per year or summer rain), with its source. A crossed limit marks the element and counts in Risk as a climate threat.",
        "Compare cuts the block with a line, with a period and scenario on each side, for temperature, summer rain or rain per year. Isotherm draws where the yearly mean is one temperature in each period, and how high that line lies. Sea level, on blocks by the sea, shows the land below a rise you choose. Loops finds the closed chains in your network: reinforcing (R) or balancing (B).",
        "In Layers, Settlements shows the larger towns, and the built-up land if you want it. Click a town for its card: you write what it is known for and how the climate touches it. The 5 km grid can be faded or switched off there too."] },
  { img: "assets/guide/07_report.jpg", wide: true, t: "Write it up",
    p: ["The field report lists everything you have made as tables you can edit, and shows what is still missing: a reason, a source, a state. It ends with a box for your own notes and commentary, prints with the block and the exploded view, and Save keeps the whole report as a file."] }
];
let gdAt = 0;
const gdSrc = src => src + (window.ATLAS_V ? "?v=" + window.ATLAS_V : "");   // a new picture is fetched again after an update
function guidePage(i) {
  gdAt = Math.max(0, Math.min(GUIDE.length - 1, i));
  const g = GUIDE[gdAt], last = gdAt === GUIDE.length - 1;
  $("#gdPage").innerHTML = `<div class="gd-pic ${g.wide ? "wide" : ""}"><img src="${gdSrc(g.img)}" alt=""></div>
    <div class="gd-text"><h2>${esc(g.t)}</h2>${g.p.map(x => `<p>${esc(x)}</p>`).join("")}</div>`;
  $("#gdCount").textContent = `${gdAt + 1} / ${GUIDE.length}`;
  $("#gdDots").innerHTML = GUIDE.map((_, k) => `<button class="${k === gdAt ? "on" : ""}" data-k="${k}" aria-label="Page ${k + 1}"></button>`).join("");
  $$("#gdDots button").forEach(b => b.onclick = () => guidePage(+b.dataset.k));
  $("#gdPrev").disabled = gdAt === 0;
  $("#gdNext").textContent = last ? (R ? "Close" : "Open the demo") : "Next";
  GUIDE.slice(gdAt + 1, gdAt + 2).forEach(n => { const im = new Image(); im.src = gdSrc(n.img); });     // the next picture, ready in time
}
function openGuide(i) {
  $("#guide").classList.remove("hidden");
  guidePage(i || 0);
  try { $("#gdNext").focus({ focusVisible: false }); } catch (_) { $("#gdNext").focus(); }
}
function closeGuide() { $("#guide").classList.add("hidden"); }
function wireGuide() {
  $("#gdClose").onclick = closeGuide;
  $("#gdPrev").onclick = () => guidePage(gdAt - 1);
  $("#gdNext").onclick = () => {
    if (gdAt < GUIDE.length - 1) return guidePage(gdAt + 1);
    closeGuide();
    if (!R) openDemo();
  };
  $("#guide").addEventListener("pointerdown", ev => { if (ev.target.id === "guide") closeGuide(); });
  addEventListener("keydown", ev => {
    if ($("#guide").classList.contains("hidden")) return;
    if (ev.key === "Escape") { ev.stopPropagation(); closeGuide(); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); guidePage(gdAt + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); guidePage(gdAt - 1); }
  }, true);
}
