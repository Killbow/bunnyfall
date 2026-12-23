// Translated from src/quests/guildwork/GWTG02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG02",
  "title": "The Second Ledger",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_ledger_": {
      "item": "book"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "remote house3"
    },
    "_2house_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_blade_": {
      "foe": "is Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2house_",
        "reveal _house_",
        "log 1010 step 0",
        "place item _ledger_ at _house_",
        "pc at _house_ set _inside_",
        "have _ledger_ set _taken_"
      ]
    },
    {
      "head": "variable _inside_",
      "do": []
    },
    {
      "head": "variable _taken_",
      "do": []
    },
    {
      "head": "_2house_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_spotted_ task:",
      "do": [
        "when _inside_",
        "pick one of _heard_ _quiet_ _quiet_"
      ]
    },
    {
      "head": "variable _quiet_",
      "do": []
    },
    {
      "head": "_heard_ task:",
      "do": [
        "say 1011",
        "create foe _blade_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_gotit_ task:",
      "do": [
        "when _taken_",
        "stop timer _2house_",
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
        "when _qgclicked_ and not _taken_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "toting _ledger_ and _qgiver_ clicked",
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
        "<ce>        A moneylender in ___house_ keeps two ledgers.",
        "<ce>        One for the tax man and one for himself. We",
        "<ce>        want the second one. Pays _gold_ gold. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Your loss. It's an easy one."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He lives at _house_ in ___house_. The ledger's",
        "<ce>        somewhere in the house. He keeps a hired blade",
        "<ce>        around, so be quick and be quiet. Bring the",
        "<ce>        ledger here. You have =2house_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He burned the second ledger. Somebody must have",
        "<ce>                    tipped him off."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Oh, this is lovely. Half the nobles in town owe",
        "<ce>        him money, and now they owe us a favor instead.",
        "<ce>                 Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The moneylender at _house_ has hired a bodyguard. What's he afraid of?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Smoke came out of _house_'s chimney all night. Paper smoke, the neighbor said."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The moneylender at _house_ has been white as a sheet all week. Something's missing, but he won't say what."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Three nobles have come to see us already."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        A ledger like that only comes along once."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild wants a moneylender's private",
        " ledger from _house_ in ___house_. He has a hired",
        " blade. I have =2house_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        \"Hey!\" A heavy voice from the next room. \"Who's",
        "<ce>                        there?\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have the ledger. I should take it back to the",
        " Thieves Guild in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Where's the ledger? Go get it."
      ]
    }
  ]
};
