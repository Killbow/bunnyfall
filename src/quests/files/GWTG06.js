// Translated from src/quests/guildwork/GWTG06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG06",
  "title": "The Count's Portrait",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG06.txt",
  "cast": {
    "_reward_": {
      "item": "magic_item"
    },
    "_portrait_": {
      "item": "painting"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_2palace_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guard_": {
      "foe": "is 2 Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2palace_",
        "reveal _palace_",
        "log 1010 step 0",
        "place item _portrait_ at _palace_",
        "have _portrait_ set _taken_"
      ]
    },
    {
      "head": "variable _taken_",
      "do": []
    },
    {
      "head": "_2palace_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_grabbed_ task:",
      "do": [
        "when _taken_",
        "stop timer _2palace_",
        "log 1012 step 1",
        "pick one of _seen_ _unseen_"
      ]
    },
    {
      "head": "variable _unseen_",
      "do": []
    },
    {
      "head": "_seen_ task:",
      "do": [
        "say 1011",
        "legal repute -3",
        "create foe _guard_ every 1 minutes 1 times with 100% success"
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
        "toting _portrait_ and _qgiver_ clicked",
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
        "<ce>        There's a portrait in the palace at ___palace_",
        "<ce>        that a collector in Wayrest wants badly. He",
        "<ce>        doesn't care how. This one's for a senior member, and",
        "<ce>        it pays from the collector's own vault. In?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Palaces are a big step. Come back when you're",
        "<ce>                       ready."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The palace in ___palace_. The portrait hangs",
        "<ce>        somewhere inside. Take it and walk out. If the",
        "<ce>        guard sees you, run or fight, your choice. Bring",
        "<ce>        it here unharmed. You have =2palace_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The collector found someone faster. A shame."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The collector will be delighted. Here's his",
        "<ce>           payment. He asked me to say thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The court at ___palace_ is showing off a portrait. Some old ancestor of the ruler."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Somebody else stole the portrait from ___palace_. Not one of ours, they say."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "A portrait vanished from the court at ___palace_, right off the wall. The guard captain lost his post over it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The collector wants to know your name. I didn't",
        "<ce>                      give it."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We don't get many palace jobs. You wasted one."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild wants a portrait from the",
        " palace in ___palace_. I should take it and bring it",
        " back unharmed. I have =2palace_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        \"Thief! Guards!\" Someone saw you lift the frame."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have the portrait. I should take it back to the",
        " Thieves Guild in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        No portrait, no payment."
      ]
    }
  ]
};
