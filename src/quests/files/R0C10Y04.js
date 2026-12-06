// Translated from vendor/dfu-quests/Quests/R0C10Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y04",
  "title": "The Evil Wizard",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the mad wizard who haunts ___mondung_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your gold",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The mad wizard of ___mondung_ is dead, and _questgiver_'s land is free of black magic.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The sorcerer of ___mondung_ lives, and _questgiver_ has no reward for failure.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor anyInfo 1011 rumors 1011"
    },
    "_fakename_": {
      "person": "group Local_4.0 female remote"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Sorceror"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    },
    "_F.02_": {
      "foe": "is Orc_shaman"
    },
    "_mage_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1015 step 0 ",
        "pick one of _week_ _plot_ _time_ _vend_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _battlemage_ ",
        "killed 1 _F.02_ ",
        "killed 1 _F.00_ ",
        "killed 1 _mage_ ",
        "say 1012 ",
        "change repute with _fakename_ by -20 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "change repute with _questgiver_ by -15 ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_week_ task:",
      "do": [
        "place foe _battlemage_ at _mondung_ "
      ]
    },
    {
      "head": "_plot_ task:",
      "do": [
        "place foe _mage_ at _mondung_ "
      ]
    },
    {
      "head": "_time_ task:",
      "do": [
        "place foe _F.02_ at _mondung_ "
      ]
    },
    {
      "head": "_vend_ task:",
      "do": [
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "_dummy_ task:",
      "do": [
        "injured _mage_ ",
        "injured _battlemage_ ",
        "injured _F.00_ ",
        "injured _F.02_ ",
        "say 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              The whining peasants who work my land near",
        "<ce>                    ___mondung_ have long complained",
        "<ce>                 about evil wizardry being practiced in",
        "<ce>                that dungeon. It appears that this time",
        "<ce>                 they may be right. I am in need of an",
        "<ce>                 assassin with enough time to travel to",
        "<ce>                      ___mondung_ and destroy the",
        "<ce>               necromantic sorcerer there. I am prepared",
        "<ce>             to pay _reward_ gold pieces for this service.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>            Really? I would have thought this was your sort",
        "<ce>                  of an assignment. How inconvenient."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                %oth, that's grand. I need to have this",
        "<ce>          wizard extinguished in =1stparton_ days, so you will",
        "<ce>           probably want to get on the road right away. Good",
        "<ce>                     luck, %pcf, and show no mercy."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>           I don't want to see you again until that sorcerer",
        "<ce>                                is dead."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          The mighty hero returns! The farmers are overjoyed",
        "<ce>             that their land is free of black magic, and I",
        "<ce>           share their joy. Accept the _reward_ gold pieces,",
        "<ce>                        %pcf, with my gratitude."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "You can almost feel the malevolent magicka building.",
        "<--->",
        "Some sorcerer has vowed to reduce _questgiver_'s land to rubble."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That sorcerer in ___mondung_ has apparently moved on.",
        "<--->",
        "Apparently some adventurer spooked the sorcerer out of ___mondung_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mad Wizard of ___mondung_ was apparently slain by a brave %ra.",
        "<--->",
        "Had that sorcerer survived, _questgiver_ would have been in deep trouble."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, the slayer of the mad wizard is back. How are you, my friend?",
        "<--->",
        "A pleasure to see you again, o killer of mad wizards."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  You weren't expecting a reward for",
        "<ce>                  your failure to slay that wizard, I",
        "<ce>                    hope. You're lucky I don't have",
        "<ce>                              you flogged.",
        "                                     <--->",
        "<ce>                         So, the %ra returns.",
        "<ce>                   So, I imagine, will the wizard you",
        "<ce>                     failed to slay. Run along now."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>              _questgiver_ is a noble with a real hatred",
        "<ce>                   for a sorcerer called _fakename_.",
        "                                     <--->",
        "<ce>             _questgiver_ is a noble who has been plagued",
        "<ce>                    by a sorcerer called _fakename_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_fakename_ the wizard is dead."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_",
        " of __questgiver_ in ___questgiver_",
        " has sent me to ___mondung_,",
        " where I am to slay a mad wizard.",
        " If I can have the deed accomplished",
        " and be back to %g2 in =1stparton_ days,",
        " I will earn my gold."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   You must be the latest poor fool",
        "<ce>                    _questgiver_ has hired to try to",
        "<ce>                  kill me.  Your bones will soon join",
        "<ce>                  those of your compatriots, scattered",
        "<ce>                           about my dungeon!"
      ]
    }
  ]
};
