/* Transitions Atlas — vocabulary
   Everything students pick from lives in this file. Edit freely.
   EFG names follow the IUCN Global Ecosystem Typology 2.0 (Keith et al. 2020; subset relevant to Europe, names checked against the report);
   check new entries against https://global-ecosystems.org before adding them. */

const SCENARIO = "SSP3-7.0";                // the scenario of a package's unsuffixed climate files
const PER = ["1981–2010", "2041–2070", "2071–2100"];
/* IPCC AR6 scenarios that CHELSA V2.1 provides for the future periods, from mildest to worst. */
const SCENARIOS = [
  { id: "ssp126", label: "SSP1-2.6", name: "low emissions" },
  { id: "ssp370", label: "SSP3-7.0", name: "high emissions" },
  { id: "ssp585", label: "SSP5-8.5", name: "very high emissions" }
];
/* Global mean sea-level rise by 2100 from 1995–2014, median of the IPCC AR6 projections (WG I, chapter 9). */
const SEA_MARKS = [{ scn: "SSP1-2.6", m: 0.44 }, { scn: "SSP3-7.0", m: 0.68 }, { scn: "SSP5-8.5", m: 0.77 }];

/* ---------- kinds of element ---------- */
const SEMINAR = { title: "Transitions", code: "ETS 4 · 2026/7", authors: "Michael Weinstock · Dorian Prattes" };

/* Every element on the block is the same box; colour and icon say what kind it is. */
const KINDS = {
  efg:          { label: "Ecosystems",    one: "Ecosystem functional group", c: "#3b7a47" },
  species:      { label: "Species",       one: "Species",                    c: "#8a5a2b" },
  driver:       { label: "Hazards",       one: "Hazard / driver",            c: "#d9583b" },
  human:        { label: "Human",         one: "Human asset",                c: "#5f6368" },
  flow:         { label: "Flows",         one: "Resource flow",              c: "#2f7fc1" },
  intervention: { label: "Interventions", one: "Intervention",               c: "#b5179e" }
};
/* Icons are drawn on a 24 × 24 grid: leaf, tree and bird, warning sign, house, water drop, a new piece set into the ground.
   A species on the block shows a tree (flora) or a bird (fauna); the library and the toolbar show both together. */
const TREE = `<path d="M12 2.600a4.600 4.600 0 0 1 4.400 3.300 4.300 4.300 0 0 1 1.700 8.100 4.200 4.200 0 0 1-4.300 2.900H10.200a4.200 4.200 0 0 1-4.300-2.900 4.300 4.300 0 0 1 1.700-8.100A4.600 4.600 0 0 1 12 2.600Z" fill="currentColor"/><path d="M12 11v10.200" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><path d="M12 15.200l2.600-2.200M12 13.400l-2.300-1.900" stroke="#fff" stroke-opacity=".55" stroke-width="1.200" stroke-linecap="round"/>`;
const BIRD = `<path d="M3.200 19.500 7.600 13.800C9 10.300 12.200 8.700 15.200 9.600c2.900.900 3.700 4.100 2.200 6.700-1.500 2.500-4.900 3.500-8 2.600Z" fill="currentColor"/><circle cx="16.300" cy="7.300" r="3.100" fill="currentColor"/><path d="M19 6.200l3.200 1.300-3.200 1.200Z" fill="currentColor"/>`;
const ICONS = {
  flora: TREE,
  fauna: BIRD,
  efg: `<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5 19l8.500-8.500" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  species: `<g transform="translate(-1.600 3.400) scale(.66)">${TREE}</g><g transform="translate(8.600 1.800) scale(.66)">${BIRD}</g>`,
  driver: `<path d="M12 4l9 15.500H3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v4.500" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.200" fill="currentColor"/>`,
  human: `<path d="M4 11.500l8-7 8 7V20H4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 20v-5h4v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  flow: `<path d="M12 3.500c-3 4-6 7.300-6 10.800a6 6 0 0 0 12 0c0-3.500-3-6.800-6-10.800Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  intervention: `<path d="M12 3.500l8.500 8.500-8.500 8.500L3.500 12Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 8.500v7M8.500 12h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`
};
const iconSvg = (k, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[k]}</svg>`;
const iconKey = e => e.kind === "species" ? (e.taxon === "flora" ? "flora" : "fauna") : e.kind;

/* The steps of the field report follow the seminar's lectures, one session at a time. */
const SESSIONS = [
  { title: "Ecology: systems, relations and change", task: "Place the ecosystems and species of your block and connect what depends on what." },
  { title: "Climate and the geography of life", task: "Read temperature and rainfall under each ecosystem. Add the climate hazards and what they threaten." },
  { title: "Metabolism: energy, matter and life", task: "Add the flows of water, energy and matter and connect them to what they supply." },
  { title: "The metabolism of civilisation", task: "Add settlements, infrastructure and land use, and the pressures they create." },
  { title: "A changing Earth: climate, migration and novel ecologies", task: "Go through the three periods: what declines, expands, moves or turns into something else?" },
  { title: "From regeneration to generation", task: "Propose interventions and connect them to what they mitigate or support." },
  { title: "Architecture for transition", task: "Justify every relation, name your sources and resolve what is still open." }
];

/* ---------- IUCN Global Ecosystem Typology ---------- */
const REALMS = {
  T:   { name: "Terrestrial",                     c: "#4a7a4a" },
  F:   { name: "Freshwater",                      c: "#2f7fc1" },
  TF:  { name: "Terrestrial–freshwater",          c: "#3c9a8a" },
  MT:  { name: "Marine–terrestrial",              c: "#b08d57" },
  MFT: { name: "Marine–freshwater–terrestrial",   c: "#7d9a55" },
  FM:  { name: "Freshwater–marine",               c: "#4f9bb5" },
  M:   { name: "Marine",                          c: "#1f5f8b" },
  SF:  { name: "Subterranean–freshwater",         c: "#7a6a8a" }
};

const EFG_BIOMES = [
  { code: "T1", realm: "T", name: "Tropical-subtropical forests", groups: [
    ["T1.1", "Tropical/Subtropical lowland rainforests"],
    ["T1.2", "Tropical/Subtropical dry forests and thickets"],
    ["T1.3", "Tropical/Subtropical montane rainforests"],
    ["T1.4", "Tropical heath forests"] ] },
  { code: "T2", realm: "T", name: "Temperate-boreal forests and woodlands", groups: [
    ["T2.1", "Boreal and temperate high montane forests and woodlands"],
    ["T2.2", "Deciduous temperate forests"],
    ["T2.3", "Oceanic cool temperate rainforests"],
    ["T2.4", "Warm temperate laurophyll forests"],
    ["T2.5", "Temperate pyric humid forests"],
    ["T2.6", "Temperate pyric sclerophyll forests and woodlands"] ] },
  { code: "T3", realm: "T", name: "Shrublands and shrubby woodlands", groups: [
    ["T3.1", "Seasonally dry tropical shrublands"],
    ["T3.2", "Seasonally dry temperate heath and shrublands"],
    ["T3.3", "Cool temperate heathlands"],
    ["T3.4", "Young rocky pavements, lava flows and screes"] ] },
  { code: "T4", realm: "T", name: "Savannas and grasslands", groups: [
    ["T4.1", "Trophic savannas"],
    ["T4.2", "Pyric tussock savannas"],
    ["T4.3", "Hummock savannas"],
    ["T4.4", "Temperate woodlands"],
    ["T4.5", "Temperate subhumid grasslands"] ] },
  { code: "T5", realm: "T", name: "Deserts and semi-deserts", groups: [
    ["T5.1", "Semi-desert steppe"],
    ["T5.2", "Succulent or Thorny deserts and semi-deserts"],
    ["T5.3", "Sclerophyll hot deserts and semi-deserts"],
    ["T5.4", "Cool deserts and semi-deserts"],
    ["T5.5", "Hyper-arid deserts"] ] },
  { code: "T6", realm: "T", name: "Polar/alpine (cryogenic)", groups: [
    ["T6.1", "Ice sheets, glaciers and perennial snowfields"],
    ["T6.2", "Polar/alpine cliffs, screes, outcrops and lava flows"],
    ["T6.3", "Polar tundra and deserts"],
    ["T6.4", "Temperate alpine grasslands and shrublands"],
    ["T6.5", "Tropical alpine grasslands and herbfields"] ] },
  { code: "T7", realm: "T", name: "Intensive land-use", groups: [
    ["T7.1", "Annual croplands"],
    ["T7.2", "Sown pastures and fields"],
    ["T7.3", "Plantations"],
    ["T7.4", "Urban and industrial ecosystems"],
    ["T7.5", "Derived semi-natural pastures and old fields"] ] },
  { code: "F1", realm: "F", name: "Rivers and streams", groups: [
    ["F1.1", "Permanent upland streams"],
    ["F1.2", "Permanent lowland rivers"],
    ["F1.3", "Freeze-thaw rivers and streams"],
    ["F1.4", "Seasonal upland streams"],
    ["F1.5", "Seasonal lowland rivers"],
    ["F1.6", "Episodic arid rivers"],
    ["F1.7", "Large lowland rivers"] ] },
  { code: "F2", realm: "F", name: "Lakes", groups: [
    ["F2.1", "Large permanent freshwater lakes"],
    ["F2.2", "Small permanent freshwater lakes"],
    ["F2.3", "Seasonal freshwater lakes"],
    ["F2.4", "Freeze-thaw freshwater lakes"],
    ["F2.5", "Ephemeral freshwater lakes"],
    ["F2.6", "Permanent salt and soda lakes"],
    ["F2.7", "Ephemeral salt lakes"],
    ["F2.8", "Artesian springs and oases"],
    ["F2.9", "Geothermal pools and wetlands"],
    ["F2.10", "Subglacial lakes"] ] },
  { code: "F3", realm: "F", name: "Artificial wetlands", groups: [
    ["F3.1", "Large reservoirs"],
    ["F3.2", "Constructed lacustrine wetlands"],
    ["F3.3", "Rice paddies"],
    ["F3.4", "Freshwater aquafarms"],
    ["F3.5", "Canals, ditches and drains"] ] },
  { code: "TF1", realm: "TF", name: "Palustrine wetlands", groups: [
    ["TF1.1", "Tropical flooded forests and peat forests"],
    ["TF1.2", "Subtropical/temperate forested wetlands"],
    ["TF1.3", "Permanent marshes"],
    ["TF1.4", "Seasonal floodplain marshes"],
    ["TF1.5", "Episodic arid floodplains"],
    ["TF1.6", "Boreal, temperate and montane peat bogs"],
    ["TF1.7", "Boreal and temperate fens"] ] },
  { code: "SF1", realm: "SF", name: "Subterranean freshwaters", groups: [
    ["SF1.1", "Underground streams and pools"],
    ["SF1.2", "Groundwater ecosystems"] ] },
  { code: "MT1", realm: "MT", name: "Shorelines", groups: [
    ["MT1.1", "Rocky shorelines"],
    ["MT1.2", "Muddy shorelines"],
    ["MT1.3", "Sandy shorelines"],
    ["MT1.4", "Boulder and cobble shores"] ] },
  { code: "MT2", realm: "MT", name: "Supralittoral coastal", groups: [
    ["MT2.1", "Coastal shrublands and grasslands"],
    ["MT2.2", "Large seabird and pinniped colonies"] ] },
  { code: "MT3", realm: "MT", name: "Anthropogenic shorelines", groups: [
    ["MT3.1", "Artificial shorelines"] ] },
  { code: "MFT1", realm: "MFT", name: "Brackish tidal", groups: [
    ["MFT1.1", "Coastal river deltas"],
    ["MFT1.2", "Intertidal forests and shrublands"],
    ["MFT1.3", "Coastal saltmarshes and reedbeds"] ] },
  { code: "FM1", realm: "FM", name: "Semi-confined transitional waters", groups: [
    ["FM1.1", "Deepwater coastal inlets"],
    ["FM1.2", "Permanently open riverine estuaries and bays"],
    ["FM1.3", "Intermittently closed and open lakes and lagoons"] ] },
  { code: "M1", realm: "M", name: "Marine shelf", groups: [
    ["M1.1", "Seagrass meadows"],
    ["M1.2", "Kelp forests"],
    ["M1.3", "Photic coral reefs"],
    ["M1.4", "Shellfish beds and reefs"],
    ["M1.5", "Photo-limited marine animal forests"],
    ["M1.6", "Subtidal rocky reefs"],
    ["M1.7", "Subtidal sand beds"],
    ["M1.8", "Subtidal mud plains"],
    ["M1.9", "Upwelling zones"],
    ["M1.10", "Rhodolith/Maërl beds"] ] }
];
const EFGS = {}, BIOME_NAME = {};
for (const b of EFG_BIOMES) { BIOME_NAME[b.code] = b.name; for (const g of b.groups) EFGS[g[0]] = { name: g[1], realm: b.realm, biome: b.code }; }
/* A code from a region package, named as the typology names it: the package may come from an older generator. */
const efgName = (code, fallback) => (EFGS[code] && EFGS[code].name) || (BIOME_NAME[code] ? BIOME_NAME[code] + " (biome)" : fallback || code);
const biomeOf = code => { const b = EFGS[code] ? EFGS[code].biome : BIOME_NAME[code] ? code : null; return b ? { code: b, name: BIOME_NAME[b] } : null; };

/* ---------- hazards and drivers, grouped by the five IUCN driver classes ----------
   regional: true = a climate signal no single intervention can reduce. */
const DRIVER_CLASSES = [
  { name: "Ambient environment", items: [
    { label: "Heat stress", regional: true }, { label: "Shifting seasons", regional: true }, { label: "Late frost", regional: true } ] },
  { name: "Resources", items: [
    { label: "Drought", regional: true }, { label: "Low water" }, { label: "Nutrient load" } ] },
  { name: "Disturbance regimes", items: [
    { label: "Flood" }, { label: "Wildfire" }, { label: "Storm / windthrow" } ] },
  { name: "Biotic interactions", items: [
    { label: "Invasive species" }, { label: "Pests / pathogens" } ] },
  { name: "Human activity", items: [
    { label: "Land-use change" }, { label: "Fragmentation" }, { label: "Water abstraction" }, { label: "Pollution" }, { label: "Urban expansion" } ] }
];

const HUMAN_ASSETS = ["Settlement", "Road / rail", "Farmland", "Water supply", "Industry", "Energy plant", "Quarry / extraction", "Tourism"];
const FLOWS = ["Water", "Food", "Timber", "Energy", "Material", "People", "Waste / nutrients"];
const INTERVENTIONS = ["New intervention", "Wildlife corridor", "Retention landscape", "Floodplain reconnection", "Urban shading / greening", "Agroforestry belt", "Settlement retreat"];

/* Shown when GBIF can't be reached. Threat status is left for the student to set. */
const SAMPLE_SPECIES = [
  ["Lynx lynx", "Eurasian lynx", "fauna"], ["Felis silvestris", "European wildcat", "fauna"], ["Castor fiber", "Eurasian beaver", "fauna"],
  ["Ciconia ciconia", "White stork", "fauna"], ["Fagus sylvatica", "European beech", "flora"], ["Quercus petraea", "Sessile oak", "flora"],
  ["Lucanus cervus", "Stag beetle", "fauna"], ["Bombina variegata", "Yellow-bellied toad", "fauna"]
];

/* Groups offered in the GBIF query, with their keys in the GBIF backbone taxonomy
   (checked against api.gbif.org on 29 Nov 2026; look a key up at gbif.org/species/KEY). */
const GBIF_GROUPS = [
  { label: "Mammals", keys: [359], taxon: "fauna" },
  { label: "Birds", keys: [212], taxon: "fauna" },
  { label: "Amphibians", keys: [131], taxon: "fauna" },
  { label: "Reptiles", keys: [11592253, 11418114], taxon: "fauna" },      // Squamata, Testudines
  { label: "Insects", keys: [216], taxon: "fauna" },
  { label: "Vascular plants", keys: [7707728], taxon: "flora" },
  { label: "Fungi", keys: [5], taxon: "flora" }                           // not plants, but sessile: drawn with the tree
];
/* Flora or fauna for a species placed before the distinction existed. */
const FLORA_WORDS = /\b(oak|beech|pine|spruce|fir|larch|yew|birch|alder|willow|poplar|aspen|ash|elm|lime|linden|maple|hornbeam|chestnut|walnut|hazel|holly|ivy|juniper|heather|heath|broom|gorse|grass|sedge|rush|reed|fern|moss|lichen|orchid|lily|rose|thistle|clover|daisy|poppy|violet|wort|weed|flower|tree|shrub|mushroom|fungus|bolete|cap|cypress|olive|oleander|myrtle|carob|cork|vine|thyme|rosemary|lavender|sage)s?\b/i;

/* ---------- relations ---------- */
const REL_TYPES = {
  supports:    { c: "#4b4b4b", label: "supports" },
  supplies:    { c: "#2f7fc1", label: "supplies" },
  threatens:   { c: "#d9583b", label: "threatens" },
  moves:       { c: "#2e8b57", label: "moves to" },
  transitions: { c: "#6a4fb3", label: "transitions to" },
  mitigates:   { c: "#b5179e", label: "mitigates" }
};

/* Evidence status. needsSource: the tool asks where the data comes from. */
const STATUS = {
  observed:  { label: "Observed",  dash: "",          needsSource: true,  hint: "Measured or documented today. Say where it is documented." },
  projected: { label: "Projected", dash: "10 5",      needsSource: true,  hint: "Follows from a climate-model projection. Name the dataset." },
  inferred:  { label: "Inferred",  dash: "1.5 5",     needsSource: false, hint: "Your own reasoning from the evidence. Explain it." },
  proposed:  { label: "Proposed",  dash: "12 4 2 4",  needsSource: false, hint: "Part of your intervention. Explain how it would work." }
};

const STATES = ["present", "absent", "new", "expanding", "declining", "lost"];
const INTENSITY = ["off", "low", "medium", "high"];
const LEVELS = ["none", "low", "medium", "high"];
const LEVEL_COLORS = ["#b9b9b9", "#e6b422", "#ee8a2f", "#d9432b"];

/* ---------- IUCN Red List categories ---------- */
const RED_LIST = {
  NE: { name: "Not evaluated",         bg: "#ffffff", fg: "#555555" },
  DD: { name: "Data deficient",        bg: "#d1d1c6", fg: "#333333" },
  LC: { name: "Least concern",         bg: "#60c659", fg: "#12350f" },
  NT: { name: "Near threatened",       bg: "#cce226", fg: "#3a4200" },
  VU: { name: "Vulnerable",            bg: "#f9e814", fg: "#4a4300" },
  EN: { name: "Endangered",            bg: "#fc7f3f", fg: "#4a1a00" },
  CR: { name: "Critically endangered", bg: "#d81e05", fg: "#ffffff" },
  EW: { name: "Extinct in the wild",   bg: "#542344", fg: "#ffffff" },
  EX: { name: "Extinct",               bg: "#000000", fg: "#ffffff" }
};
const RL_SCOPES = { global: "Global (IUCN Red List)", regional: "Regional or national red list", own: "Own assessment" };

/* ---------- climate check ----------
   Rough teaching defaults (mean annual temperature in °C, annual precipitation in mm).
   The IUCN typology publishes no numeric ranges: replace these with sourced values. */
const CLIMATE_RANGE = {
  "T2.1": { t: [-2, 8],  p: [600, 2000] },
  "T2.2": { t: [4, 13],  p: [450, 1500] },
  "T2.6": { t: [12, 20], p: [300, 900] },
  "T4.5": { t: [6, 17],  p: [300, 700] }
};
/* Streams: below this summer rainfall (mm) permanent flow is in doubt. */
const SUMMER_WATER = { "F1.1": { min: 170, to: "F1.4" } };
