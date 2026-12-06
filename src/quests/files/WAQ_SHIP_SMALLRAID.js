// Translated from vendor/warm-ashes-ships/Quests/WAQ_SHIP_SMALLRAID.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "WAQ_SHIP_SMALLRAID",
  "title": "",
  "switch": "quests.mods",
  "from": "vendor/warm-ashes-ships/Quests/WAQ_SHIP_SMALLRAID.txt",
  "cast": {
    "_cooldown_": {
      "clock": "01:00"
    },
    "_reset_": {
      "clock": "00:05"
    },
    "_second_": {
      "clock": "0:01"
    },
    "_retreat_": {
      "clock": "1:00"
    },
    "_findPC_": {
      "clock": "24:00"
    },
    "_wave1check_": {
      "clock": "00:01"
    },
    "_wave2check_": {
      "clock": "00:01"
    },
    "_wave3check_": {
      "clock": "00:01"
    },
    "_bosscheck_": {
      "clock": "00:01"
    },
    "_archer_": {
      "foe": "is Thief"
    },
    "_warrior_": {
      "foe": "is Rogue"
    },
    "_healer_": {
      "foe": "is Healer"
    },
    "_orc_": {
      "foe": "is Orc"
    },
    "_orcs_": {
      "foe": "is Orc_sergeant"
    },
    "_tiger_": {
      "foe": "is Sabretooth_tiger"
    },
    "_spider_": {
      "foe": "is Spider"
    },
    "_dragon_": {
      "foe": "is Dragonling_souless"
    },
    "_ally_": {
      "foe": "is Warrior"
    },
    "_barb_": {
      "foe": "is Barbarian"
    },
    "_rogue_": {
      "foe": "is Rogue"
    },
    "_nblade_": {
      "foe": "is Nightblade"
    },
    "_assassin_": {
      "foe": "is Assassin"
    },
    "_spells_": {
      "foe": "is Spellsword"
    },
    "_KnightlyGuard_": {
      "person": "factionType People"
    },
    "_victory_": {
      "item": "gold range 5000 to 10000"
    }
  },
  "stages": [
    {
      "head": "variable _cooldown_",
      "do": []
    },
    {
      "head": "variable _second_",
      "do": []
    },
    {
      "head": "variable _wave1check_",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start task _wave1check_",
        "start timer _cooldown_"
      ]
    },
    {
      "head": "_reset_ task:",
      "do": [
        "end quest"
      ]
    },
    {
      "head": "_cooldown_ task:",
      "do": [
        "end quest"
      ]
    },
    {
      "head": "_setFoeInfight_ task:",
      "do": [
        "daily from 00:00 to 24:00",
        "change foe _archer_ infighting true",
        "change foe _warrior_ infighting true",
        "change foe _healer_ infighting true",
        "change foe _spells_ infighting true",
        "change foe _tiger_ infighting true",
        "change foe _spider_ infighting true",
        "change foe _assassin_ infighting true",
        "change foe _dragon_ infighting true",
        "change foe _nblade_ infighting true",
        "change foe _rogue_ infighting true",
        "change foe _orc_ infighting true",
        "change foe _orcs_ infighting true",
        "change foe _barb_ infighting true",
        "change foe _ally_ infighting true",
        "change foe _ally_ team 1",
        "change foe _tiger_ team 21",
        "change foe _assassin_ team 21",
        "change foe _dragon_ team 21",
        "change foe _spider_ team 21",
        "change foe _nblade_ team 21",
        "change foe _rogue_ team 21",
        "change foe _archer_ team 21",
        "change foe _warrior_ team 21",
        "change foe _healer_ team 21",
        "change foe _spells_ team 21",
        "change foe _assassin_ team 21",
        "change foe _nblade_ team 21",
        "setvar _second_",
        "clear _setFoeInfight_"
      ]
    },
    {
      "head": "_outcome1_ task:",
      "do": [
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "start task _reinFoput1_",
        "say 1013"
      ]
    },
    {
      "head": "_outcome2_ task:",
      "do": [
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orc_ every 0 minutes 1 times with 100% success",
        "create foe _orcs_ every 0 minutes 1 times with 100% success",
        "create foe _orcs_ every 0 minutes 1 times with 100% success",
        "start task _reinFoput3_",
        "start task _reinFoput4_",
        "say 1013"
      ]
    },
    {
      "head": "_outcome3_ task:",
      "do": [
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "create foe _barb_ every 0 minutes 1 times with 100% success",
        "start task _reinFoput2_",
        "say 1013"
      ]
    },
    {
      "head": "_reinFoput1_ task:",
      "do": [
        "create foe _warrior_ every 5 minutes indefinitely with 100% success"
      ]
    },
    {
      "head": "_reinFoput2_ task:",
      "do": [
        "create foe _barb_ every 5 minutes indefinitely with 100% success"
      ]
    },
    {
      "head": "_reinFoput3_ task:",
      "do": [
        "create foe _orc_ every 5 minutes indefinitely with 100% success"
      ]
    },
    {
      "head": "_reinFoput4_ task:",
      "do": [
        "create foe _orcs_ every 5 minutes indefinitely with 100% success"
      ]
    },
    {
      "head": "_endquestproper_ task:",
      "do": [
        "killed 8 _barb_",
        "remove foe _barb_",
        "say 1014",
        "clear _reinFoput2_",
        "Leave Ship"
      ]
    },
    {
      "head": "_endquestproper2_ task:",
      "do": [
        "killed 8 _warrior_",
        "remove foe _warrior_",
        "say 1014",
        "clear _reinFoput1_",
        "Leave Ship"
      ]
    },
    {
      "head": "_endquestproper3_ task:",
      "do": [
        "killed 6 _orc_",
        "clear _reinFoput3_"
      ]
    },
    {
      "head": "_endquestproper4_ task:",
      "do": [
        "killed 2 _orcs_",
        "clear _reinFoput4_"
      ]
    },
    {
      "head": "_endquestproper5_ task:",
      "do": [
        "when _endquestproper3_ and _endquestproper4",
        "remove foe _orc_",
        "remove foe _orcs_",
        "say 1014",
        "Leave Ship"
      ]
    },
    {
      "head": "_wave3spawn_ task:",
      "do": [
        "when _wave1check_",
        "pick one of _outcome1_ _outcome2_ _outcome3_ _outcome1_ _outcome2_ _outcome3_ "
      ]
    },
    {
      "head": "_endit_ task:",
      "do": [
        "when _cooldown_",
        "end quest"
      ]
    },
    {
      "head": "_callfriends_ task:",
      "do": [
        "killed 5 _ally_",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_callfriends2_ task:",
      "do": [
        "killed 10 _ally_",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_callfriends3_ task:",
      "do": [
        "killed 15 _ally_",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>           "
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>           "
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     "
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce> After scavenging the bodies, you take your earnings.       "
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce> You've been attacked by pirates while on",
        "<ce> your way to ____KnightlyGuard_!",
        "<ce> Your crew quickly spring into action!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce> The attackers have been fought off. The ship ",
        "<ce> continues to its destination. "
      ]
    }
  ]
};
