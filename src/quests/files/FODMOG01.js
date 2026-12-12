// Translated from vendor/fortsofdaggerfall/FODMOG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMOG01",
  "title": "Open the Gates",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMOG01.txt",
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
      "head": "_opened_ task:",
      "do": [
        "fort gate opened at _fort_",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "fort lord slain at _fort_"
      ]
    },
    {
      "head": "_taken_ task:",
      "do": [
        "when _opened_ and _slain_",
        "log 1012 step 2"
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
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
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
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "change repute with _questgiver_ by -2",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>My soldiers are camped in the dark",
        "<ce>outside __fort_ in ____fort_, freezing,",
        "<ce>because the walls are too strong to",
        "<ce>storm. Get inside, raise the portcullis",
        "<ce>by night, and my men will do the rest.",
        "<ce>Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then my men go on waiting in the cold."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is on your map. The gate winch",
        "<ce>is in the gatehouse. Night only, %pcn:",
        "<ce>by day they would see us coming a mile",
        "<ce>off. =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>My men gave up and marched home, %pcn,",
        "<ce>cold and in a foul mood. The gate stayed",
        "<ce>shut."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>__fort_ is ours and its lord is dead. My",
        "<ce>men are still talking about the moment",
        "<ce>that gate went up. Well done. Take this."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal's soldiers wait",
        " outside __fort_ in ____fort_. I",
        " must raise its portcullis at",
        " night, then help take the fort.",
        " =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The gate of __fort_ is open and",
        " the Marshal's men are inside.",
        " Now its lord must fall."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " __fort_ is taken. Back to the",
        " Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The portcullis rises. Torches move in the",
        "<ce>dark - the Marshal's men!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>__fort_ still holds out,",
        "<ce>%pcn."
      ]
    }
  ]
};
