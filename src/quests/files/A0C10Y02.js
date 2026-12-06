// Translated from vendor/dfu-quests/Quests/A0C10Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C10Y02",
  "title": "The Abducted Child",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C10Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "rescue",
        "text": "Free _child_ from the Dark Brotherhood at _dbguild_ in __dbguild_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_dbguild_"
      },
      {
        "id": "home",
        "text": "Bring _child_ home to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_vamp1_"
        }
      }
    ],
    "success": "rescued",
    "outcomes": [
      {
        "id": "rescued",
        "text": "_child_ is home, alive and well.",
        "on": {
          "task": "_vamp1_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Dark Brotherhood kept _child_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_money_": {
      "item": "gold"
    },
    "_child_": {
      "person": "face 1 faction Children remote"
    },
    "_qgiver_": {
      "person": "face 121 group Questor"
    },
    "_dummydarkb_": {
      "person": "face 169 faction The_Dark_Brotherhood remote"
    },
    "_dbguild_": {
      "place": "remote house1"
    },
    "_timeforq_": {
      "clock": "00:00 0 flag 17 range 1 4"
    },
    "_darkb_": {
      "foe": "is Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _child_ ",
        "start timer _timeforq_ ",
        "log 1012 step 0 ",
        "pc at _dbguild_ set _S.01_ saying 1011 ",
        "place npc _child_ at _dbguild_ "
      ]
    },
    {
      "head": "_timeforq_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "create foe _darkb_ every 2 minutes 4 times with 30% success "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _child_ say 1010 ",
        "hide npc _child_ ",
        "add _child_ face "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_vamp1_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _money_ ",
        "change repute with _dummydarkb_ by -15 ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _darkb_ ",
        "say 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I am desperate. The Dark Brotherhood",
        "<ce>                     has taken my child _child_ and",
        "<ce>                    will kill %g2 if I do not pay a",
        "<ce>                  ransom. I do not have enough to buy",
        "<ce>                     %g3 freedom, but I can pay you",
        "<ce>                    _money_ gold pieces if you will",
        "<ce>                               free %g2.",
        "                                     <--->",
        "<ce>                       My child, my poor _child_",
        "<ce>                    is gone, stolen away by the Dark",
        "<ce>                       Brotherhood for %god knows",
        "<ce>                  what hideous purpose. You must help",
        "<ce>                      me, %pcf. I'll give you all",
        "<ce>                      I have, _money_ gold, if you",
        "<ce>                  will bring my child back home to me."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      This is a dark day for me.",
        "<ce>                  _child_ will surely be slain by the",
        "<ce>                    Dark Brotherhood. May %g3 ghost",
        "<ce>                  haunt you for the rest of your days!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                You are my savior! My name is _qgiver_.",
        "<ce>             Quickly now, for you only have =timeforq_ days",
        "<ce>                 before they kill _child_. %G is being",
        "<ce>                    held in _dbguild_ in __dbguild_."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   _child_? Where is %g? Why haven't",
        "<ce>                    you brought %g2 back yet? If you",
        "<ce>                      would save %g3 life, go now!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   _child_! You are alive and well!",
        "<ce>                    %pcf, I owe you a debt that can",
        "<ce>                   never be fully repaid. This modest",
        "<ce>                     reward is the least that I can",
        "<ce>                               give you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   The Dark Brotherhood has gone too",
        "<ce>                  far this time. Kidnapping _qgiver_'s",
        "<ce>                         child is unforgivable."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                   I don't think that _qgiver_ will",
        "<ce>                   survive the season. %G'll probably",
        "<ce>                 commit suicide. You did hear that the",
        "<ce>         Dark Brotherhood kidnapped and slew %g3 child, _child_?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                   You're that %ra that rescued baby",
        "<ce>                         _child_! What a hero."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  The savior of my child! I thank you",
        "<ce>                   and _child_ thanks you for saving",
        "<ce>                       %g3 life. Bless you %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   My child _child_ is dead because",
        "<ce>                 of you! Never darken my doorway again."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                 Are you here to rescue me? My name is",
        "<ce>                         _child_. I don't like",
        "<ce>                   these people. Please take me back",
        "<ce>                             to my family."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         _dbguild_ is dark and",
        "<ce>                      ominous. It is certain that",
        "<ce>                        enemies lurk everywhere."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "On %qdt, _qgiver_",
        " told me of the heartbreaking kidnapping of",
        " %g3 child _child_ by the Dark",
        " Brotherhood. I immediately agreed to",
        " rescue %g2 from _dbguild_ in",
        " __dbguild_. %G3 family will wait",
        " =timeforq_ days for my return to",
        " __qgiver_ in ___qgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                No one messes with the Dark Brotherhood",
        "<ce>                               and lives!"
      ]
    }
  ]
};
