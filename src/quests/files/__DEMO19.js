// Translated from vendor/dfu-quests/Quests/__DEMO19.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO19",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO19.txt",
  "cast": {
    "_lostdung_": {
      "place": "remote dungeon anyInfo 1011"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "pc at _lostdung_ set _S.00_"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "say 1012",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>            Interested in a test of your pathfinding abilities?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                Well, seems like you never know the right way, isn't it?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Excellent! I would like to test if you are able to find ___lostdung_ on your own.",
        "<ce>             Do not expect help from me except for the one tip",
        "<ce>             to ask peasants about some information where ___lostdung_ might",
        "<ce>             be found."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I was asked to find ___lostdung_ on my own.",
        " The only advise I was given was to ask peasants",
        " if they could provide some information about",
        " where I might be able to find it."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "I only know that ___lostdung_ is a dangerous place.",
        "<--->",
        "You might want to look %di of this place.",
        "<--->",
        "You want to find ___lostdung_? It is %di of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "You have finally found ___lostdung_!"
      ]
    }
  ]
};
