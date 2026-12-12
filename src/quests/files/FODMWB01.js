// Translated from vendor/fortsofdaggerfall/FODMWB01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMWB01",
  "title": "Break the Warband",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMWB01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodQuestFort"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "fort lord slain at _fort_",
        "say 1020",
        "legal repute +2",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "toting fort head for _fort_ and _questgiver_ clicked",
        "stop timer _deadline_",
        "take fort head for _fort_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "change repute with _questgiver_ by -2",
        "end quest"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _success_",
        "say 1030",
        "clear _qgclicked_ _notyet_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>A warband has dug itself into __fort_ in",
        "<ce>____fort_. Their lord sits in the keep",
        "<ce>like a spider, and as long as he",
        "<ce>breathes, every road for miles is his.",
        "<ce>Cut him down and bring me his head; the",
        "<ce>rest of that rabble will scatter on",
        "<ce>their own. Will you take the commission?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Hm. I took you for someone with more",
        "<ce>stomach. No matter, there are others."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Good. __fort_ lies in ____fort_; I have",
        "<ce>marked it on your map. Their lord rarely",
        "<ce>leaves his keep, so you will have to go",
        "<ce>in after him. You have =deadline_ days,",
        "<ce>%pcn. After that I send the garrison,",
        "<ce>and I would rather not."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>%pcn. In the end I had to send the",
        "<ce>garrison to __fort_, and I buried good",
        "<ce>men because of it. I will not forget",
        "<ce>that."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>So that is the face that held my roads.",
        "<ce>Ugly fellow. His band is already",
        "<ce>scattering, %pcn, and the merchants will",
        "<ce>sleep easier. Take this. You have earned",
        "<ce>every coin."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>They say a warband has dug in at",
        "<ce>__fort_, and the Marshal wants",
        "<ce>it broken."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>The band at __fort_ lost its",
        "<ce>lord. The ones left ran for the hills."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I was sent by _questgiver_",
        " to __fort_ in ____fort_ to kill",
        " the lord of its warband and",
        " bring back his head. I have",
        " =deadline_ days to do it."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The lord of __fort_ is dead.",
        " I must take his head to",
        " _questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The lord of __fort_ is dead.",
        "<ce>Take his head to the Marshal."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>No head, no pay, %pcn. Show me the lord",
        "<ce>of __fort_ and we will talk."
      ]
    }
  ]
};
