// Translated from vendor/dfu-quests/Quests/__DEMO18.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO18",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO18.txt",
  "cast": {
    "_thief_": {
      "person": "face 81 faction The_Thieves_Guild anyInfo 1011"
    },
    "_tavern_": {
      "place": "local tavern"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _thief_ ",
        "log 1010 step 0  ",
        "create npc _thief_ ",
        "place npc _thief_ at _tavern_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>            There is quite a talk lately about a mysterious person. Would you be willing to find out more about the rumors?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                I am sorry to hear that. I understand,",
        "<ce>                  of course, but it is disappointing."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             That's good to hear. You need to ask around for news and rumors..."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_thief_ is in town. You should try to meet %g2. Just ask around where you can find _thief_.",
        "<--->",
        "There are rumors about a mysterious person in town, but unfortunately I cannot provide a name."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I need to ask around for news and rumors about a mysterious person"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_thief_ was said to be a master thief.",
        "<--->",
        "_thief_ does all of the thieves guild footwork.",
        "<--->",
        "The _thief_ is that =thief_ down at _tavern_."
      ]
    }
  ]
};
