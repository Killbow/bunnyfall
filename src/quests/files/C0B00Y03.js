// Translated from vendor/dfu-quests/Quests/C0B00Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B00Y03",
  "title": "The Missing Scholar",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B00Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the missing scholar _cleric_ in ___mondung_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "escort",
        "text": "Bring _cleric_ safely back to _qgiver_ at __qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_cleric_ is home at __qgiver_, and already writing a history of ___mondung_.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_cleric_ never came home from ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_cleric_": {
      "person": "face 105 factiontype Temple"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "place npc _cleric_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _cleric_ ",
        "hide npc _cleric_ ",
        "say 1011 ",
        "add _cleric_ face "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _S.04_ "
      ]
    },
    {
      "head": "_cick_ task:",
      "do": [
        "when _S.01_ and _queston_ ",
        "say 1012 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       %pct, one of our clerics,",
        "<ce>                            a =cleric_ named",
        "<ce>                     _cleric_ has disappeared while",
        "<ce>                     on an archaeological dig. Will",
        "<ce>                         you help us find %g2?",
        "                                     <--->",
        "<ce>                    I fear that one of our noblest",
        "<ce>                           scholars, _cleric_",
        "<ce>                  has disappeared while investigating",
        "<ce>                     an old ruined temple. Will you",
        "<ce>                           help us find %g2?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        That's a rather callous",
        "<ce>                       point of view to be quite",
        "<ce>                              frank, %pcf."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     That's good, good. Now then,",
        "<ce>                            _cleric_ went to",
        "<ce>                          ___mondung_ close to",
        "<ce>                      a fortnight ago to conduct a",
        "<ce>                     dig. It's possible that all is",
        "<ce>                      well, but ... I'll give you",
        "<ce>                    =queston_ days to go there, find",
        "<ce>                           _cleric_ and come",
        "<ce>                       back. %god walk with you,",
        "<ce>                            %pct. Fare well."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Ah, %pct and good",
        "<ce>                          _cleric_, it is good",
        "<ce>                     to have you back in __qgiver_",
        "<ce>                        again. I had feared the",
        "<ce>                          worst, to be honest."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_cleric_ was a fool to go unarmed into ___mondung_.",
        "<--->",
        "___mondung_ is no place for a scholarly =cleric_ like _cleric_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Everyone's given up hope of ever seeing _cleric_ again.",
        "<--->",
        "__qgiver_ is grieving over the disappearance of _cleric_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Thanks to that %ra, _cleric_ has started work on a history of ___mondung_.",
        "<--->",
        "Rescuing _cleric_ increased __qgiver_'s estimation of you."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "For what you did for _cleric_, of course I'll help you, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I still remember _cleric_, %pcf. Leave me."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_",
        " has sent me to ___mondung_",
        " to rescue a cleric named _cleric_",
        " who disappeared down there. I",
        " have =queston_ days to find",
        " the =cleric_ and",
        " return to ___qgiver_",
        " and __qgiver_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      Goodness, you gave me quite",
        "<ce>                          a start, young %ra.",
        "<ce>                    Have I really been down here for",
        "<ce>                      so long? How time does fly.",
        "<ce>                     Well, if you would be so kind",
        "<ce>                  as to escort me back to the temple,",
        "<ce>                            my good %pcf ...",
        "                                     <--->",
        "<ce>                         Thank %god you came.",
        "<ce>                      I've been searching for the",
        "<ce>                      way out for close to a week.",
        "<ce>                  I'll follow you back to the temple."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                    \"Ah, I know the way from here,\"",
        "<ce>                         _cleric_ totters off."
      ]
    }
  ]
};
