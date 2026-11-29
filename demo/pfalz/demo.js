/* Demo field report for the Pfalz block: an example network, plausible but not a finished study.
   A few relations are deliberately left without a justification or a source, to show how the tool asks for them.
   The demo keeps its own copy of this report, apart from the user's own region. */
window.ATLAS_DEMO = {
 "author": "",
 "custom": {
  "driver": [],
  "human": [
   "Rhine shipping",
   "Chemical industry, Ludwigshafen"
  ],
  "flow": [],
  "intervention": [
   "Forest conversion to mixed stands"
  ]
 },
 "entities": [
  {
   "id": "e1",
   "kind": "efg",
   "code": "T2.2",
   "label": "Deciduous temperate forests",
   "realm": "T",
   "x": 520,
   "y": 318,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 2,
   "note": "Pfälzerwald: beech, oak and pine on sandstone. Hotter, drier summers weaken the beech first.",
   "memo": "Example note: compare with the forest condition reports of Rheinland-Pfalz before the session."
  },
  {
   "id": "e8",
   "kind": "efg",
   "code": "F1.1",
   "label": "Permanent upland streams",
   "realm": "F",
   "x": 792,
   "y": 338,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 3,
   "note": "Headwaters of the Speyerbach. Summer flow drops as summer rain falls."
  },
  {
   "id": "e5",
   "kind": "efg",
   "code": "T7.3",
   "label": "Plantations",
   "realm": "T",
   "x": 872,
   "y": 418,
   "states": [
    "present",
    "present",
    "expanding"
   ],
   "note": "Vineyards along the Haardt edge; they can move upslope as it warms."
  },
  {
   "id": "e2",
   "kind": "efg",
   "code": "T2.2",
   "label": "Deciduous temperate forests",
   "realm": "T",
   "x": 690,
   "y": 528,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 2,
   "note": "Bienwald, a lowland forest in the Rhine plain: the warmest forest site in the block."
  },
  {
   "id": "e6",
   "kind": "efg",
   "code": "T7.1",
   "label": "Annual croplands",
   "realm": "T",
   "x": 1168,
   "y": 368,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 2,
   "note": "Vegetable growing in the Vorderpfalz, irrigated in summer."
  },
  {
   "id": "e7",
   "kind": "efg",
   "code": "T7.4",
   "label": "Urban and industrial ecosystems",
   "realm": "T",
   "x": 1420,
   "y": 352,
   "states": [
    "present",
    "expanding",
    "expanding"
   ],
   "vuln": 2,
   "note": "Ludwigshafen and Mannheim: dense, sealed, and warming faster than the land around."
  },
  {
   "id": "e3",
   "kind": "efg",
   "code": "F1.7",
   "label": "Large lowland rivers",
   "realm": "F",
   "x": 1299,
   "y": 429,
   "states": [
    "present",
    "present",
    "present"
   ]
  },
  {
   "id": "e4",
   "kind": "efg",
   "code": "TF1.2",
   "label": "Subtropical-temperate forested wetlands",
   "realm": "TF",
   "x": 1005,
   "y": 505,
   "states": [
    "present",
    "declining",
    "declining"
   ],
   "vuln": 3,
   "note": "Floodplain forest of the Rhine near Hördt. Behind the dikes it is flooded less and less."
  },
  {
   "id": "s1",
   "kind": "species",
   "code": "Lynx lynx",
   "label": "Eurasian lynx",
   "x": 330,
   "y": 150,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 3,
   "rl": {
    "code": "LC",
    "scope": "global",
    "src": "IUCN Red List (global category)"
   },
   "note": "A small reintroduced population that needs large, connected forest.",
   "src": "LIFE Luchs Pfälzerwald"
  },
  {
   "id": "s2",
   "kind": "species",
   "code": "Fagus sylvatica",
   "label": "European beech",
   "x": 760,
   "y": 80,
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
   "note": "Sensitive to summer drought."
  },
  {
   "id": "s3",
   "kind": "species",
   "code": "Castor fiber",
   "label": "Eurasian beaver",
   "x": 1235,
   "y": 705,
   "states": [
    "present",
    "expanding",
    "expanding"
   ],
   "vuln": 1,
   "rl": {
    "code": "LC",
    "scope": "global",
    "src": "IUCN Red List (global category)"
   },
   "note": "Spreading along the side channels of the Rhine."
  },
  {
   "id": "s4",
   "kind": "species",
   "code": "Cricetus cricetus",
   "label": "Common hamster",
   "x": 1150,
   "y": 188,
   "states": [
    "present",
    "declining",
    "lost"
   ],
   "vuln": 3,
   "rl": {
    "code": "CR",
    "scope": "global",
    "src": "IUCN Red List (global category)"
   },
   "note": "Lives in open croplands on deep soils; declining across western Europe."
  },
  {
   "id": "d1",
   "kind": "driver",
   "label": "Heat stress",
   "cls": "Ambient environment",
   "regional": true,
   "x": 1080,
   "y": 30,
   "states": [
    "present",
    "present",
    "present"
   ]
  },
  {
   "id": "d2",
   "kind": "driver",
   "label": "Drought",
   "cls": "Resources",
   "regional": true,
   "x": 450,
   "y": 20,
   "states": [
    "present",
    "present",
    "present"
   ]
  },
  {
   "id": "d3",
   "kind": "driver",
   "label": "Fragmentation",
   "cls": "Human activity",
   "x": 300,
   "y": 640,
   "states": [
    "present",
    "present",
    "present"
   ],
   "note": "Main roads cut through the forest."
  },
  {
   "id": "d4",
   "kind": "driver",
   "label": "Low water",
   "cls": "Resources",
   "x": 1650,
   "y": 640,
   "states": [
    "present",
    "present",
    "present"
   ],
   "note": "Low flow in the Rhine in dry summers."
  },
  {
   "id": "d5",
   "kind": "driver",
   "label": "Pests / pathogens",
   "cls": "Biotic interactions",
   "x": 150,
   "y": 292,
   "states": [
    "present",
    "present",
    "present"
   ]
  },
  {
   "id": "h1",
   "kind": "human",
   "label": "Rhine shipping",
   "x": 1640,
   "y": 770,
   "states": [
    "present",
    "present",
    "declining"
   ],
   "vuln": 2
  },
  {
   "id": "h2",
   "kind": "human",
   "label": "Chemical industry, Ludwigshafen",
   "x": 1640,
   "y": 268,
   "states": [
    "present",
    "present",
    "present"
   ],
   "vuln": 2
  },
  {
   "id": "f1",
   "kind": "flow",
   "label": "Water",
   "x": 905,
   "y": 690,
   "states": [
    "present",
    "present",
    "present"
   ]
  },
  {
   "id": "f2",
   "kind": "flow",
   "label": "Timber",
   "x": 130,
   "y": 520,
   "states": [
    "present",
    "present",
    "declining"
   ]
  },
  {
   "id": "i1",
   "kind": "intervention",
   "label": "Wildlife corridor",
   "x": 560,
   "y": 735,
   "states": [
    "absent",
    "new",
    "present"
   ],
   "note": "Green bridges across the main roads through the Pfälzerwald."
  },
  {
   "id": "i2",
   "kind": "intervention",
   "label": "Floodplain reconnection",
   "x": 820,
   "y": 800,
   "states": [
    "absent",
    "new",
    "present"
   ],
   "note": "Set the dike back near Hördt so the river can flood the forest again."
  },
  {
   "id": "i3",
   "kind": "intervention",
   "label": "Forest conversion to mixed stands",
   "x": 150,
   "y": 40,
   "states": [
    "absent",
    "new",
    "present"
   ],
   "note": "Bring drought-tolerant oak and other species into the beech stands."
  }
 ],
 "relations": [
  {
   "id": "r1",
   "from": "d1",
   "to": "e2",
   "type": "threatens",
   "status": "projected",
   "int": [
    0,
    1,
    2
   ],
   "because": "Mean annual temperature at this spot leaves the range this forest type is known from (see the climate check).",
   "src": "Temperature layer: CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r2",
   "from": "d2",
   "to": "s2",
   "type": "threatens",
   "status": "observed",
   "int": [
    1,
    2,
    3
   ],
   "because": "Beech crowns died back widely after the dry summers of 2018 to 2020.",
   "src": ""
  },
  {
   "id": "r3",
   "from": "s2",
   "to": "e1",
   "type": "supports",
   "status": "observed",
   "int": [
    3,
    2,
    2
   ],
   "because": "Beech is one of the main canopy trees of this forest.",
   "src": ""
  },
  {
   "id": "r4",
   "from": "e1",
   "to": "s1",
   "type": "supports",
   "status": "observed",
   "int": [
    2,
    2,
    1
   ],
   "because": "Lynx need large connected forest; animals were released here from 2016 to 2020.",
   "src": "LIFE Luchs Pfälzerwald"
  },
  {
   "id": "r5",
   "from": "d3",
   "to": "s1",
   "type": "threatens",
   "status": "inferred",
   "int": [
    2,
    2,
    2
   ],
   "because": "Roads divide the forest, and traffic is a main cause of death in small lynx populations.",
   "src": ""
  },
  {
   "id": "r6",
   "from": "i1",
   "to": "d3",
   "type": "mitigates",
   "status": "proposed",
   "int": [
    0,
    2,
    2
   ],
   "because": "Green bridges let animals cross the roads and reconnect the forest.",
   "src": ""
  },
  {
   "id": "r7",
   "from": "e1",
   "to": "e8",
   "type": "supplies",
   "status": "observed",
   "int": [
    2,
    2,
    1
   ],
   "because": "The forested sandstone catchments feed the headwater streams.",
   "src": "Hydrology layer"
  },
  {
   "id": "r8",
   "from": "d2",
   "to": "e8",
   "type": "threatens",
   "status": "projected",
   "int": [
    1,
    2,
    2
   ],
   "because": "Rain in the warmest quarter falls by about a tenth by 2071–2100.",
   "src": "Precipitation layer (summer): CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r9",
   "from": "e8",
   "to": "e3",
   "type": "supplies",
   "status": "observed",
   "int": [
    1,
    1,
    1
   ],
   "because": "The Speyerbach drains east into the Rhine.",
   "src": "Hydrology layer (OpenStreetMap)"
  },
  {
   "id": "r10",
   "from": "e3",
   "to": "f1",
   "type": "supplies",
   "status": "observed",
   "int": [
    3,
    3,
    2
   ],
   "because": "The river and the groundwater it feeds supply the plain.",
   "src": ""
  },
  {
   "id": "r11",
   "from": "f1",
   "to": "e6",
   "type": "supplies",
   "status": "observed",
   "int": [
    2,
    3,
    3
   ],
   "because": "Vegetable growing here depends on irrigation in summer.",
   "src": ""
  },
  {
   "id": "r12",
   "from": "d4",
   "to": "h1",
   "type": "threatens",
   "status": "observed",
   "int": [
    1,
    2,
    3
   ],
   "because": "At low water in 2018 and 2022 ships could carry only part of their load.",
   "src": ""
  },
  {
   "id": "r13",
   "from": "h1",
   "to": "h2",
   "type": "supplies",
   "status": "observed",
   "int": [
    3,
    3,
    2
   ],
   "because": "Much of the raw material for the chemical site arrives by ship.",
   "src": ""
  },
  {
   "id": "r14",
   "from": "d1",
   "to": "e7",
   "type": "threatens",
   "status": "projected",
   "int": [
    1,
    2,
    3
   ],
   "because": "More hot days in the densely built Rhine plain.",
   "src": "Temperature layer: CHELSA V2.1, SSP3-7.0"
  },
  {
   "id": "r15",
   "from": "e3",
   "to": "e4",
   "type": "supplies",
   "status": "observed",
   "int": [
    2,
    1,
    1
   ],
   "because": "Regular flooding keeps the floodplain forest wet.",
   "src": "Hydrology layer"
  },
  {
   "id": "r16",
   "from": "i2",
   "to": "e4",
   "type": "supports",
   "status": "proposed",
   "int": [
    0,
    2,
    2
   ],
   "because": "With the dike set back, the river floods the forest again.",
   "src": ""
  },
  {
   "id": "r17",
   "from": "e4",
   "to": "s3",
   "type": "supports",
   "status": "observed",
   "int": [
    2,
    2,
    2
   ],
   "because": "Beavers live along the side channels and backwaters.",
   "src": ""
  },
  {
   "id": "r18",
   "from": "e6",
   "to": "s4",
   "type": "supports",
   "status": "inferred",
   "int": [
    1,
    1,
    0
   ],
   "because": "",
   "src": ""
  },
  {
   "id": "r19",
   "from": "d5",
   "to": "e1",
   "type": "threatens",
   "status": "inferred",
   "int": [
    1,
    2,
    2
   ],
   "because": "Drought-stressed trees are attacked more easily by bark beetles and fungi.",
   "src": ""
  },
  {
   "id": "r20",
   "from": "i3",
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
   "id": "r21",
   "from": "e1",
   "to": "f2",
   "type": "supplies",
   "status": "observed",
   "int": [
    2,
    2,
    1
   ],
   "because": "The forest is managed for timber.",
   "src": ""
  },
  {
   "id": "r22",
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
  }
 ]
};
