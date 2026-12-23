// Translated from src/quests/guildwork/GWTG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG01",
  "title": "Eyes on the Table",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_partner_": {
      "person": "face 1 faction The_Thieves_Guild female"
    },
    "_tavern_": {
      "place": "local tavern"
    },
    "_limit_": {
      "clock": "5.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _limit_",
        "log 1010 step 0",
        "place npc _partner_ at _tavern_"
      ]
    },
    {
      "head": "_limit_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_ready_ task:",
      "do": [
        "clicked npc _partner_ say 1011",
        "log 1012 step 1"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "ql act cards-won 1"
      ]
    },
    {
      "head": "_lifted_ task:",
      "do": [
        "when _ready_ and _won_",
        "say 1013",
        "hide npc _partner_",
        "stop timer _limit_",
        "log 1014 step 2"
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
        "when _qgclicked_ and not _lifted_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _lifted_",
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
        "<ce>        We've got a job at _tavern_, here in town. A",
        "<ce>        rich mark drinks there, and one of ours wants",
        "<ce>        his purse. She needs the whole room looking the",
        "<ce>        other way. Your cut is _gold_ gold. In?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Shy? All right. Someone else plays tonight."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Go to _tavern_ and find _partner_. She'll tell",
        "<ce>        you when. Then sit down at a card table and win",
        "<ce>        a hand. Make it loud. When people watch a",
        "<ce>        winner, nobody watches their purse. You have",
        "<ce>                   =limit_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The mark left town. _partner_ is not happy."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Clean as a whistle. Here's your _gold_ gold.",
        "<ce>                 Don't spend it all here."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A rich merchant has been drinking at _tavern_ every night this week. Flashes his purse around."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The merchant at _tavern_ left town with his purse still on his belt."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Somebody at _tavern_ won a big hand at cards. Same night, a merchant lost his whole purse. Funny old world."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        _partner_ says you've got a winner's face."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        You were supposed to play cards. It's not hard."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild wants me to meet _partner_ at",
        " _tavern_ here in ___qgiver_. Then I need to win a",
        " hand of cards there so everyone watches the table",
        " while she lifts a merchant's purse. I have =limit_",
        " days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _partner_ doesn't look up from her drink.",
        "<ce>        \"Fat one by the fire. Go win something. Loudly.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _partner_ is ready. I need to win a hand of cards",
        " at a table here."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        As the table cheers your hand, you catch a",
        "<ce>        glimpse of _partner_ slipping out the door. She",
        "<ce>                       winks."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " _partner_ has the purse. I should go back to the",
        " Thieves Guild for my cut."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        No win, no cut. Go play."
      ]
    }
  ]
};
