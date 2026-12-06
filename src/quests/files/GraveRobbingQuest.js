// Translated from vendor/foraging/Quests/GraveRobbingQuest.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GraveRobbingQuest",
  "title": "Grave Robbing!",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/GraveRobbingQuest.txt",
  "cast": {
    "_loot1_": {
      "item": "skin"
    },
    "_loot2_": {
      "item": "religious"
    },
    "_loot3_": {
      "item": "organs"
    },
    "_loot4_": {
      "item": "trinket"
    },
    "_loot5_": {
      "item": "trinket"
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
    "_potion_": {
      "item": "potion"
    },
    "_book_": {
      "item": "book"
    },
    "_body_": {
      "item": "dead_body"
    },
    "_mensclothing_": {
      "item": "mens_clothing"
    },
    "_womensclothing_": {
      "item": "womens_clothing"
    },
    "_ghost_": {
      "foe": "is Ghost"
    },
    "_wraith_": {
      "foe": "is Wraith"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "reduce player fatigue by 30",
        "raise time by 2:00",
        "pick one of _0loot_ _1loot_ _2loot_ _3loot_ _4loot_ _5loot_"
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
      "head": "variable _0loot_ ",
      "do": []
    },
    {
      "head": "_foundnothing_ task:",
      "do": [
        "when _0loot_ and _0bonus_",
        "say 1013"
      ]
    },
    {
      "head": "_1loot_ task:",
      "do": [
        "say 1014",
        "get item _loot1_",
        "make _loot1_ permanent"
      ]
    },
    {
      "head": "_2loot_ task:",
      "do": [
        "say 1015",
        "get item _loot1_",
        "make _loot1_ permanent",
        "get item _loot2_",
        "make _loot2_ permanent"
      ]
    },
    {
      "head": "_3loot_ task:",
      "do": [
        "say 1016",
        "get item _loot1_",
        "make _loot1_ permanent",
        "get item _loot2_",
        "make _loot2_ permanent",
        "get item _loot3_",
        "make _loot3_ permanent"
      ]
    },
    {
      "head": "_4loot_ task:",
      "do": [
        "say 1017",
        "get item _loot1_",
        "make _loot1_ permanent",
        "get item _loot2_",
        "make _loot2_ permanent",
        "get item _loot3_",
        "make _loot3_ permanent",
        "get item _loot4_",
        "make _loot4_ permanent"
      ]
    },
    {
      "head": "_5loot_ task:",
      "do": [
        "say 1018",
        "get item _loot1_",
        "make _loot1_ permanent",
        "get item _loot2_",
        "make _loot2_ permanent",
        "get item _loot3_",
        "make _loot3_ permanent",
        "get item _loot4_",
        "make _loot4_ permanent",
        "get item _loot5_",
        "make _loot5_ permanent"
      ]
    },
    {
      "head": "_looted_ task:",
      "do": [
        "when _0loot_ or _1loot_ or _2loot_ or _3loot_ or _4loot_ or _5loot_",
        "pick one of _disturb_ _notdisturb_ _notdisturb_ _notdisturb_ _notdisturb_"
      ]
    },
    {
      "head": "_disturb_ task:",
      "do": [
        "pick one of _ghostdisturbed_ _ghostdisturbed_ _ghostdisturbed_ _wraithdisturbed_"
      ]
    },
    {
      "head": "_ghostdisturbed_ task:",
      "do": [
        "say 1036",
        "create foe _ghost_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_wraithdisturbed_ task:",
      "do": [
        "say 1036",
        "create foe _wraith_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "variable _notdisturb_",
      "do": []
    },
    {
      "head": "_bonusweak_ task:",
      "do": [
        "when _looted_ and _worstchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonuseven_ task:",
      "do": [
        "when _looted_ and _evenchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusgood_ task:",
      "do": [
        "when _looted_ and _goodchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_"
      ]
    },
    {
      "head": "_bonusbest_ task:",
      "do": [
        "when _looted_ and _bestchanceluc_",
        "pick one of _0bonus_ _0bonus_ _0bonus_ _0bonus_ _1bonus_ _1bonus_ _1bonus_ _1bonus_"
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
        "pick one of _weaponitem_ _armoritem_ _magicitem_ _potionitem_ _bookitem_ _bodyitem_ _mensitem_ _womensitem_"
      ]
    },
    {
      "head": "_weaponitem_ task:",
      "do": [
        {
          "raw": "update-quest-item _weapon_ Leveled"
        },
        "say 1024",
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
        "say 1025",
        "get item _armor_",
        "make _armor_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_magicitem_ task:",
      "do": [
        "say 1026",
        "get item _magic_",
        "make _magic_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_potionitem_ task:",
      "do": [
        "say 1027",
        "get item _potion_",
        "make _potion_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_bookitem_ task:",
      "do": [
        "say 1030",
        "get item _book_",
        "make _book_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_bodyitem_ task:",
      "do": [
        "say 1033",
        "get item _body_",
        "make _body_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_mensitem_ task:",
      "do": [
        "say 1034",
        "get item _mensclothing_",
        "make _mensclothing_ permanent",
        "end quest"
      ]
    },
    {
      "head": "_womensitem_ task:",
      "do": [
        "say 1035",
        "get item _womensclothing_",
        "make _womensclothing_ permanent",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1013,
      "lines": [
        "<ce> You spend some time digging up a grave, but",
        "<ce> you were unable to find anything of value!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce> You spend some time digging up a grave and",
        "<ce> you were able to find some _loot1_!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce> You spend some time digging up a grave and",
        "<ce> you were able to find some _loot1_",
        "<ce> and a _loot2_!"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce> You spend some time digging up a grave and",
        "<ce> you were able to find some _loot1_,",
        "<ce> a _loot2_ and some _loot3_!"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce> You spend some time digging up a grave and",
        "<ce> you were able to find some _loot1_,",
        "<ce> a _loot2_, some _loot3_,",
        "<ce> and a _loot4_!"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce> You spend some time digging up a grave and",
        "<ce> you were able to find some _loot1_,",
        "<ce> a _loot2_, some _loot3_,",
        "<ce> a _loot4_ and a _loot5_!"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _weapon_",
        "<ce> that must be worth some decent coin."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _armor_",
        "<ce> that must be worth some decent coin."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _magic_",
        "<ce> that must be worth some decent coin."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _potion_",
        "<ce> that must be worth some decent coin."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a copy of the book",
        "<ce> _book_",
        "<ce> that must be worth some decent coin."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered the body within was fresh",
        "<ce> and would be a fine subject for Necromancy."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _mensclothing_",
        "<ce> that might be worth some coin."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce> While robbing the grave, you",
        "<ce> discovered a _womensclothing_",
        "<ce> that might be worth some coin."
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce> Your Grave Robbing has disturbed the dead!"
      ]
    }
  ]
};
