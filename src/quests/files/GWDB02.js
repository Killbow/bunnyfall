// Translated from src/quests/guildwork/GWDB02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWDB02",
  "title": "The Witness",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWDB02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "remote house1"
    },
    "_2house_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_bard_": {
      "foe": "is Bard"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2house_",
        "reveal _house_",
        "log 1010 step 0",
        "place foe _bard_ at _house_"
      ]
    },
    {
      "head": "_2house_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_begs_ task:",
      "do": [
        "injured _bard_",
        "restrain foe _bard_",
        "ask 1011 choices 1012 _finish_ 1013 _spare_"
      ]
    },
    {
      "head": "_finish_ task:",
      "do": [
        "say 1014",
        "unrestrain foe _bard_"
      ]
    },
    {
      "head": "_spare_ task:",
      "do": [
        "say 1015",
        "remove foe _bard_",
        "stop timer _2house_",
        "log 1019 step 1"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _bard_ saying 1016",
        "stop timer _2house_",
        "log 1017 step 1"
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
        "when _qgclicked_ and not _dead_ and not _spare_",
        "say 1020",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _dead_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_scold_ task:",
      "do": [
        "when _qgclicked_ and _spare_",
        "say 1018",
        "change repute with _qgiver_ by -10",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        One of our contracts was seen. A bard, of all",
        "<ce>        things. He's hiding in ___house_ and writing",
        "<ce>        it all down for the guard. Silence him. The fee",
        "<ce>                is _gold_ gold. Yes?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then hope he doesn't write your name too."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He's at _house_ in ___house_. He isn't a",
        "<ce>        fighter. He'll beg. Don't listen. You have",
        "<ce>                   =2house_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The bard reached the guard. We've lost a safe",
        "<ce>             house because of it. Sithis is displeased."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The bard sings no more. Here's your fee."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a bard staying at _house_ who won't come out, not even to perform."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The guard raided a cellar full of daggers and black robes. A bard tipped them off, they say."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That bard at _house_ never came out again. They found his songbook burned in the fireplace."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        His notes burned with him. Good."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Mercy is a luxury we can't afford."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood wants me to kill a bard who",
        " saw one of their contracts. He's hiding at _house_",
        " in ___house_. I have =2house_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The bard drops his knife and throws up his",
        "<ce>        hands. \"Please! I'll burn the notes. I'll leave",
        "<ce>        the Bay. I never saw anything. Please.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        Finish the contract."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Let him go, and tell the Brotherhood he got away."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        He sees it in your eyes, and grabs his knife",
        "<ce>                         again."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        He runs for the door and is gone. You hope he",
        "<ce>                   meant what he said."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        The bard is dead."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " The bard is dead. I should report to the Dark",
        " Brotherhood."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>        Got away? From you? Don't insult me. You let",
        "<ce>        him go. Sithis will remember this, and so will I."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " I let the bard go. The Brotherhood won't pay, and",
        " they won't be pleased."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        The bard still breathes."
      ]
    }
  ]
};
