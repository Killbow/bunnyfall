// Translated from vendor/dfu-quests/Quests/L0A01L00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0A01L00",
  "title": "The Acceptance Test",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0A01L00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "apothecary",
        "text": "Travel to ___apo_ in ____apo_ and see _apothecary_, as the letter you were handed bids",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_apo_"
      },
      {
        "id": "poison",
        "text": "Poison the wine in _npc_'s decanter at _mansion_ in __mansion_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_S.03_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "replace",
        "text": "Put the poisoned decanter back in _mansion_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.11_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "report",
        "text": "Report to _darkbmember_ in ___darkbmember_",
        "open": {
          "task": "_S.11_"
        },
        "done": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "contract",
        "text": "The Brotherhood's test: _npc_'s wine, and your hand in it.",
        "choices": [
          {
            "id": "poison",
            "text": "Poison the wine",
            "sets": "_S.03_"
          },
          {
            "id": "spare",
            "text": "Face the Brotherhood with _npc_ still alive",
            "sets": "_S.09_"
          }
        ]
      },
      {
        "id": "payment",
        "text": "A novice is owed a single gold coin for the first sanctioned death.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the coin",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Give it to Mephala",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "coin",
        "text": "_npc_'s heart failed. You are a Brother of the Dark Brotherhood, and one gold coin the richer.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "offering",
        "text": "_npc_'s heart failed, and your first coin went to Mephala. The Brotherhood marks such devotion.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Dark_Brotherhood": 3,
          "Mephala": 2
        }
      },
      {
        "id": "marked",
        "text": "_npc_ still lives. Someone must die once a contract is accepted, and the Brotherhood's blades came for you.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The Brotherhood's invitation went unanswered. It will remember.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1020"
    },
    "_decanter_": {
      "item": "decanter"
    },
    "_poison_": {
      "item": "snake_venom"
    },
    "_gold_": {
      "item": "gold range 1 to 1"
    },
    "_darkbmember_": {
      "person": "faction The_Dark_Brotherhood remote"
    },
    "_apothecary_": {
      "person": "face 144 group Chemist remote"
    },
    "_npc_": {
      "person": "face 1 group Resident1 remote"
    },
    "_mansion_": {
      "place": "remote house1"
    },
    "_apo_": {
      "place": "remote apothecary"
    },
    "_traveltime_": {
      "clock": "0:00 0 flag 1 range 2 5"
    },
    "_S.01_": {
      "clock": "30.00:00 0 flag 1 range 1 4"
    },
    "_F.00_": {
      "foe": "is 2 Assassin"
    },
    "_guards_": {
      "foe": "is Spellsword"
    },
    "_F.02_": {
      "foe": "is 2 Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.01_ ",
        "log 1012 step 0 ",
        "get item _letter_ ",
        "say 1011",
        "place npc _apothecary_ at _apo_"
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "change repute with _darkbmember_ by -35 ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _apothecary_ ",
        "pc at _mansion_ set _S.08_ ",
        "place item _decanter_ at _mansion_ ",
        "add dialog for location _mansion_ person _darkbmember_ ",
        "start timer _traveltime_",
        "stop timer _S.01_",
        "log 1010 step 1 ",
        "get item _poison_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _hasDecanter_ and _hasPoison_",
        "give item _poison_ to _F.00_ ",
        "say 1019 ",
        "take _poison_ from pc"
      ]
    },
    {
      "head": "variable _hasDecanter_",
      "do": []
    },
    {
      "head": "variable _hasPoison_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked item _decanter_",
        "have _decanter_ set _hasDecanter_",
        "have _poison_ set _hasPoison_",
        "clear _S.11_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _darkbmember_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.11_ and _S.05_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.01_ and not _S.02_ ",
        "change repute with _darkbmember_ by -25 ",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "create foe _guards_ every 3 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when not _S.11_ and not _S.03_ and _S.05_ ",
        "create foe _F.00_ every 1 minutes 1 times with 100% success ",
        "create foe _F.02_ every 1 minutes 1 times with 100% success ",
        "say 1014 ",
        "change repute with _darkbmember_ by -50 ",
        "change repute with _darkbmember_ by -100 "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "dropped _decanter_ at _mansion_ ",
        "clear _S.04_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Well done, %pcn.",
        "<ce>                     _npc_ was stricken with sudden",
        "<ce>              heart failure. Poor bastard. You have shown",
        "<ce>               you can kill with care and not just with a",
        "<ce>               bared blade. You are now a full member of",
        "<ce>               the Dark Brotherhood. Anytime you enter a",
        "<ce>               town, you will know if there are any guild",
        "<ce>                  buildings there. It is customary for",
        "<ce>               the novice to receive payment of a single",
        "<ce>               gold coin for %pg3 first sanctioned death.",
        "<ce>                             Here is yours."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_npc_ ought to watch %g3 step. %G has a number of enemies."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "It is unwise to disregard the Dark Brotherhood. Unwise and fatal."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Poor _npc_. I guess %g made too many enemies. One too many.",
        "<--->",
        "The wine in _npc_'s decanter must've gone bad. Wine does that."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I had a secret meeting with",
        " _apothecary_, a member of the",
        " Dark Brotherhood, the guild of",
        " assassins, in ___apothecary_.",
        " I was given a vial of _poison_",
        " to secretly put into the wine of",
        " _npc_ of _mansion_,",
        " in __mansion_.  According to",
        " _apothecary_, if I then go see",
        " _darkbmember_ in ___darkbmember_,",
        " I will become a member of the Dark",
        " Brotherhood. I have =traveltime_ days to",
        " reach him, or the Brotherhood will",
        " assume I have failed in my quest."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                     A young street urchin presses",
        "<ce>                      a letter into your hand. As",
        "<ce>                      you attempt to question him,",
        "<ce>                     it becomes obvious that he is",
        "<ce>                       both deaf and mute. With a",
        "<ce>                      wave of frustration you send",
        "<ce>                            him on his way.",
        "                                     <--->",
        "<ce>                      You feel a letter slip into",
        "<ce>                      your hand and hear the sound",
        "<ce>                     of footsteps scampering away.",
        "<ce>                       There is no other sign of",
        "<ce>                        the mysterious courier."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I was handed a mysterious letter",
        " by a street urchin. I dare not copy",
        " its contents into this journal."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                        You have failed, %pcn.",
        "<ce>                           _npc_ still lives.",
        "<ce>                        It is a guild rule that",
        "<ce>                        someone must die once a",
        "<ce>                       contract is accepted. You",
        "<ce>                     must take the place of _npc_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                         Ah, you must be %pcn.",
        "<ce>              The Dark Brotherhood has been watching you.",
        "<ce>               You have proven you can kill with a blade.",
        "<ce>                The Brotherhood does not tolerate rogue",
        "<ce>               assassins. You must either join us, or be",
        "<ce>                 marked for death. The Brotherhood will",
        "<ce>               initiate you as a full member if you take",
        "<ce>                   this _poison_ and place it in the",
        "<ce>                       wine decanter of _npc_ in",
        "<ce>                        _mansion_ of __mansion_.",
        "<ce>               You have =traveltime_ days to do this and",
        "<ce>                       report to _darkbmember_ in",
        "<ce>                     ___darkbmember_. The blessings",
        "<ce>                       of Mephala upon you, %pcn."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                        The _poison_ clouds the",
        "<ce>                       wine but briefly. In a few",
        "<ce>                        seconds the drink looks",
        "<ce>                       normal again. Now all you",
        "<ce>                       have to do is put it back."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%pcn",
        " ",
        "    The Dark Brotherhood has been watching",
        " you. You have slain without sanction several",
        " times. You must now join us, or be counted",
        " as our foe. Travel to ___apo_",
        " in ____apo_ and see _apothecary_,",
        " who will give you further instructions.",
        " We give you =S.01_ days.",
        " ",
        "<ce>                               A Brother"
      ]
    }
  ]
};
