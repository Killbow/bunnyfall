// Translated from src/quests/guildwork/GWKO02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWKO02",
  "title": "The Lost Standard",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWKO02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_standard_": {
      "item": "Formal_cloak"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_hold_": {
      "place": "remote dungeon1"
    },
    "_2hold_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_warlord_": {
      "foe": "is Orc_warlord"
    },
    "_band_": {
      "foe": "is 3 Orc"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2hold_",
        "reveal _hold_",
        "log 1010 step 0",
        "give item _standard_ to _warlord_",
        "place foe _warlord_ at _hold_",
        "place foe _band_ at _hold_"
      ]
    },
    {
      "head": "_2hold_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _warlord_ saying 1011",
        "stop timer _2hold_",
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
        "when _qgclicked_ and not _dead_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "toting _standard_ and _qgiver_ clicked",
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
        "<ce>        Orcs overran one of our patrols and carried off",
        "<ce>        the Order's standard. It's been in our chapter",
        "<ce>        for three generations. I want it back. The Order",
        "<ce>             will pay _gold_ gold. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then it hangs in an orc's tent another night."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The warband holds __hold_, in ____hold_. Their",
        "<ce>        warlord took the standard for himself. Kill him",
        "<ce>        and bring it home. You have =2hold_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        Word is they burned it. Three generations, gone."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Muddy, torn, and ours. It'll hang in the hall",
        "<ce>        again tonight. Here's your _gold_ gold, with the",
        "<ce>                  Order's thanks."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The orcs at __hold_ are waving a knight's banner from their walls. Bold."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs burned a knight's standard in front of their camp. The Order is furious."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Order got its standard back from the orcs. Their warlord won't be needing a banner."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Every squire knows the story of the standard now."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We lost the standard, and our honor with it."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Orcs took the Order's standard. The warlord holding",
        " it is in __hold_, in ____hold_. I should kill him",
        " and bring the standard back to ___qgiver_. I have",
        " =2hold_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The warlord falls. The standard is wrapped around",
        "<ce>                    his shoulders."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have the standard. I should take it back to the",
        " Order in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Bring back the standard."
      ]
    }
  ]
};
