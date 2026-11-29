/* Demo field report for the Pfalz block: one simple cascade, plausible but not a finished study.
   One relation is deliberately left without a source, to show how the tool asks for it.
   The demo keeps its own copy of this report, apart from the user's own region. */
window.ATLAS_DEMO = {
 "version": 2,
 "author": "",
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
   "y": -10,
   "states": [
    "present",
    "present",
    "present"
   ],
   "note": "Hotter summers with less rain in the warmest quarter."
  },
  {
   "id": "s1",
   "kind": "species",
   "code": "Fagus sylvatica",
   "label": "European beech",
   "x": 800,
   "y": 30,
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
   "note": "The first tree to suffer in hot, dry summers."
  },
  {
   "id": "e1",
   "kind": "efg",
   "code": "T2.2",
   "label": "Deciduous temperate forests",
   "realm": "T",
   "x": 540,
   "y": 310,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 2,
   "note": "Pfälzerwald: beech, oak and pine on sandstone.",
   "memo": "Example note: compare with the forest condition reports of Rheinland-Pfalz before the session."
  },
  {
   "id": "f1",
   "kind": "flow",
   "label": "Timber",
   "x": 330,
   "y": 640,
   "states": [
    "present",
    "present",
    "declining"
   ]
  },
  {
   "id": "h1",
   "kind": "human",
   "label": "Sawmills",
   "x": 760,
   "y": 760,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 2
  },
  {
   "id": "i1",
   "kind": "intervention",
   "label": "Forest conversion",
   "x": 190,
   "y": 245,
   "states": [
    "absent",
    "new",
    "present"
   ],
   "note": "Bring drought-tolerant oak and other species into the beech stands, so the forest stays forest where beech fails."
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
   "src": ""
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
  }
 ]
};
