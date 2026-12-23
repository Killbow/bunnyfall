// Translated from src/quests/guildwork/GWDB04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWDB04",
  "title": "The Old Blood",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWDB04.txt",
  "cast": {
    "_reward_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_haunt_": {
      "place": "remote dungeon8"
    },
    "_2haunt_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_elder_": {
      "foe": "is Ancient_vampire"
    },
    "_thralls_": {
      "foe": "is 2 Vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2haunt_",
        "reveal _haunt_",
        "log 1010 step 0",
        "place foe _elder_ at _haunt_",
        "place foe _thralls_ at _haunt_"
      ]
    },
    {
      "head": "_2haunt_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _elder_ saying 1011",
        "stop timer _2haunt_",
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
        "when _qgclicked_ and _dead_",
        "give pc _reward_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        A vampire elder has been feeding on the",
        "<ce>        families of our clients. The Night Mother has",
        "<ce>        named him. Only a Speaker or better may take",
        "<ce>        this. The fee comes from our own hoard. Yes?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Wise, perhaps. He's very old."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He sleeps in __haunt_, in ____haunt_. He's",
        "<ce>        older than this city and twice as hard to kill.",
        "<ce>        End him and return. You have =2haunt_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He's moved on. The Night Mother is not pleased."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The Night Mother is pleased. Take this from our",
        "<ce>                    hoard. Wear it well."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "People keep going missing near __haunt_. Always at night.",
        "<--->",
        "They say something ancient sleeps in __haunt_. Even the bandits avoid it."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The disappearances near __haunt_ stopped. Then they started again, two towns over."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They say nobody goes missing near __haunt_ anymore. Whatever lived there is dead."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Even the Black Hand speaks your name now."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        The Night Mother does not ask twice."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood wants me to kill a vampire",
        " elder sleeping in __haunt_, in ____haunt_. I have",
        " =2haunt_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The elder crumbles to ash and old bones."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " The vampire elder is dead. I should report to the",
        " Dark Brotherhood."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        He still walks. Go."
      ]
    }
  ]
};
