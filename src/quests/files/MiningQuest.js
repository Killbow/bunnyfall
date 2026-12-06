// Translated from vendor/foraging/Quests/MiningQuest.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "MiningQuest",
  "title": "Mine for Gems or Elements",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/MiningQuest.txt",
  "cast": {
    "_element1_": {
      "item": "element"
    },
    "_element2_": {
      "item": "element"
    },
    "_element3_": {
      "item": "element"
    },
    "_element4_": {
      "item": "element"
    },
    "_gem1_": {
      "item": "gem"
    },
    "_gem2_": {
      "item": "gem"
    },
    "_gem3_": {
      "item": "gem"
    },
    "_gem4_": {
      "item": "gem"
    },
    "_weapon_": {
      "item": "weapon"
    },
    "_armor_": {
      "item": "armor"
    },
    "_magic_": {
      "item": "magic_item"
    },
    "_misc_": {
      "item": "misc"
    },
    "_flamable_": {
      "item": "flamable"
    },
    "_trinket_": {
      "item": "trinket"
    },
    "_book_": {
      "item": "book"
    },
    "_potion_": {
      "item": "potion"
    },
    "_map_": {
      "item": "random_map"
    },
    "_coins_": {
      "item": "gold range 1 to 8"
    },
    "_organ_": {
      "item": "organs"
    },
    "_skin_": {
      "item": "skin"
    },
    "_mythic_": {
      "item": "mythic"
    },
    "_mineral_": {
      "item": "mineral"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "pc at any dungeon5 set _atmine_",
        "pick one of _gems_ _elements_"
      ]
    },
    {
      "head": "variable _atmine_",
      "do": []
    },
    {
      "head": "variable _gems_",
      "do": []
    },
    {
      "head": "variable _elements_",
      "do": []
    },
    {
      "head": "_desert_ task:",
      "do": [
        "climate desert"
      ]
    },
    {
      "head": "_desert2_ task:",
      "do": [
        "climate desert2"
      ]
    },
    {
      "head": "_mountain_ task:",
      "do": [
        "climate mountain"
      ]
    },
    {
      "head": "_mountainwoods_ task:",
      "do": [
        "climate mountainwoods"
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
      "head": "_elementsbounty_ task:",
      "do": [
        "when _elements_ and _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_",
        "reduce player fatigue by 25",
        "raise time by 2:00",
        "pick one of _1element_ _2element_ _3element_ _4element_ _4element_"
      ]
    },
    {
      "head": "_gemsbounty_ task:",
      "do": [
        "when _gems_ and _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_",
        "reduce player fatigue by 25",
        "raise time by 2:00",
        "pick one of _1gem_ _2gem_ _3gem_ _4gem_ _4gem_"
      ]
    },
    {
      "head": "_elementsscare_ task:",
      "do": [
        "when _elements_ and not _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_",
        "reduce player fatigue by 25",
        "raise time by 2:00",
        "pick one of _0element_ _1element_ _2element_ _2element_ _3element_"
      ]
    },
    {
      "head": "_gemsscare_ task:",
      "do": [
        "when _gems_ and not _desert_ or _desert2_ or _mountain_ or _mountainwoods_ or _atmine_",
        "reduce player fatigue by 25",
        "raise time by 2:00",
        "pick one of _0gem_ _1gem_ _2gem_ _2gem_ _3gem_"
      ]
    },
    {
      "head": "_0element_ task:",
      "do": [
        "say 1013"
      ]
    },
    {
      "head": "_1element_ task:",
      "do": [
        "say 1014",
        "get item _element1_",
        "make _element1_ permanent"
      ]
    },
    {
      "head": "_2element_ task:",
      "do": [
        "say 1015",
        "get item _element1_",
        "make _element1_ permanent",
        "get item _element2_",
        "make _element2_ permanent"
      ]
    },
    {
      "head": "_3element_ task:",
      "do": [
        "say 1016",
        "get item _element1_",
        "make _element1_ permanent",
        "get item _element2_",
        "make _element2_ permanent",
        "get item _element3_",
        "make _element3_ permanent"
      ]
    },
    {
      "head": "_4element_ task:",
      "do": [
        "say 1017",
        "get item _element1_",
        "make _element1_ permanent",
        "get item _element2_",
        "make _element2_ permanent",
        "get item _element3_",
        "make _element3_ permanent",
        "get item _element4_",
        "make _element4_ permanent"
      ]
    },
    {
      "head": "_0gem_ task:",
      "do": [
        "say 1013"
      ]
    },
    {
      "head": "_1gem_ task:",
      "do": [
        "say 1018",
        "get item _gem1_",
        "make _gem1_ permanent"
      ]
    },
    {
      "head": "_2gem_ task:",
      "do": [
        "say 1019",
        "get item _gem1_",
        "make _gem1_ permanent",
        "get item _gem2_",
        "make _gem2_ permanent"
      ]
    },
    {
      "head": "_3gem_ task:",
      "do": [
        "say 1020",
        "get item _gem1_",
        "make _gem1_ permanent",
        "get item _gem2_",
        "make _gem2_ permanent",
        "get item _gem3_",
        "make _gem3_ permanent"
      ]
    },
    {
      "head": "_4gem_ task:",
      "do": [
        "say 1021",
        "get item _gem1_",
        "make _gem1_ permanent",
        "get item _gem2_",
        "make _gem2_ permanent",
        "get item _gem3_",
        "make _gem3_ permanent",
        "get item _gem4_",
        "make _gem4_ permanent"
      ]
    },
    {
      "head": "_mined_ task:",
      "do": [
        "when _0element_ or _1element_ or _2element_ or _3element_ or _4element_ or _0gem_ or _1gem_ or _2gem_ or _3gem_ or _4gem_"
      ]
    },
    {
      "head": "_bonusweak_ task:",
      "do": [
        "when _mined_ and _worstchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonuseven_ task:",
      "do": [
        "when _mined_ and _evenchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusgood_ task:",
      "do": [
        "when _mined_ and _goodchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusbest_ task:",
      "do": [
        "when _mined_ and _bestchanceluc_",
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
        "pick one of _randomingredient_ _randomingredient_ _randomingredient_ _randomingredient_ _randomitem_"
      ]
    },
    {
      "head": "_randomitem_ task:",
      "do": [
        "pick one of _weaponitem_ _armoritem_ _magicitem_ _bookitem_ _potionitem_ _mapitem_ _miscitem_"
      ]
    },
    {
      "head": "_randomingredient_ task:",
      "do": [
        "pick one of _coinsitem_ _flamableitem_ _flamableitem_ _organitem_ _skinitem_ _mythicitem_ _mineralitem_ _trinketitem_"
      ]
    },
    {
      "head": "_weaponitem_ task:",
      "do": [
        {
          "raw": "update-quest-item _weapon_ Leveled"
        },
        "say 1022",
        "get item _weapon_",
        "make _weapon_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_armoritem_ task:",
      "do": [
        {
          "raw": "update-quest-item _armor_ Leveled"
        },
        "say 1023",
        "get item _armor_",
        "make _armor_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_magicitem_ task:",
      "do": [
        "say 1024",
        "get item _magic_",
        "make _magic_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_miscitem_ task:",
      "do": [
        "say 1025",
        "get item _misc_",
        "make _misc_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_flamableitem_ task:",
      "do": [
        "say 1026",
        "get item _flamable_",
        "make _flamable_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_trinketitem_ task:",
      "do": [
        "say 1027",
        "get item _trinket_",
        "make _trinket_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_bookitem_ task:",
      "do": [
        "say 1028",
        "get item _book_",
        "make _book_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_potionitem_ task:",
      "do": [
        "say 1029",
        "get item _potion_",
        "make _potion_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_mapitem_ task:",
      "do": [
        "say 1030",
        "get item _map_",
        "make _map_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_coinsitem_ task:",
      "do": [
        "say 1031",
        "get item _coins_",
        "make _coins_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_organitem_ task:",
      "do": [
        "say 1032",
        "get item _organ_",
        "make _organ_ permanent",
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
      "head": "_mythicitem_ task:",
      "do": [
        "say 1038",
        "get item _mythic_",
        "make _mythic_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_mineralitem_ task:",
      "do": [
        "say 1039",
        "get item _mineral_",
        "make _mineral_ permanent",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1013,
      "lines": [
        "<ce> Despite spending some time mining intensively,",
        "<ce> you were unable to successfully mine anything of worth!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _element1_!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _element1_",
        "<ce> and some _element2_!"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _element1_,",
        "<ce> some _element2_ and some _element3_!"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _element1_,",
        "<ce> some _element2_, some _element3_",
        "<ce> and some _element4_!"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _gem1_!"
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _gem1_",
        "<ce> and some _gem2_!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _gem1_,",
        "<ce> some _gem2_ and some _gem3_!"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce> Spending some time mining intensively,",
        "<ce> you were able to find some _gem1_,",
        "<ce> some _gem2_, some _gem3_",
        "<ce> and some _gem4_!"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _weapon_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _armor_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _magic_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _misc_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _flamable_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _trinket_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a copy of the book",
        "<ce> _book_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1029,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _potion_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon a _map_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon _coins_ coins",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon some _organ_."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon some _skin_."
      ]
    },
    {
      "id": 1038,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon some _mythic_."
      ]
    },
    {
      "id": 1039,
      "lines": [
        "<ce> While undertaking your mining work,",
        "<ce> you chanced upon some _mineral_."
      ]
    }
  ]
};
