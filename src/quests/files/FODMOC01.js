// Translated from vendor/fortsofdaggerfall/FODMOC01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMOC01",
  "title": "The Occupied Town",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMOC01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_rumour_": {
      "item": "letter"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_town_": {
      "place": "remote hamlet"
    },
    "_band_": {
      "foe": "is 4 Knight"
    },
    "_leader_": {
      "foe": "is Knight"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        {
          "raw": "fort occupy _town_ with _band_ under _leader_ asked about as _rumour_"
        },
        "start timer _deadline_",
        "reveal _town_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_freed_ task:",
      "do": [
        {
          "raw": "fort routed _band_ and _leader_"
        },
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
        "when _qgclicked_ and _freed_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _freed_",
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
        "<ce>A band of soldiers out of =band_ has",
        "<ce>seized __town_, a hamlet of ours, and",
        "<ce>they are treating it as their own. They",
        "<ce>are led by a hardened captain, a strong",
        "<ce>warrior by all accounts. Drive them out,",
        "<ce>every last one of them, and you will be",
        "<ce>paid. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then __town_ waits for",
        "<ce>a braver blade."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Go to __town_. Kill the captain and",
        "<ce>every one of his men, then come back to",
        "<ce>me. You have =deadline_ days, and the",
        "<ce>folk there have little patience left."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>__town_ is still in the",
        "<ce>hands of =band_. Too slow,",
        "<ce>%pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>__town_ is ours again. The villagers",
        "<ce>have already sent their thanks. Well",
        "<ce>done. Here is your pay."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " Soldiers out of =band_ hold",
        " __town_, led by a hardened captain.",
        " The Marshal wants every one of",
        " them dead within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " __town_ is free. I should tell",
        " the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The last of the =band_",
        "<ce>soldiers falls. __town_",
        "<ce>is free."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>=band_ soldiers still hold",
        "<ce>__town_, %pcn."
      ]
    }
  ]
};
