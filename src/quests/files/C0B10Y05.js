// Translated from vendor/dfu-quests/Quests/C0B10Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B10Y05",
  "title": "The Cursed Weapon",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B10Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Carry the _evilitem_ to _custodian_ in ___dungeon_ before its binding spells wear off",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_dungeon_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _evilitem_ is safe with _custodian_, out of the orcs' reach.",
        "on": {
          "task": "_S.01_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _evilitem_'s binding wore off before it reached _custodian_.",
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
    "_evilitem_": {
      "item": "weapon"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "face 1 group Questor"
    },
    "_custodian_": {
      "person": "face 1 group Group_5.0 remote"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_orc1_": {
      "foe": "is Orc_shaman"
    },
    "_orc2_": {
      "foe": "is Orc_warlord"
    },
    "_orc3_": {
      "foe": "is 2 Orc_sergeant"
    },
    "_orc4_": {
      "foe": "is 3 Orc"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "get item _evilitem_ ",
        "place npc _custodian_ at _dungeon_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "toting _evilitem_ and _custodian_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "until _S.01_ performed:",
      "do": [
        "create foe _orc2_ every 21 minutes 20 times with 5% success ",
        "create foe _orc4_ every 41 minutes 20 times with 5% success ",
        "create foe _orc1_ every 21 minutes 20 times with 5% success ",
        "create foe _orc3_ every 31 minutes 20 times with 5% success "
      ]
    },
    {
      "head": "variable _gem1_",
      "do": []
    },
    {
      "head": "variable _bear_",
      "do": []
    },
    {
      "head": "variable _gem3_",
      "do": []
    },
    {
      "head": "variable _gem4_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _orc2_ saying 1011 ",
        "injured _orc4_ saying 1011 ",
        "injured _orc3_ saying 1011 ",
        "injured _orc1_ saying 1011 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _traveltime_ and not _S.01_ ",
        "make pc ill with Witches'_Pox",
        "say 1012 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            %pcn, we have a",
        "<ce>                  very dangerous mission for you. The",
        "<ce>                  temple has come into the possession",
        "<ce>                    of an evil, magical weapon long",
        "<ce>                   sought by the orcs. The temple has",
        "<ce>                   already been attacked twice by the",
        "<ce>                   creatures. It needs to be taken to",
        "<ce>                   a safehaven. Will you do this for",
        "<ce>                  us? The temple will pay _gold_ gold."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        I am saddened that your",
        "<ce>                        loyalty to the temple is",
        "<ce>                        so low. But in light of",
        "<ce>                       the danger, I forgive you."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         Take this _evilitem_.",
        "<ce>                            In ___dungeon_,",
        "<ce>                       you will find _custodian_,",
        "<ce>                   a servant of this temple for many",
        "<ce>                   years. %G will safeguard the item",
        "<ce>                  and keep it out of the hands of the",
        "<ce>                  orcs. We have bound it in spells to",
        "<ce>                   protect you from its evil effects.",
        "<ce>                  However, these spells will wear off",
        "<ce>                         in =traveltime_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Ah, this is the evil",
        "<ce>                        _evilitem_ that _qgiver_",
        "<ce>                       spoke of. I shall keep it",
        "<ce>                       here, where there are many",
        "<ce>                       defenses to keep it safe.",
        "<ce>                          _qgiver_ said that I",
        "<ce>                       should pay you _gold_ gold",
        "<ce>                       pieces for safe delivery."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The orcs have been attacking __qgiver_ caravans."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs finally got that _evilitem_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The _evilitem_ is safe from the hands of the orcs."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I heard that you got rid of the _evilitem_. Now, what can I help you with?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I trusted you with the _evilitem_ and look what happened."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_,",
        " in ___qgiver_, gave me an",
        " evil _evilitem_ to",
        " deliver to the ___dungeon_",
        " so that the orcs could not",
        " get it. I have =traveltime_ days",
        " to make the delivery."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       You must be the bearer of",
        "<ce>                       Manshrieker, the holy orc",
        "<ce>                        weapon of war. Kill the",
        "<ce>                        human! We must have that",
        "<ce>                              _evilitem_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>            The evil _evilitem_ sparks and disintegrates.",
        "<ce>                      You suddenly feel very sick."
      ]
    }
  ]
};
