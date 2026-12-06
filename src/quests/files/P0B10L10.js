// Translated from vendor/dfu-quests/Quests/P0B10L10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B10L10",
  "title": "The Chaperone",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B10L10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vamp_'s summons at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        }
      },
      {
        "id": "escort",
        "text": "Escort _vamp_ to _vamp2_ at __vamp2_ in ___vamp2_ before =mage_ brings reinforcements",
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.07_"
        },
        "mark": "_vamp2_"
      },
      {
        "id": "hunter",
        "text": "Slay =mage_, the vampire hunter stalking you",
        "optional": true,
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_vamp_ reached _vamp2_ safely, and %vam speak highly of you.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_vamp_ grew tired of waiting and staggered off alone.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1010"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_vamp2_": {
      "person": "factiontype Vampire_Clan remote"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 2"
    },
    "_mage_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vamp2_ ",
        "dialog link for person _vamp_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.10_ ",
        "give pc _letter_ notify 1017 "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ ",
        "log 1014 step 1 ",
        "hide npc _vamp_ ",
        "say 1012 ",
        "add _vamp_ face ",
        "create npc _vamp2_ "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _vampclicked_ and not _S.04_ ",
        "create foe _mage_ every 15 minutes 5 times with 50% success "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "injured _mage_ ",
        "say 1013 "
      ]
    },
    {
      "head": "variable _reward_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "killed 1 _mage_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _vamp2_ ",
        "give pc nothing ",
        "change repute with _vamp_ by +5 ",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _queston_ and not _S.07_ ",
        "say 1016 ",
        "change repute with _vamp_ by -10 "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vamp_ ",
        "log 1011 step 0 ",
        "create npc _vamp_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "start timer _queston_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error: Questtext 1000 Called."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  It is not an easy thing for one of",
        "<ce>                   our kind to travel. With the added",
        "<ce>                        encumbrance of _vamp_,",
        "<ce>                  I can only imagine your tribulation.",
        "<ce>                 Add to it the terror of that venomous",
        "<ce>                         =mage_, and I can see",
        "<ce>                        why %vam speak so highly",
        "<ce>                           of you, good %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "=mage_ is the only decent vampire-hunter left in %reg, according to some.",
        "<--->",
        "=mage_ could give most vampires a decent fight."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Some =vamp2_ in __vamp2_ was looking for a %ra named %pcn."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=mage_ apparently isn't the vampire-hunter %g claims to be.",
        "<--->",
        "=mage_ was supposed to be a great vampire-hunter. Guess %g wasn't so great."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "                    __vamp_",
        "                     ___vamp_",
        " ",
        " Dear %pcn,",
        " ",
        "      %vam need you.",
        " Come immediately.",
        " ",
        " ",
        "                    Yours in Death,",
        " ",
        "                    _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have received",
        " a letter from _vamp_,",
        " a vampire of %vam urgently",
        " requesting my presence in",
        " ___vamp_ at a",
        " place called __vamp_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                Thank you for coming so promptly. There",
        "<ce>               is a dangerous enemy of our tribe here in",
        "<ce>                      %reg, a mage called =mage_.",
        "<ce>                I myself had an unfortunate meeting with",
        "<ce>                   %g2. It is imperative that I speak",
        "<ce>                          with _vamp2_ over in",
        "<ce>                      ___vamp2_ about this matter,",
        "<ce>                       but I know that =mage_ is",
        "<ce>               looking for me. I am too weak to make the",
        "<ce>                 journey myself. You must escort me to",
        "<ce>                         __vamp2_ in ___vamp2_,",
        "<ce>                and we must hurry before the devil mage",
        "<ce>                brings in more allies. =queston_ nights,",
        "<ce>                          %pcf. It isn't long,",
        "<ce>                            but we must try."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                     A bloodsucker with some sting",
        "<ce>                    left. This ought to make things",
        "<ce>                           more interesting!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " I am escorting _vamp_",
        " to _vamp2_ in ___vamp2_.",
        " I must make it to __vamp2_",
        " before the mage who is stalking us",
        " has a chance to call reinforcements."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                         \"%pcf!\" says _vamp_,",
        "<ce>                        \"You have slain =mage_,",
        "<ce>                         the scourge of %vam!\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                          \"You are taking too",
        "<ce>                          long,\" says _vamp_,",
        "<ce>                       staggering off on %g3 own."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                        A pale, fierce-eyed boy",
        "<ce>                      hands you a letter and then",
        "<ce>                      disappears into the shadows."
      ]
    }
  ]
};
