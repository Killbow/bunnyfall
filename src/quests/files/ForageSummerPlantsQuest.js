// Translated from vendor/foraging/Quests/ForageSummerPlantsQuest.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "ForageSummerPlantsQuest",
  "title": "Forage for Plants",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/ForageSummerPlantsQuest.txt",
  "cast": {
    "_plant1_": {
      "item": "small_plant"
    },
    "_plant2_": {
      "item": "large_plant"
    },
    "_plant3_": {
      "item": "small_plant"
    },
    "_plant4_": {
      "item": "large_plant"
    },
    "_plant5_": {
      "item": "small_plant"
    },
    "_plant6_": {
      "item": "large_plant"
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
      "head": "_weakint_ task:",
      "do": [
        "when attribute Intelligence is at least 0"
      ]
    },
    {
      "head": "_evenint_ task:",
      "do": [
        "when attribute Intelligence is at least 40"
      ]
    },
    {
      "head": "_strongint_ task:",
      "do": [
        "when attribute Intelligence is at least 60"
      ]
    },
    {
      "head": "_verystrongint_ task:",
      "do": [
        "when attribute Intelligence is at least 80"
      ]
    },
    {
      "head": "_worstchanceint_ task:",
      "do": [
        "when _weakint_ and not _evenint_"
      ]
    },
    {
      "head": "_evenchanceint_ task:",
      "do": [
        "when _evenint_ and not _strongint_"
      ]
    },
    {
      "head": "_goodchanceint_ task:",
      "do": [
        "when _strongint_ and not _verystrongint_"
      ]
    },
    {
      "head": "_bestchanceint_ task:",
      "do": [
        "when _verystrongint_"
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
      "head": "_intweak_ task:",
      "do": [
        "when _worstchanceint_",
        "reduce player fatigue by 15",
        "raise time by 1:30",
        "pick one of _0plant_ _1plant_ _1plant_ _2plant_ _2plant_ _3plant_"
      ]
    },
    {
      "head": "_inteven_ task:",
      "do": [
        "when _evenchanceint_",
        "reduce player fatigue by 15",
        "raise time by 1:30",
        "pick one of _1plant_ _1plant_ _2plant_ _2plant_ _3plant_ _3plant_"
      ]
    },
    {
      "head": "_intgood_ task:",
      "do": [
        "when _goodchanceint_",
        "reduce player fatigue by 15",
        "raise time by 1:30",
        "pick one of _1plant_ _2plant_ _3plant_ _3plant_ _4plant_ _5plant_"
      ]
    },
    {
      "head": "_intbest_ task:",
      "do": [
        "when _bestchanceint_",
        "reduce player fatigue by 15",
        "raise time by 1:30",
        "pick one of _2plant_ _3plant_ _3plant_ _4plant_ _5plant_ _6plant_"
      ]
    },
    {
      "head": "_0plant_ task:",
      "do": [
        "say 1013"
      ]
    },
    {
      "head": "_1plant_ task:",
      "do": [
        "say 1014",
        "get item _plant1_",
        "make _plant1_ permanent"
      ]
    },
    {
      "head": "_2plant_ task:",
      "do": [
        "say 1015",
        "get item _plant1_",
        "make _plant1_ permanent",
        "get item _plant2_",
        "make _plant2_ permanent"
      ]
    },
    {
      "head": "_3plant_ task:",
      "do": [
        "say 1016",
        "get item _plant1_",
        "make _plant1_ permanent",
        "get item _plant2_",
        "make _plant2_ permanent",
        "get item _plant3_",
        "make _plant3_ permanent"
      ]
    },
    {
      "head": "_4plant_ task:",
      "do": [
        "say 1017",
        "get item _plant1_",
        "make _plant1_ permanent",
        "get item _plant2_",
        "make _plant2_ permanent",
        "get item _plant3_",
        "make _plant3_ permanent",
        "get item _plant4_",
        "make _plant4_ permanent"
      ]
    },
    {
      "head": "_5plant_ task:",
      "do": [
        "say 1036",
        "get item _plant1_",
        "make _plant1_ permanent",
        "get item _plant2_",
        "make _plant2_ permanent",
        "get item _plant3_",
        "make _plant3_ permanent",
        "get item _plant4_",
        "make _plant4_ permanent",
        "get item _plant5_",
        "make _plant4_ permanent"
      ]
    },
    {
      "head": "_6plant_ task:",
      "do": [
        "say 1037",
        "get item _plant1_",
        "make _plant1_ permanent",
        "get item _plant2_",
        "make _plant2_ permanent",
        "get item _plant3_",
        "make _plant3_ permanent",
        "get item _plant4_",
        "make _plant4_ permanent",
        "get item _plant5_",
        "make _plant4_ permanent",
        "get item _plant6_",
        "make _plant4_ permanent"
      ]
    },
    {
      "head": "_plantchopped_ task:",
      "do": [
        "when _0plant_ or _1plant_ or _2plant_ or _3plant_ or _4plant_ or _5plant_ or _6plant_"
      ]
    },
    {
      "head": "_bonusweak_ task:",
      "do": [
        "when _plantchopped_ and _worstchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonuseven_ task:",
      "do": [
        "when _plantchopped_ and _evenchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusgood_ task:",
      "do": [
        "when _plantchopped_ and _goodchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusbest_ task:",
      "do": [
        "when _plantchopped_ and _bestchanceluc_",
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
        "say 1018",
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
        "say 1019",
        "get item _armor_",
        "make _armor_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_magicitem_ task:",
      "do": [
        "say 1020",
        "get item _magic_",
        "make _magic_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_miscitem_ task:",
      "do": [
        "say 1021",
        "get item _misc_",
        "make _misc_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_flamableitem_ task:",
      "do": [
        "say 1022",
        "get item _flamable_",
        "make _flamable_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_trinketitem_ task:",
      "do": [
        "say 1023",
        "get item _trinket_",
        "make _trinket_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_bookitem_ task:",
      "do": [
        "say 1024",
        "get item _book_",
        "make _book_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_potionitem_ task:",
      "do": [
        "say 1025",
        "get item _potion_",
        "make _potion_ permanent",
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
      "head": "_coinsitem_ task:",
      "do": [
        "say 1028",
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
        "say 1034",
        "get item _mythic_",
        "make _mythic_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_mineralitem_ task:",
      "do": [
        "say 1035",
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
        "<ce> You could not find any suitable Plants to forage!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce> You successfully foraged some _plant1_!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce> You successfully foraged some _plant1_,",
        "<ce> and some _plant2_!"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce> You successfully foraged some _plant1_,",
        "<ce> some _plant2_ and some _plant3_!"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce> You successfully foraged some _plant1_,",
        "<ce> some _plant2_, some _plant3_",
        "<ce> and some _plant4_!"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _weapon_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _armor_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _magic_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _misc_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _flamable_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _trinket_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a copy of the book",
        "<ce> _book_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _potion_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon a _map_",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon _coins_ coins",
        "<ce> that someone must have lost or discarded."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon some _organ_."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon some _skin_."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon some _mythic_."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce> While foraging for Plant Ingredients,",
        "<ce> you chanced upon some _mineral_."
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce> You successfully foraged some _plant1_,",
        "<ce> some _plant2_, some _plant3_,",
        "<ce> some _plant4_ and some _plant5_!"
      ]
    },
    {
      "id": 1037,
      "lines": [
        "<ce> You successfully foraged some _plant1_,",
        "<ce> some _plant2_, some _plant3_,",
        "<ce> some _plant4_, some _plant5_",
        "<ce> and some _plant6_!"
      ]
    }
  ]
};
