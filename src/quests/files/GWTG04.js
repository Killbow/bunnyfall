// Translated from src/quests/guildwork/GWTG04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG04",
  "title": "Loose Lips",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG04.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_extra_": {
      "item": "gold range 350 to 450"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_rat_": {
      "person": "face 1 group Resident2 male"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_2tavern_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2tavern_",
        "log 1010 step 0",
        "place npc _rat_ at _tavern_"
      ]
    },
    {
      "head": "_2tavern_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_found_ task:",
      "do": [
        "clicked npc _rat_",
        "start task _askhim_"
      ]
    },
    {
      "head": "_askhim_ task:",
      "do": [
        "ask 1011 choices 1012 _scared_ 1013 _offer_"
      ]
    },
    {
      "head": "_offer_ task:",
      "do": [
        "pay 300 money do _bought_ otherwise do _broke_"
      ]
    },
    {
      "head": "_broke_ task:",
      "do": [
        "say 1016",
        "start task _scared_"
      ]
    },
    {
      "head": "_scared_ task:",
      "do": [
        "say 1014",
        "start task _gone_"
      ]
    },
    {
      "head": "_bought_ task:",
      "do": [
        "say 1015",
        "start task _gone_"
      ]
    },
    {
      "head": "_gone_ task:",
      "do": [
        "hide npc _rat_",
        "stop timer _2tavern_",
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
        "when _qgclicked_ and not _gone_",
        "say 1018",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_payscared_ task:",
      "do": [
        "when _qgclicked_ and _scared_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_paybought_ task:",
      "do": [
        "when _qgclicked_ and _bought_",
        "say 1019",
        "give pc _extra_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        One of our fences in ___rat_ has been talking",
        "<ce>        to the guard. Names, places. It has to stop",
        "<ce>        before someone hangs. It pays _gold_ gold.",
        "<ce>                   Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Hope your name isn't on his list."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        His name is _rat_. He drinks at _tavern_ in",
        "<ce>        ___rat_. Make him stop talking. Scare him, pay",
        "<ce>        him, I don't care how. Just make sure he keeps",
        "<ce>        his mouth shut. You have =2tavern_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        _rat_ gave them three more names. Two of ours",
        "<ce>                  are in a cell now."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        He's gone quiet. Good. Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The guard captain's been very pleased with himself lately. Says he has a new friend."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The guard took two thieves out of a cellar last night. Someone talked."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That fellow who drinks at _tavern_ left town in a hurry. Took nothing with him."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Nobody's been arrested all week. Nice and quiet."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Two of ours are in a cell because of you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild wants me to stop a fence named",
        " _rat_ from talking to the guard. He drinks at",
        " _tavern_ in ___rat_. I can scare him off or pay",
        " him off. I have =2tavern_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _rat_ sees you coming and his face falls. \"Look,",
        "<ce>        they had me in a cell,\" he says. \"They said I'd",
        "<ce>        hang. What was I supposed to do?\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        Tell him what the guild does to people who talk."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Pay him 300 gold to leave the Bay."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        He goes white. \"I'm leaving. Tonight. Tell them",
        "<ce>        I'm gone.\" He doesn't finish his drink."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        He counts the coins twice. \"There's a ship to",
        "<ce>        Wayrest in the morning. I'll be on it. Thank you.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        You don't have 300 gold. So you lean in and tell",
        "<ce>        him what the guild does to people who talk."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " _rat_ is leaving the Bay. I should report to the",
        " Thieves Guild in ___qgiver_."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>        He's still talking. Go see to it."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>        Paying the rat? Soft. But it worked, and the",
        "<ce>        guard didn't see a body. Here's a little extra",
        "<ce>                 for your trouble."
      ]
    }
  ]
};
