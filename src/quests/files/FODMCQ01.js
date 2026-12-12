// Translated from vendor/fortsofdaggerfall/FODMCQ01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMCQ01",
  "title": "The Conquest",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMCQ01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodQuestFort"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "reveal _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_taken_ task:",
      "do": [
        "fort conquered _fort_",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _qgclicked_ and _taken_",
        "give pc _reward_",
        "change repute with _questgiver_ by +8",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _taken_",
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
        "<ce>__fort_ in ____fort_ would serve this",
        "<ce>realm far better than it serves its",
        "<ce>masters now. I mean to take it. A band",
        "<ce>of my soldiers is already on the road.",
        "<ce>Lead them, and take it for us. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then my soldiers go without you."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Go to __fort_. If brigands or orcs hold",
        "<ce>it, kill their chief. If it is a lord's",
        "<ce>town, beat the lord until he yields.",
        "<ce>This is war, not murder, though his",
        "<ce>realm will not love you for it. Then",
        "<ce>come back to me."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>__fort_ is lost to us, and so are good",
        "<ce>soldiers."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>__fort_ is ours! In a few days our",
        "<ce>soldiers and one of our lords will hold",
        "<ce>it under our banners. %oth, well done,",
        "<ce>%pcn. Here is your share."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants __fort_ in",
        " ____fort_ taken for his realm.",
        " His soldiers are fighting there.",
        " Kill its chief, or beat its lord",
        " until he yields."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " __fort_ is taken. I should tell",
        " the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>__fort_ is taken. Its banners",
        "<ce>come down."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>__fort_ still stands against us,",
        "<ce>%pcn."
      ]
    }
  ]
};
