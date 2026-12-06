// Translated from vendor/foraging/Quests/FishingQuest.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FishingQuest",
  "title": "Let's Go Fishing!",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/FishingQuest.txt",
  "cast": {
    "_pearl_": {
      "item": "pearl"
    },
    "_roottendrils_": {
      "item": "root_tendrils"
    },
    "_map_": {
      "item": "random_map"
    },
    "_skin_": {
      "item": "skin"
    },
    "_mark_": {
      "item": "mark"
    },
    "_clothamulet_": {
      "item": "cloth_amulet"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "reduce player fatigue by 10"
      ]
    },
    {
      "head": "_weakluc_ task:",
      "do": [
        "when attribute Luck is at least 0"
      ]
    },
    {
      "head": "_evenluc_ task:",
      "do": [
        "when attribute Luck is at least 40"
      ]
    },
    {
      "head": "_strongluc_ task:",
      "do": [
        "when attribute Luck is at least 60"
      ]
    },
    {
      "head": "_verystrongluc_ task:",
      "do": [
        "when attribute Luck is at least 80"
      ]
    },
    {
      "head": "_worstchanceluc_ task:",
      "do": [
        "when _weakluc_ and not _evenluc_"
      ]
    },
    {
      "head": "_evenchanceluc_ task:",
      "do": [
        "when _evenluc_ and not _strongluc_"
      ]
    },
    {
      "head": "_goodchanceluc_ task:",
      "do": [
        "when _strongluc_ and not _verystrongluc_"
      ]
    },
    {
      "head": "_bestchanceluc_ task:",
      "do": [
        "when _verystrongluc_"
      ]
    },
    {
      "head": "_bonusweak_ task:",
      "do": [
        "when _worstchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonuseven_ task:",
      "do": [
        "when _evenchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusgood_ task:",
      "do": [
        "when _goodchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusbest_ task:",
      "do": [
        "when _bestchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_0bonus_ task:",
      "do": [
        "end quest"
      ]
    },
    {
      "head": "_1bonus_ task:",
      "do": [
        "pick one of _pearlitem_ _pearlitem_ _roottendrilitem_ _roottendrilitem_ _mapitem_ _skinitem_ _skinitem_ _markitem_ _clothamuletitem_"
      ]
    },
    {
      "head": "_pearlitem_ task:",
      "do": [
        "say 1024",
        "get item _pearl_",
        "make _pearl_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_roottendrilitem_ task:",
      "do": [
        "say 1025",
        "get item _roottendrils_",
        "make _roottendrils_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_mapitem_ task:",
      "do": [
        "say 1026",
        "get item _map_",
        "make _map_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_skinitem_ task:",
      "do": [
        "say 1033",
        "get item _skin_",
        "make _skin_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_markitem_ task:",
      "do": [
        "say 1034",
        "get item _mark_",
        "make _mark_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_clothamuletitem_ task:",
      "do": [
        "say 1035",
        "get item _clothamulet_",
        "make _clothamulet_ permanent",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1024,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you managed to trawl up a _pearl_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you managed to trawl up a _roottendrils_"
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you chanced upon a _map_",
        "<ce> that was floating among the useless flotsum."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you chanced upon some _skin_.",
        "<ce> that was floating among the useless flotsum."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you chanced upon a _mark_.",
        "<ce> that was floating among the useless flotsum."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce> While drawing your Fishing Net back in,",
        "<ce> you chanced upon a _clothamulet_.",
        "<ce> that was floating among the useless flotsum."
      ]
    }
  ]
};
