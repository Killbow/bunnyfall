// Translated from vendor/dfu-quests/Quests/C0C00Y13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0C00Y13",
  "title": "An Errand",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0C00Y13.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _religitem_ to _priest_ in __priest_ in ___priest_. A rival temple may send thugs.",
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _religitem_ reached _priest_, and _qgiver_ will speak well of you.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _religitem_ never reached _priest_ in time.",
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
    "_religitem_": {
      "item": "religious"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_priest_": {
      "person": "group Group_5.0 remote"
    },
    "_enemy_": {
      "person": "face 176 group Local_4.0 remote"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 1 2"
    },
    "_thief_": {
      "foe": "is Thief"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _thief_ every 12 minutes 2 times with 5% success ",
        "create foe _spellsword_ every 12 minutes 2 times with 5% success ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "get item _religitem_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "change repute with _qgiver_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _religitem_ and _priest_ clicked ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _spellsword_ saying 1011 ",
        "injured _thief_ saying 1011 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Blessings upon you, %pcn,",
        "<ce>                     even though you are a heathen",
        "<ce>                        and do not patronize our",
        "<ce>                         temple. I am _qgiver_.",
        "<ce>                      So you are looking to curry",
        "<ce>                         favor with __qgiver_.",
        "<ce>                        Deliver this _religitem_",
        "<ce>                          to ___priest_ within",
        "<ce>                      =traveltime_ days and I can",
        "<ce>                           speak well of you."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     It is your loss. Ask not for",
        "<ce>                      the favor of this temple any",
        "<ce>                            time soon, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Here is the _religitem_.",
        "<ce>                          Take it to _priest_",
        "<ce>                      of __priest_ in ___priest_.",
        "<ce>                     Oh, I almost forgot to mention",
        "<ce>                        that a rival temple may",
        "<ce>                      send out thugs to stop you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       The god's favor upon you",
        "<ce>                         %pcn. This _religitem_",
        "<ce>                         is sorely needed here."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "It's a race between two temples for that _religitem_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_priest_ never got %g3 _religitem_ and _qgiver_ is wroth."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_priest_ and __qgiver_ managed to get that _religitem_ thanks to a brave %ra."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "%god bless you, of course I remember %pcf. How are you, my child?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "_priest_ never got the _religitem_ and I am not amused."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_, of __qgiver_,",
        " has given me a charge to",
        " deliver the _religitem_",
        " to _priest_ in __priest_ in",
        " ___priest_. It must be there within =traveltime_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         That _religitem_ will",
        "<ce>                      never make it to __priest_.",
        "<ce>                        Instead, I shall deliver",
        "<ce>                            them your head!"
      ]
    }
  ]
};
