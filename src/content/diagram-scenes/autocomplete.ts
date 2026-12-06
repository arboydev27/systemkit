// The autocomplete chapter's lesson diagrams as data: the 3D view builds its scenes from them (src/lib/spatial-scenes.ts).
type Kind = 'client' | 'api' | 'index' | 'list' | 'stream' | 'trie' | 'cache' | 'worker' | 'policy' | 'storage' | 'router' | 'metric';
type Node = { x:number; y:number; w:number; title:string; detail:string; kind:Kind };
type Edge = { points:[number,number][] };
type Scene = { title:string; description:string; note:string; nodes:Node[]; edges:Edge[] };
const scenes: Record<string, Scene> = {
  "autocomplete-scope": {
    "title": "A prefix must keep its context",
    "description": "The current input and locale reach the suggestion service; late responses for older input are discarded.",
    "note": "Only suggestions for the latest input should appear.",
    "nodes": [
      {
        "x": 35,
        "y": 184,
        "w": 175,
        "title": "Typing client",
        "detail": "latest input",
        "kind": "client"
      },
      {
        "x": 292,
        "y": 184,
        "w": 190,
        "title": "Query API",
        "detail": "prefix + locale",
        "kind": "api"
      },
      {
        "x": 566,
        "y": 184,
        "w": 190,
        "title": "Ranked index",
        "detail": "public candidates",
        "kind": "index"
      },
      {
        "x": 798,
        "y": 184,
        "w": 170,
        "title": "Suggestion list",
        "detail": "five safe results",
        "kind": "list"
      }
    ],
    "edges": [
      {
        "points": [
          [
            210,
            221
          ],
          [
            292,
            221
          ]
        ]
      },
      {
        "points": [
          [
            482,
            221
          ],
          [
            566,
            221
          ]
        ]
      },
      {
        "points": [
          [
            756,
            221
          ],
          [
            798,
            221
          ]
        ]
      }
    ]
  },
  "autocomplete-traffic": {
    "title": "One search, several reads",
    "description": "Suggestion reads happen during typing; a completed-search event is a separate signal for ranking.",
    "note": "Count prefix reads and submitted searches separately.",
    "nodes": [
      {
        "x": 35,
        "y": 180,
        "w": 170,
        "title": "Typing client",
        "detail": "four requests",
        "kind": "client"
      },
      {
        "x": 300,
        "y": 105,
        "w": 205,
        "title": "Suggestion API",
        "detail": "read-heavy path",
        "kind": "api"
      },
      {
        "x": 300,
        "y": 295,
        "w": 205,
        "title": "Submit search",
        "detail": "one completion",
        "kind": "client"
      },
      {
        "x": 660,
        "y": 105,
        "w": 220,
        "title": "Serving index",
        "detail": "fast prefix reads",
        "kind": "index"
      },
      {
        "x": 660,
        "y": 295,
        "w": 220,
        "title": "Event log",
        "detail": "ranking signal",
        "kind": "stream"
      }
    ],
    "edges": [
      {
        "points": [
          [
            205,
            200
          ],
          [
            252,
            200
          ],
          [
            252,
            142
          ],
          [
            300,
            142
          ]
        ]
      },
      {
        "points": [
          [
            205,
            234
          ],
          [
            252,
            234
          ],
          [
            252,
            332
          ],
          [
            300,
            332
          ]
        ]
      },
      {
        "points": [
          [
            505,
            142
          ],
          [
            660,
            142
          ]
        ]
      },
      {
        "points": [
          [
            505,
            332
          ],
          [
            660,
            332
          ]
        ]
      }
    ]
  },
  "autocomplete-prefix": {
    "title": "Lookup is not top-K selection",
    "description": "A trie path locates a prefix; stored top-K candidates avoid scanning a broad subtree on every request.",
    "note": "Precomputed candidates save reads at a memory cost.",
    "nodes": [
      {
        "x": 35,
        "y": 180,
        "w": 160,
        "title": "Input: ca",
        "detail": "two characters",
        "kind": "client"
      },
      {
        "x": 268,
        "y": 180,
        "w": 160,
        "title": "Prefix node",
        "detail": "trie path O(p)",
        "kind": "trie"
      },
      {
        "x": 535,
        "y": 180,
        "w": 195,
        "title": "Top-K cache",
        "detail": "bounded candidates",
        "kind": "cache"
      },
      {
        "x": 795,
        "y": 180,
        "w": 170,
        "title": "Results",
        "detail": "ranked matches",
        "kind": "list"
      },
      {
        "x": 535,
        "y": 310,
        "w": 195,
        "title": "Descendants",
        "detail": "costly to scan",
        "kind": "trie"
      }
    ],
    "edges": [
      {
        "points": [
          [
            195,
            217
          ],
          [
            268,
            217
          ]
        ]
      },
      {
        "points": [
          [
            428,
            217
          ],
          [
            535,
            217
          ]
        ]
      },
      {
        "points": [
          [
            730,
            217
          ],
          [
            795,
            217
          ]
        ]
      },
      {
        "points": [
          [
            632,
            310
          ],
          [
            632,
            254
          ]
        ]
      }
    ]
  },
  "autocomplete-rank": {
    "title": "Rank, filter, then take five",
    "description": "Scores order a larger candidate pool; policy removal happens before the final visible top five.",
    "note": "Exactly five cached candidates may leave fewer than five after filtering.",
    "nodes": [
      {
        "x": 30,
        "y": 180,
        "w": 190,
        "title": "Count windows",
        "detail": "historical + recent",
        "kind": "stream"
      },
      {
        "x": 283,
        "y": 180,
        "w": 170,
        "title": "Score",
        "detail": "context + ties",
        "kind": "worker"
      },
      {
        "x": 535,
        "y": 180,
        "w": 190,
        "title": "Candidates",
        "detail": "more than five",
        "kind": "index"
      },
      {
        "x": 790,
        "y": 180,
        "w": 180,
        "title": "Policy filter",
        "detail": "remove unsafe",
        "kind": "policy"
      },
      {
        "x": 790,
        "y": 310,
        "w": 180,
        "title": "Visible top five",
        "detail": "safe ordering",
        "kind": "list"
      }
    ],
    "edges": [
      {
        "points": [
          [
            220,
            217
          ],
          [
            283,
            217
          ]
        ]
      },
      {
        "points": [
          [
            453,
            217
          ],
          [
            535,
            217
          ]
        ]
      },
      {
        "points": [
          [
            725,
            217
          ],
          [
            790,
            217
          ]
        ]
      },
      {
        "points": [
          [
            880,
            254
          ],
          [
            880,
            310
          ]
        ]
      }
    ]
  },
  "autocomplete-pipeline": {
    "title": "Publish a validated read model",
    "description": "Completed-search events become aggregates, then an immutable ranked snapshot rolled out to serving nodes.",
    "note": "Keep the prior snapshot for rollback.",
    "nodes": [
      {
        "x": 26,
        "y": 180,
        "w": 160,
        "title": "Search event",
        "detail": "submitted term",
        "kind": "client"
      },
      {
        "x": 233,
        "y": 180,
        "w": 160,
        "title": "Event stream",
        "detail": "retry-safe IDs",
        "kind": "stream"
      },
      {
        "x": 444,
        "y": 180,
        "w": 160,
        "title": "Aggregate",
        "detail": "term × window",
        "kind": "worker"
      },
      {
        "x": 655,
        "y": 180,
        "w": 155,
        "title": "Build index",
        "detail": "rank prefixes",
        "kind": "trie"
      },
      {
        "x": 852,
        "y": 180,
        "w": 130,
        "title": "Snapshot",
        "detail": "versioned",
        "kind": "storage"
      }
    ],
    "edges": [
      {
        "points": [
          [
            186,
            217
          ],
          [
            233,
            217
          ]
        ]
      },
      {
        "points": [
          [
            393,
            217
          ],
          [
            444,
            217
          ]
        ]
      },
      {
        "points": [
          [
            604,
            217
          ],
          [
            655,
            217
          ]
        ]
      },
      {
        "points": [
          [
            810,
            217
          ],
          [
            852,
            217
          ]
        ]
      }
    ]
  },
  "autocomplete-serve": {
    "title": "Serve from a versioned cache",
    "description": "A public context-aware prefix key reads candidates quickly; a miss loads the durable snapshot and fills cache.",
    "note": "Private history must not enter a shared cache.",
    "nodes": [
      {
        "x": 30,
        "y": 180,
        "w": 165,
        "title": "Client",
        "detail": "current prefix",
        "kind": "client"
      },
      {
        "x": 273,
        "y": 180,
        "w": 165,
        "title": "Query API",
        "detail": "validate + filter",
        "kind": "api"
      },
      {
        "x": 516,
        "y": 180,
        "w": 165,
        "title": "Fast cache",
        "detail": "prefix + locale",
        "kind": "cache"
      },
      {
        "x": 759,
        "y": 180,
        "w": 195,
        "title": "Snapshot store",
        "detail": "last good version",
        "kind": "storage"
      }
    ],
    "edges": [
      {
        "points": [
          [
            195,
            217
          ],
          [
            273,
            217
          ]
        ]
      },
      {
        "points": [
          [
            438,
            217
          ],
          [
            516,
            217
          ]
        ]
      },
      {
        "points": [
          [
            681,
            217
          ],
          [
            759,
            217
          ]
        ]
      },
      {
        "points": [
          [
            759,
            241
          ],
          [
            681,
            241
          ]
        ]
      }
    ]
  },
  "autocomplete-scale": {
    "title": "Route by measured prefix load",
    "description": "A versioned range map routes prefix reads; hot ranges can gain replicas or split into mergeable slices.",
    "note": "Cross-shard prefixes need a top-K merge.",
    "nodes": [
      {
        "x": 24,
        "y": 180,
        "w": 160,
        "title": "Query API",
        "detail": "one prefix",
        "kind": "api"
      },
      {
        "x": 235,
        "y": 180,
        "w": 185,
        "title": "Range map",
        "detail": "versioned routes",
        "kind": "router"
      },
      {
        "x": 488,
        "y": 96,
        "w": 185,
        "title": "Hot slice A",
        "detail": "replicated reads",
        "kind": "trie"
      },
      {
        "x": 488,
        "y": 276,
        "w": 185,
        "title": "Slice B",
        "detail": "split range",
        "kind": "trie"
      },
      {
        "x": 756,
        "y": 180,
        "w": 210,
        "title": "Merge top-K",
        "detail": "if fanout needed",
        "kind": "worker"
      }
    ],
    "edges": [
      {
        "points": [
          [
            184,
            217
          ],
          [
            235,
            217
          ]
        ]
      },
      {
        "points": [
          [
            420,
            200
          ],
          [
            450,
            200
          ],
          [
            450,
            133
          ],
          [
            488,
            133
          ]
        ]
      },
      {
        "points": [
          [
            420,
            234
          ],
          [
            450,
            234
          ],
          [
            450,
            313
          ],
          [
            488,
            313
          ]
        ]
      },
      {
        "points": [
          [
            673,
            133
          ],
          [
            715,
            133
          ],
          [
            715,
            200
          ],
          [
            756,
            200
          ]
        ]
      },
      {
        "points": [
          [
            673,
            313
          ],
          [
            715,
            313
          ],
          [
            715,
            234
          ],
          [
            756,
            234
          ]
        ]
      }
    ]
  },
  "autocomplete-ops": {
    "title": "Remove unsafe results end to end",
    "description": "Immediate serving filters, source correction, rollout checks, and a last-good snapshot support safe recovery.",
    "note": "A bad phrase should not reappear on the next build.",
    "nodes": [
      {
        "x": 26,
        "y": 180,
        "w": 170,
        "title": "Abuse signal",
        "detail": "report or anomaly",
        "kind": "metric"
      },
      {
        "x": 265,
        "y": 96,
        "w": 190,
        "title": "Serving filter",
        "detail": "suppress now",
        "kind": "policy"
      },
      {
        "x": 265,
        "y": 275,
        "w": 190,
        "title": "Source correction",
        "detail": "exclude future",
        "kind": "worker"
      },
      {
        "x": 565,
        "y": 180,
        "w": 195,
        "title": "Build + rollout",
        "detail": "validated version",
        "kind": "index"
      },
      {
        "x": 825,
        "y": 180,
        "w": 145,
        "title": "Fallback",
        "detail": "last good",
        "kind": "storage"
      }
    ],
    "edges": [
      {
        "points": [
          [
            196,
            200
          ],
          [
            226,
            200
          ],
          [
            226,
            133
          ],
          [
            265,
            133
          ]
        ]
      },
      {
        "points": [
          [
            196,
            234
          ],
          [
            226,
            234
          ],
          [
            226,
            312
          ],
          [
            265,
            312
          ]
        ]
      },
      {
        "points": [
          [
            455,
            312
          ],
          [
            508,
            312
          ],
          [
            508,
            234
          ],
          [
            565,
            234
          ]
        ]
      },
      {
        "points": [
          [
            455,
            133
          ],
          [
            508,
            133
          ],
          [
            508,
            200
          ],
          [
            565,
            200
          ]
        ]
      },
      {
        "points": [
          [
            760,
            217
          ],
          [
            825,
            217
          ]
        ]
      }
    ]
  }
};

export { scenes as diagramScenes };
