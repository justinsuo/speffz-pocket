/* Verified Speffz teaching cases. Addresses describe slots; identity fields follow physical stickers. */
window.CUBE_LESSONS={
  "version": 1,
  "buffer": "UFR",
  "alphabet": "ABCDEFGHIJKLMNOPQRSTUVWX",
  "letters": {
    "UBL": "A",
    "UBR": "B",
    "UFR": "C",
    "UFL": "D",
    "LUB": "E",
    "LUF": "F",
    "LDF": "G",
    "LDB": "H",
    "FUL": "I",
    "FUR": "J",
    "FDR": "K",
    "FDL": "L",
    "RUF": "M",
    "RUB": "N",
    "RDB": "O",
    "RDF": "P",
    "BUR": "Q",
    "BUL": "R",
    "BDL": "S",
    "BDR": "T",
    "DFL": "U",
    "DFR": "V",
    "DBR": "W",
    "DBL": "X"
  },
  "addresses": {
    "A": "UBL",
    "B": "UBR",
    "C": "UFR",
    "D": "UFL",
    "E": "LUB",
    "F": "LUF",
    "G": "LDF",
    "H": "LDB",
    "I": "FUL",
    "J": "FUR",
    "K": "FDR",
    "L": "FDL",
    "M": "RUF",
    "N": "RUB",
    "O": "RDB",
    "P": "RDF",
    "Q": "BUR",
    "R": "BUL",
    "S": "BDL",
    "T": "BDR",
    "U": "DFL",
    "V": "DFR",
    "W": "DBR",
    "X": "DBL"
  },
  "rules": [
    "Choose two exact stickers connected by one layer turn, with the third corner outside that layer.",
    "Build an insertion that brings the outside sticker into a shared slot and restores every other piece of that layer.",
    "Track both the entrance and outside sticker after the opening move; the opening may move both.",
    "Choose A-first or B-first by the required three-cycle, then verify all other corners and edges return.",
    "If a setup is needed, track all three target stickers through it and undo the setup at the very end."
  ],
  "lessons": [
    {
      "pair": "BP",
      "title": "BP · Build your first insertion",
      "focus": "Track the outside sticker through open, load and close.",
      "rules": {
        "geometry": "C and B are on the Up layer; P is on a corner below it. Use C as the shared slot where the insertion meets the interchange.",
        "interchange": "U takes the sticker starting at B into C and leaves P’s corner outside the turning layer. A face turn moves the whole layer; the full commutator later repairs its other pieces.",
        "open": "R′ takes the sticker starting in shared slot C down to entrance K. It also moves the outside P sticker to O. Track both changes before choosing the loading turn.",
        "load": "The P sticker is now at O. D′ brings it from O into the entrance K. Choose the turn by this current location, not by its original P address.",
        "close": "R undoes the opening turn. The P sticker at K rides back up into C. The insertion is R′ D′ R.",
        "insertion": "Check two things: P must reach C with the correct sticker facing Up, and every other piece in the U layer must return. Disturbance outside that layer is allowed during this block.",
        "order": "The desired cycle sends P into C. Our insertion takes the outside sticker P directly into that shared slot, so use insertion first: A, B, undo A, undo B.",
        "full": "From a solved cube, the full commutator cycles C → B → P → C. All other corners and every edge return. This demonstrates the effect; it is not a solved ending.",
        "practice": "The inverse scramble puts B in buffer slot C, P in slot B, and C in slot P. Read BP, then run the same commutator to solve every sticker."
      },
      "buffer": "UFR",
      "targets": [
        "UBR",
        "RDF"
      ],
      "A": [
        "R'",
        "D'",
        "R"
      ],
      "B": [
        "U"
      ],
      "S": [],
      "order": "AB",
      "expanded": [
        "R'",
        "D'",
        "R",
        "U",
        "R'",
        "D",
        "R",
        "U'"
      ],
      "inverseScramble": [
        "U",
        "R'",
        "D'",
        "R",
        "U'",
        "R'",
        "D",
        "R"
      ],
      "workingLayer": "U",
      "shared": "UFR",
      "outside": "RDF",
      "interchangeFrom": "UBR",
      "interchangeTo": "UFR",
      "setupTargets": [
        "UFR",
        "UBR",
        "RDF"
      ],
      "sharedIdentity": "UFR",
      "outsideIdentity": "RDF",
      "otherIdentity": "UBR",
      "outsideDesiredDestination": "UFR",
      "open": {
        "move": "R'",
        "sharedFrom": "UFR",
        "sharedTo": "FDR",
        "outsideFrom": "RDF",
        "outsideTo": "RDB"
      },
      "load": {
        "move": "D'",
        "from": "RDB",
        "to": "FDR"
      },
      "close": {
        "move": "R",
        "from": "FDR",
        "to": "UFR"
      },
      "trace": [
        {
          "slot": "UFR",
          "occupant": "UBR",
          "slotLetter": "C",
          "occupantLetter": "B",
          "closesCycle": false
        },
        {
          "slot": "UBR",
          "occupant": "RDF",
          "slotLetter": "B",
          "occupantLetter": "P",
          "closesCycle": false
        },
        {
          "slot": "RDF",
          "occupant": "UFR",
          "slotLetter": "P",
          "occupantLetter": "C",
          "closesCycle": true
        }
      ],
      "notation": "[R' D' R, U]",
      "quiz": {
        "interchange": {
          "question": "Which U turn takes B into C?",
          "answer": "U",
          "choices": [
            "U",
            "U'",
            "U2"
          ]
        },
        "open": {
          "question": "Which turn moves the contents of shared slot C into entrance K?",
          "answer": "R'",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "load": {
          "question": "After opening, which turn takes the outside sticker from O into K?",
          "answer": "D'",
          "choices": [
            "D",
            "D'",
            "D2"
          ]
        },
        "close": {
          "question": "Which turn undoes the opening turn R′?",
          "answer": "R",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "order": {
          "question": "Which block goes first for BP?",
          "answer": "AB",
          "choices": [
            "AB",
            "BA"
          ]
        }
      }
    },
    {
      "pair": "DG",
      "title": "DG · Discover the loading direction",
      "focus": "A familiar opening can need the opposite loading turn.",
      "rules": {
        "geometry": "C and D are on the Up layer. G is outside it. Reuse shared slot C, but work out where the new outside sticker G sits.",
        "interchange": "U′ takes D into C while leaving the G corner alone. U would send D to A instead, so direction matters.",
        "open": "R′ sends the sticker starting in shared C to entrance K. This time G is on the left and stays at G. The opening is familiar; the outside sticker’s current location is different.",
        "load": "D sends the G sticker straight into K. Using D′ would miss K. Do not copy BP’s loading turn without tracing the new outside sticker.",
        "close": "R brings the sticker at K into C and restores the other U-layer pieces. The resulting insertion is R′ D R.",
        "insertion": "A valid insertion needs both checks. The tempting R′ D′ R restores the other U-layer pieces but sends G to S, not C. Passing the restoration check alone is not enough.",
        "order": "The desired final transfer is G → C, exactly where this insertion sends the outside sticker. Use A first, then B, undo A, undo B.",
        "full": "The result is C → D → G → C, with all other pieces restored. Reverse the block order and you reverse the three-cycle.",
        "practice": "Trace the inverse case from buffer C: the D sticker belongs in D; the G sticker there belongs in G; then C closes the cycle. Memo DG."
      },
      "buffer": "UFR",
      "targets": [
        "UFL",
        "LDF"
      ],
      "A": [
        "R'",
        "D",
        "R"
      ],
      "B": [
        "U'"
      ],
      "S": [],
      "order": "AB",
      "expanded": [
        "R'",
        "D",
        "R",
        "U'",
        "R'",
        "D'",
        "R",
        "U"
      ],
      "inverseScramble": [
        "U'",
        "R'",
        "D",
        "R",
        "U",
        "R'",
        "D'",
        "R"
      ],
      "workingLayer": "U",
      "shared": "UFR",
      "outside": "LDF",
      "interchangeFrom": "UFL",
      "interchangeTo": "UFR",
      "setupTargets": [
        "UFR",
        "UFL",
        "LDF"
      ],
      "sharedIdentity": "UFR",
      "outsideIdentity": "LDF",
      "otherIdentity": "UFL",
      "outsideDesiredDestination": "UFR",
      "open": {
        "move": "R'",
        "sharedFrom": "UFR",
        "sharedTo": "FDR",
        "outsideFrom": "LDF",
        "outsideTo": "LDF"
      },
      "load": {
        "move": "D",
        "from": "LDF",
        "to": "FDR"
      },
      "close": {
        "move": "R",
        "from": "FDR",
        "to": "UFR"
      },
      "trace": [
        {
          "slot": "UFR",
          "occupant": "UFL",
          "slotLetter": "C",
          "occupantLetter": "D",
          "closesCycle": false
        },
        {
          "slot": "UFL",
          "occupant": "LDF",
          "slotLetter": "D",
          "occupantLetter": "G",
          "closesCycle": false
        },
        {
          "slot": "LDF",
          "occupant": "UFR",
          "slotLetter": "G",
          "occupantLetter": "C",
          "closesCycle": true
        }
      ],
      "notation": "[R' D R, U']",
      "quiz": {
        "interchange": {
          "question": "Which U turn takes D into C?",
          "answer": "U'",
          "choices": [
            "U",
            "U'",
            "U2"
          ]
        },
        "open": {
          "question": "Which turn moves the contents of shared slot C into entrance K?",
          "answer": "R'",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "load": {
          "question": "After opening, which turn takes the outside sticker from G into K?",
          "answer": "D",
          "choices": [
            "D",
            "D'",
            "D2"
          ]
        },
        "close": {
          "question": "Which turn undoes the opening turn R′?",
          "answer": "R",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "order": {
          "question": "Which block goes first for DG?",
          "answer": "AB",
          "choices": [
            "AB",
            "BA"
          ]
        }
      },
      "wrongLoad": {
        "move": "D'",
        "A": [
          "R'",
          "D'",
          "R"
        ],
        "outsideEnd": "BDL",
        "restoresOtherWorkingLayer": true,
        "explanation": "The other U-layer pieces return, but G ends at S. Both conditions must pass."
      }
    },
    {
      "pair": "AH",
      "title": "AH · Let the interchange go first",
      "focus": "The shared slot does not have to be the buffer.",
      "rules": {
        "geometry": "C and A share the Up layer; H is outside. Choose A as the shared slot. The fixed buffer is still C, even though the insertion will enter A.",
        "interchange": "U2 swaps the positions C and A within the Up layer and leaves the H corner outside it. Here the interchange is a half turn.",
        "open": "L′ takes the sticker starting in shared A to entrance S. It also carries outside H to G. Now ask which Down turn moves the H sticker from G into S.",
        "load": "D′ moves the H sticker from G into the entrance S.",
        "close": "L undoes L′, carrying the H sticker from S into A. The insertion is L′ D′ L.",
        "insertion": "H reaches shared A, while every other U-layer piece returns. The shared slot is correct for the ingredients; now choose the block order for the requested cycle.",
        "order": "AH needs H → C, but the insertion alone gives H → A. Use the interchange first: B, A, undo B, undo A. A-first would produce the reverse cycle.",
        "full": "The whole sequence gives C → A → H → C. Checking only which corners moved would miss a reversed cycle; check all three directions.",
        "practice": "In the inverse scramble, C holds A, A holds H, and H holds C. Memo AH. The B-first commutator solves it."
      },
      "buffer": "UFR",
      "targets": [
        "UBL",
        "LDB"
      ],
      "A": [
        "L'",
        "D'",
        "L"
      ],
      "B": [
        "U2"
      ],
      "S": [],
      "order": "BA",
      "expanded": [
        "U2",
        "L'",
        "D'",
        "L",
        "U2",
        "L'",
        "D",
        "L"
      ],
      "inverseScramble": [
        "L'",
        "D'",
        "L",
        "U2",
        "L'",
        "D",
        "L",
        "U2"
      ],
      "workingLayer": "U",
      "shared": "UBL",
      "outside": "LDB",
      "interchangeFrom": "UFR",
      "interchangeTo": "UBL",
      "setupTargets": [
        "UFR",
        "UBL",
        "LDB"
      ],
      "sharedIdentity": "UBL",
      "outsideIdentity": "LDB",
      "otherIdentity": "UFR",
      "outsideDesiredDestination": "UFR",
      "open": {
        "move": "L'",
        "sharedFrom": "UBL",
        "sharedTo": "BDL",
        "outsideFrom": "LDB",
        "outsideTo": "LDF"
      },
      "load": {
        "move": "D'",
        "from": "LDF",
        "to": "BDL"
      },
      "close": {
        "move": "L",
        "from": "BDL",
        "to": "UBL"
      },
      "trace": [
        {
          "slot": "UFR",
          "occupant": "UBL",
          "slotLetter": "C",
          "occupantLetter": "A",
          "closesCycle": false
        },
        {
          "slot": "UBL",
          "occupant": "LDB",
          "slotLetter": "A",
          "occupantLetter": "H",
          "closesCycle": false
        },
        {
          "slot": "LDB",
          "occupant": "UFR",
          "slotLetter": "H",
          "occupantLetter": "C",
          "closesCycle": true
        }
      ],
      "notation": "[U2, L' D' L]",
      "quiz": {
        "interchange": {
          "question": "Which U turn takes C into A?",
          "answer": "U2",
          "choices": [
            "U",
            "U'",
            "U2"
          ]
        },
        "open": {
          "question": "Which turn moves the contents of shared slot A into entrance S?",
          "answer": "L'",
          "choices": [
            "L",
            "L'",
            "L2"
          ]
        },
        "load": {
          "question": "After opening, which turn takes the outside sticker from G into S?",
          "answer": "D'",
          "choices": [
            "D",
            "D'",
            "D2"
          ]
        },
        "close": {
          "question": "Which turn undoes the opening turn L′?",
          "answer": "L",
          "choices": [
            "L",
            "L'",
            "L2"
          ]
        },
        "order": {
          "question": "Which block goes first for AH?",
          "answer": "BA",
          "choices": [
            "AB",
            "BA"
          ]
        }
      }
    },
    {
      "pair": "PH",
      "title": "PH · Work on the Down layer",
      "focus": "The buffer can be the outside corner.",
      "rules": {
        "geometry": "P and H are on corners in the Down layer, with side-facing stickers that D2 can connect. C is above that layer and becomes the outside sticker. Shared slot P is below the buffer.",
        "interchange": "D2 takes H into P while leaving the C corner untouched. These are side-facing stickers on the D layer; they need not be Down-face stickers.",
        "open": "R lifts the sticker starting in shared P to entrance M. The outside C sticker also moves, from C to Q. Keep following the C sticker after this turn.",
        "load": "U takes the C sticker from Q to entrance M.",
        "close": "R′ undoes the opening turn and carries the C sticker from M down into P. The insertion is R U R′.",
        "insertion": "C must arrive at the exact P sticker. Every other D-layer piece must return. The same insertion rule works with a different working layer.",
        "order": "The required cycle sends C → P, which is exactly the outside-to-shared transfer of this insertion. Start with A.",
        "full": "The complete sequence gives C → P → H → C and restores every other piece. C remains the name of the fixed buffer position; the physical C sticker moves.",
        "practice": "The inverse case has P at C, H at P, and C at H. Trace PH and solve it with the same moves."
      },
      "buffer": "UFR",
      "targets": [
        "RDF",
        "LDB"
      ],
      "A": [
        "R",
        "U",
        "R'"
      ],
      "B": [
        "D2"
      ],
      "S": [],
      "order": "AB",
      "expanded": [
        "R",
        "U",
        "R'",
        "D2",
        "R",
        "U'",
        "R'",
        "D2"
      ],
      "inverseScramble": [
        "D2",
        "R",
        "U",
        "R'",
        "D2",
        "R",
        "U'",
        "R'"
      ],
      "workingLayer": "D",
      "shared": "RDF",
      "outside": "UFR",
      "interchangeFrom": "LDB",
      "interchangeTo": "RDF",
      "setupTargets": [
        "UFR",
        "RDF",
        "LDB"
      ],
      "sharedIdentity": "RDF",
      "outsideIdentity": "UFR",
      "otherIdentity": "LDB",
      "outsideDesiredDestination": "RDF",
      "open": {
        "move": "R",
        "sharedFrom": "RDF",
        "sharedTo": "RUF",
        "outsideFrom": "UFR",
        "outsideTo": "BUR"
      },
      "load": {
        "move": "U",
        "from": "BUR",
        "to": "RUF"
      },
      "close": {
        "move": "R'",
        "from": "RUF",
        "to": "RDF"
      },
      "trace": [
        {
          "slot": "UFR",
          "occupant": "RDF",
          "slotLetter": "C",
          "occupantLetter": "P",
          "closesCycle": false
        },
        {
          "slot": "RDF",
          "occupant": "LDB",
          "slotLetter": "P",
          "occupantLetter": "H",
          "closesCycle": false
        },
        {
          "slot": "LDB",
          "occupant": "UFR",
          "slotLetter": "H",
          "occupantLetter": "C",
          "closesCycle": true
        }
      ],
      "notation": "[R U R', D2]",
      "quiz": {
        "interchange": {
          "question": "Which D turn takes H into P?",
          "answer": "D2",
          "choices": [
            "D",
            "D'",
            "D2"
          ]
        },
        "open": {
          "question": "Which turn moves the contents of shared slot P into entrance M?",
          "answer": "R",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "load": {
          "question": "After opening, which turn takes the outside sticker from Q into M?",
          "answer": "U",
          "choices": [
            "U",
            "U'",
            "U2"
          ]
        },
        "close": {
          "question": "Which turn undoes the opening turn R?",
          "answer": "R'",
          "choices": [
            "R",
            "R'",
            "R2"
          ]
        },
        "order": {
          "question": "Which block goes first for PH?",
          "answer": "AB",
          "choices": [
            "AB",
            "BA"
          ]
        }
      }
    },
    {
      "pair": "AX",
      "title": "AX · Set up a familiar shape",
      "focus": "Move the geometry, solve it, then undo the setup.",
      "rules": {
        "geometry": "We want C → A → X → C. This construction uses a setup to turn those three addresses into a familiar shape. The cube’s fixed buffer address remains C.",
        "setup": "Apply B R. The physical C, A and X stickers move to slots Q, H and P respectively. Now solve the transformed cycle Q → H → P → Q, then undo the setup with R′ B′.",
        "interchange": "After the setup, D2 takes slot P into shared slot H. The physical X sticker is at P; the physical C sticker at Q stays outside the D layer.",
        "open": "L moves the physical A sticker from shared slot H to entrance E. The outside physical C sticker remains at Q. The slot labels themselves stay fixed.",
        "load": "U′ moves the physical C sticker from Q into entrance E.",
        "close": "L′ carries that C sticker from E into shared H and restores the other D-layer pieces. The insertion is L U′ L′.",
        "insertion": "Judge the insertion in the setup position: Q → H, and every other D-layer piece restored relative to the position immediately after B R. Do not compare this intermediate position to a solved cube.",
        "order": "In the transformed cycle, outside Q must go to H, the shared slot. Start with A. Finish the complete commutator before undoing B R with R′ B′.",
        "full": "S [A, B] S⁻¹ gives the original cycle C → A → X → C. A setup is temporary: forgetting its inverse leaves extra pieces displaced.",
        "practice": "The inverse of the entire setup-plus-commutator gives an isolated AX practice case. Trace C holding A, A holding X, and X holding C; then execute the complete solution."
      },
      "buffer": "UFR",
      "targets": [
        "UBL",
        "DBL"
      ],
      "A": [
        "L",
        "U'",
        "L'"
      ],
      "B": [
        "D2"
      ],
      "S": [
        "B",
        "R"
      ],
      "order": "AB",
      "expanded": [
        "B",
        "R",
        "L",
        "U'",
        "L'",
        "D2",
        "L",
        "U",
        "L'",
        "D2",
        "R'",
        "B'"
      ],
      "inverseScramble": [
        "B",
        "R",
        "D2",
        "L",
        "U'",
        "L'",
        "D2",
        "L",
        "U",
        "L'",
        "R'",
        "B'"
      ],
      "workingLayer": "D",
      "shared": "LDB",
      "outside": "BUR",
      "interchangeFrom": "RDF",
      "interchangeTo": "LDB",
      "setupTargets": [
        "BUR",
        "LDB",
        "RDF"
      ],
      "sharedIdentity": "UBL",
      "outsideIdentity": "UFR",
      "otherIdentity": "DBL",
      "outsideDesiredDestination": "LDB",
      "open": {
        "move": "L",
        "sharedFrom": "LDB",
        "sharedTo": "LUB",
        "outsideFrom": "BUR",
        "outsideTo": "BUR"
      },
      "load": {
        "move": "U'",
        "from": "BUR",
        "to": "LUB"
      },
      "close": {
        "move": "L'",
        "from": "LUB",
        "to": "LDB"
      },
      "trace": [
        {
          "slot": "UFR",
          "occupant": "UBL",
          "slotLetter": "C",
          "occupantLetter": "A",
          "closesCycle": false
        },
        {
          "slot": "UBL",
          "occupant": "DBL",
          "slotLetter": "A",
          "occupantLetter": "X",
          "closesCycle": false
        },
        {
          "slot": "DBL",
          "occupant": "UFR",
          "slotLetter": "X",
          "occupantLetter": "C",
          "closesCycle": true
        }
      ],
      "notation": "[B R: [L U' L', D2]]",
      "quiz": {
        "interchange": {
          "question": "Which D turn takes P into H?",
          "answer": "D2",
          "choices": [
            "D",
            "D'",
            "D2"
          ]
        },
        "open": {
          "question": "Which turn moves the contents of shared slot H into entrance E?",
          "answer": "L",
          "choices": [
            "L",
            "L'",
            "L2"
          ]
        },
        "load": {
          "question": "After opening, which turn takes the outside sticker from Q into E?",
          "answer": "U'",
          "choices": [
            "U",
            "U'",
            "U2"
          ]
        },
        "close": {
          "question": "Which turn undoes the opening turn L?",
          "answer": "L'",
          "choices": [
            "L",
            "L'",
            "L2"
          ]
        },
        "order": {
          "question": "Which block goes first for AX?",
          "answer": "AB",
          "choices": [
            "AB",
            "BA"
          ]
        }
      }
    }
  ]
};
