/* Pfalz demo: example report. */
window.ATLAS_DEMO = {
 "version": 7,
 "author": "",
 "scenario": "SSP3-7.0",
 "custom": {
  "driver": [],
  "human": [
   "Sawmills"
  ],
  "flow": [],
  "intervention": [
   "Forest conversion"
  ]
 },
 "entities": [
  {
   "id": "d1",
   "kind": "driver",
   "label": "Drought",
   "cls": "Resources",
   "regional": true,
   "x": 250,
   "y": -12,
   "states": [
    "present",
    "expanding",
    "expanding"
   ],
   "note": "Hotter summers with less rain in the warmest quarter."
  },
  {
   "id": "s1",
   "kind": "species",
   "code": "Fagus sylvatica",
   "label": "European beech",
   "x": 860,
   "y": 440,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 3,
   "rl": {
    "code": "LC",
    "scope": "global",
    "src": "IUCN Red List (global category)"
   },
   "note": "The first tree to suffer in hot, dry summers.",
   "thr": [
    {
     "v": "ps",
     "op": "below",
     "lim": 220,
     "src": "Illustrative value for this demo, not taken from a study."
    }
   ]
  },
  {
   "id": "e1",
   "kind": "efg",
   "code": "T2.2",
   "label": "Deciduous temperate forests",
   "realm": "T",
   "x": 540,
   "y": 369,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 2,
   "note": "Pfälzerwald: beech, oak and pine on sandstone.",
   "src": "Pfälzerwald biosphere reserve"
  },
  {
   "id": "f1",
   "kind": "flow",
   "label": "Timber",
   "x": 330,
   "y": 770,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "note": "Beech, oak and pine logs from the Pfälzerwald; less beech of good quality as the stands decline."
  },
  {
   "id": "h1",
   "kind": "human",
   "label": "Sawmills",
   "x": 760,
   "y": 915,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 2,
   "note": "Sawmills and wood industry around the Pfälzerwald, working mostly local logs."
  },
  {
   "id": "i1",
   "kind": "intervention",
   "label": "Forest conversion",
   "x": 190,
   "y": 294,
   "states": [
    "absent",
    "new",
    "present"
   ],
   "note": "Bring drought-tolerant oak and other species into the beech stands, so the forest stays forest where beech fails."
  },
  {
   "id": "f2",
   "kind": "flow",
   "label": "Water",
   "x": 1010,
   "y": 250,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "note": "Water held in the forest soil and the sandstone below it: it feeds springs, streams and the groundwater."
  },
  {
   "id": "d2",
   "kind": "driver",
   "label": "Wildfire",
   "cls": "Disturbance regimes",
   "regional": false,
   "x": 420,
   "y": 140,
   "states": [
    "present",
    "expanding",
    "expanding"
   ],
   "note": "Still rare in the Pfälzerwald, but dry litter in hot summers raises the fire danger."
  },
  {
   "id": "d3",
   "kind": "driver",
   "label": "Pests / pathogens",
   "cls": "Biotic interactions",
   "regional": false,
   "x": 1120,
   "y": 520,
   "states": [
    "present",
    "expanding",
    "expanding"
   ],
   "note": "Bark beetles and fungi that attack trees weakened by drought; a threat to beech since the dry years."
  },
  {
   "id": "s2",
   "kind": "species",
   "code": "Quercus petraea",
   "label": "Sessile oak",
   "taxon": "flora",
   "x": 315,
   "y": 579,
   "states": [
    "present",
    "present",
    "expanding"
   ],
   "vuln": 1,
   "rl": {
    "code": "LC",
    "scope": "global",
    "src": "IUCN Red List (global category)"
   },
   "note": "Copes with dry summers better than beech; gains where beech thins out and where it is planted."
  },
  {
   "id": "e2",
   "kind": "efg",
   "code": "T7.1",
   "label": "Annual croplands",
   "realm": "T",
   "x": 1485,
   "y": 507,
   "states": [
    "present",
    "present",
    "present"
   ],
   "vuln": 2,
   "note": "Vegetables and grain in the Rhine plain of the Vorderpfalz."
  },
  {
   "id": "e3",
   "kind": "efg",
   "code": "F1.1",
   "label": "Permanent upland streams",
   "realm": "F",
   "x": 681,
   "y": 519,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 2,
   "note": "Streams fed by springs in the sandstone; their summer flow depends on the water the forest holds."
  },
  {
   "id": "h2",
   "kind": "human",
   "label": "Water supply",
   "x": 1650,
   "y": 120,
   "states": [
    "present",
    "present",
    "present"
   ],
   "vuln": 2,
   "note": "Waterworks and the irrigation of the Vorderpfalz, both pumping groundwater."
  }
 ],
 "relations": [
  {
   "id": "r1",
   "from": "d1",
   "to": "s1",
   "type": "threatens",
   "status": "projected",
   "int": [
    1,
    2,
    3
   ],
   "because": "At the forest's spot the rain of the warmest quarter falls by about a tenth by 2071–2100, while it gets about 4 °C warmer.",
   "src": "Temperature and precipitation layers: CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r2",
   "from": "s1",
   "to": "e1",
   "type": "supports",
   "status": "observed",
   "int": [
    3,
    2,
    2
   ],
   "because": "Beech is one of the main canopy trees of the Pfälzerwald, next to oak and pine.",
   "src": "Pfälzerwald biosphere reserve"
  },
  {
   "id": "r3",
   "from": "d1",
   "to": "e1",
   "type": "threatens",
   "status": "projected",
   "int": [
    0,
    1,
    2
   ],
   "because": "By 2071–2100 the mean annual temperature here reaches the warm end of the range of this forest type (see the climate check).",
   "src": "Temperature layer: CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r4",
   "from": "e1",
   "to": "f1",
   "type": "supplies",
   "status": "observed",
   "int": [
    2,
    2,
    1
   ],
   "because": "The Pfälzerwald is a managed forest: beech, oak and pine are harvested.",
   "src": "Landesforsten Rheinland-Pfalz"
  },
  {
   "id": "r5",
   "from": "f1",
   "to": "h1",
   "type": "supplies",
   "status": "inferred",
   "int": [
    2,
    2,
    1
   ],
   "because": "Less beech of sawing quality reaches the mills when the stands decline.",
   "src": ""
  },
  {
   "id": "r6",
   "from": "i1",
   "to": "e1",
   "type": "mitigates",
   "status": "proposed",
   "int": [
    0,
    1,
    1
   ],
   "because": "A mix of species spreads the risk when one of them fails.",
   "src": ""
  },
  {
   "id": "r7",
   "from": "e1",
   "to": "f2",
   "type": "supplies",
   "status": "inferred",
   "int": [
    2,
    2,
    2
   ],
   "because": "A closed canopy shades the ground and keeps the soil moist through the summer.",
   "src": ""
  },
  {
   "id": "r8",
   "from": "f2",
   "to": "s1",
   "type": "supplies",
   "status": "inferred",
   "int": [
    2,
    2,
    3
   ],
   "because": "Beech needs water in the soil in summer; a dry soil weakens it first.",
   "src": ""
  },
  {
   "id": "r9",
   "from": "h1",
   "to": "e1",
   "type": "threatens",
   "status": "inferred",
   "int": [
    1,
    2,
    2
   ],
   "because": "Demand from the mills keeps the harvest up.",
   "src": ""
  },
  {
   "id": "r10",
   "from": "d1",
   "to": "d3",
   "type": "supports",
   "status": "inferred",
   "int": [
    1,
    2,
    3
   ],
   "because": "Trees weakened by drought defend themselves less well against bark beetles and fungi.",
   "src": ""
  },
  {
   "id": "r11",
   "from": "d3",
   "to": "s1",
   "type": "threatens",
   "status": "inferred",
   "int": [
    0,
    2,
    2
   ],
   "because": "Beetles and fungi finish off beech that dry summers have weakened.",
   "src": ""
  },
  {
   "id": "r12",
   "from": "d1",
   "to": "d2",
   "type": "supports",
   "status": "inferred",
   "int": [
    1,
    2,
    3
   ],
   "because": "Hot, dry summers dry out the litter, so fires start and spread more easily.",
   "src": ""
  },
  {
   "id": "r13",
   "from": "d2",
   "to": "e1",
   "type": "threatens",
   "status": "inferred",
   "int": [
    0,
    1,
    2
   ],
   "because": "A ground fire kills young trees and the thin-barked beech; burnt stands open up and dry out further.",
   "src": ""
  },
  {
   "id": "r14",
   "from": "e1",
   "to": "d2",
   "type": "mitigates",
   "status": "inferred",
   "int": [
    2,
    2,
    1
   ],
   "because": "A closed broadleaf canopy keeps the forest floor shaded and damp, so fire spreads slowly; where the canopy opens, that protection fades.",
   "src": ""
  },
  {
   "id": "r15",
   "from": "i1",
   "to": "s2",
   "type": "supports",
   "status": "proposed",
   "int": [
    0,
    2,
    3
   ],
   "because": "Forest conversion plants and favours sessile oak where beech fails.",
   "src": ""
  },
  {
   "id": "r16",
   "from": "s2",
   "to": "e1",
   "type": "supports",
   "status": "observed",
   "int": [
    1,
    2,
    3
   ],
   "because": "Sessile oak is, after beech, the main broadleaf of the Pfälzerwald, and it copes better with dry summers.",
   "src": "Pfälzerwald biosphere reserve"
  },
  {
   "id": "r17",
   "from": "s1",
   "to": "s2",
   "type": "threatens",
   "status": "inferred",
   "int": [
    2,
    1,
    1
   ],
   "because": "In the shade of beech young oaks barely grow; where beech thins out, oak gets the light it needs.",
   "src": ""
  },
  {
   "id": "r18",
   "from": "f2",
   "to": "e3",
   "type": "supplies",
   "status": "inferred",
   "int": [
    3,
    2,
    2
   ],
   "because": "Springs and the soil water of the forest keep the streams flowing through the summer.",
   "src": ""
  },
  {
   "id": "r19",
   "from": "d1",
   "to": "e3",
   "type": "threatens",
   "status": "projected",
   "int": [
    0,
    1,
    2
   ],
   "because": "Less summer rain and more evaporation lower the summer flow of the forest streams.",
   "src": "Temperature and precipitation layers: CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r20",
   "from": "f2",
   "to": "h2",
   "type": "supplies",
   "status": "inferred",
   "int": [
    2,
    2,
    1
   ],
   "because": "Rain that seeps through the forest soil recharges the sandstone aquifer the waterworks pump from.",
   "src": ""
  },
  {
   "id": "r21",
   "from": "h2",
   "to": "f2",
   "type": "threatens",
   "status": "inferred",
   "int": [
    1,
    1,
    2
   ],
   "because": "In dry years more is pumped, which lowers the groundwater that springs and streams depend on.",
   "src": ""
  },
  {
   "id": "r22",
   "from": "h2",
   "to": "e2",
   "type": "supplies",
   "status": "inferred",
   "int": [
    1,
    2,
    3
   ],
   "because": "Fields in the Rhine plain are irrigated more as the summers get drier.",
   "src": ""
  },
  {
   "id": "r23",
   "from": "e2",
   "to": "f2",
   "type": "threatens",
   "status": "inferred",
   "int": [
    1,
    1,
    2
   ],
   "because": "Irrigation draws on the same groundwater.",
   "src": ""
  },
  {
   "id": "r24",
   "from": "d1",
   "to": "e2",
   "type": "threatens",
   "status": "projected",
   "int": [
    1,
    2,
    2
   ],
   "because": "Less rain in the warmest quarter means more summers in which crops without irrigation run short of water.",
   "src": "Temperature and precipitation layers: CHELSA V2.1, SSP3-7.0"
  }
 ]
};
