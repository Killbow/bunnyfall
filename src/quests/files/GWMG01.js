// Translated from src/quests/guildwork/GWMG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG01",
  "title": "Harpy Quills",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_quills_": {
      "item": "harpy_feather"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_nest_": {
      "place": "remote dungeon"
    },
    "_2nest_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_matriarch_": {
      "foe": "is Harpy"
    },
    "_flock_": {
      "foe": "is 2 Harpy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2nest_",
        "reveal _nest_",
        "log 1010 step 0",
        "give item _quills_ to _matriarch_",
        "place foe _matriarch_ at _nest_",
        "place foe _flock_ at _nest_"
      ]
    },
    {
      "head": "_2nest_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_matriarchdead_ task:",
      "do": [
        "killed 1 _matriarch_ saying 1011",
        "stop timer _2nest_",
        "log 1012 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _matriarchdead_",
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "toting _quills_ and _qgiver_ clicked",
        "give pc _gold_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        Our scribes need harpy quills for warding ink,",
        "<ce>        and the last batch was fake. I'd rather send a",
        "<ce>        member than buy from a peddler again. It pays",
        "<ce>                _gold_ gold. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then the scribes will have to wait."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        A flock has settled in __nest_, in ____nest_.",
        "<ce>        Only the old matriarch's quills are worth",
        "<ce>        having. Her flock will fight for her, so kill",
        "<ce>        what you must, then bring her quills back.",
        "<ce>                 You have =2nest_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        Too late. The scribes bought fakes again and",
        "<ce>                half the wards failed."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Real quills. Look at the sheen on them. The",
        "<ce>               scribes send _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Mages Guild wants harpy quills. Who'd want anything from a harpy?",
        "<--->",
        "Harpies have been screaming out by __nest_ all week."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I heard the Mages Guild's wards failed because someone sold them chicken feathers."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mages Guild's scribes are back at work. Something about proper quills."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The scribes have enough quills for a year."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        The scribes still talk about you. Not kindly."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_ wants harpy quills.",
        " I need to kill the old harpy matriarch in",
        " __nest_ and bring her quills back. I have =2nest_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The old matriarch drops. Her quills are long",
        "<ce>                   and still warm."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have the matriarch's quills. I should take",
        " them back to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        The scribes need the matriarch's quills. Bring",
        "<ce>                      them here."
      ]
    }
  ]
};
