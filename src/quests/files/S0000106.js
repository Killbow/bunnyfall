// Translated from vendor/dfu-quests/Quests/S0000106.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000106",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000106.txt",
  "sheet": {
    "objectives": [
      {
        "id": "renown",
        "text": "Take up the renown the King of Worms promised you",
        "done": {
          "task": "_delay_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "adored",
        "text": "The King of Worms kept his word: the guilds, temples and crowns of the Bay all hold you in high regard.",
        "on": {
          "task": "_delay_"
        },
        "pay": "own"
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_gothryd_": {
      "person": "named King_Gothryd atHome"
    },
    "_eadwyre_": {
      "person": "named King_Eadwyre atHome"
    },
    "_akorithi_": {
      "person": "face 240 named Queen_Akorithi atHome"
    },
    "_magesguild_": {
      "person": "face 97 faction The_Mages_Guild remote"
    },
    "_fightersguild_": {
      "person": "face 72 faction The_Fighters_Guild remote"
    },
    "_thievesguild_": {
      "person": "face 1 faction The_Thieves_Guild remote"
    },
    "_darkbrother_": {
      "person": "face 201 faction The_Dark_Brotherhood remote"
    },
    "_kynareth_": {
      "person": "face 1 faction The_Temple_of_Kynareth remote"
    },
    "_stendarr_": {
      "person": "face 217 faction The_Temple_of_Stendarr remote"
    },
    "_julianos_": {
      "person": "faction The_School_of_Julianos remote"
    },
    "_mara_": {
      "person": "face 1 faction The_Benevolence_of_Mara remote"
    },
    "_dibella_": {
      "person": "face 1 faction The_House_of_Dibella remote"
    },
    "_akatosh_": {
      "person": "face 97 faction The_Akatosh_Chantry remote"
    },
    "_arkay_": {
      "person": "face 1 faction The_Order_of_Arkay remote"
    },
    "_zen_": {
      "person": "face 1 faction The_Resolution_of_Z'en remote"
    },
    "_merchants_": {
      "person": "face 1 faction The_Merchants remote"
    },
    "_delay_": {
      "clock": "00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _delay_ "
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "change repute with _akatosh_ by +100 ",
        "change repute with _akorithi_ by +100 ",
        "change repute with _arkay_ by +100 ",
        "change repute with _darkbrother_ by +100 ",
        "change repute with _dibella_ by +100 ",
        "change repute with _eadwyre_ by +100 ",
        "change repute with _fightersguild_ by +100 ",
        "change repute with _gothryd_ by +100 ",
        "change repute with _julianos_ by +100 ",
        "change repute with _kynareth_ by +100 ",
        "change repute with _magesguild_ by +100 ",
        "change repute with _mara_ by +100 ",
        "change repute with _merchants_ by +100 ",
        "change repute with _stendarr_ by +100 ",
        "change repute with _thievesguild_ by +100 ",
        "change repute with _zen_ by +100 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": []
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": []
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": []
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": []
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": []
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": []
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": []
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": []
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": []
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": []
    }
  ]
};
