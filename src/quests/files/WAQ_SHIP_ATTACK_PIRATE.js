// Translated from vendor/warm-ashes-ships/Quests/WAQ_SHIP_ATTACK_PIRATE.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "WAQ_SHIP_PIRATEATTACK",
  "title": "",
  "switch": "quests.mods",
  "from": "vendor/warm-ashes-ships/Quests/WAQ_SHIP_ATTACK_PIRATE.txt",
  "cast": {
    "_cooldown_": {
      "clock": "75:00"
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
      "person": "faction Generic_Knightly_Order"
    },
    "_Temple_": {
      "person": "faction Generic_Temple"
    },
    "_victory_": {
      "item": "gold range 5000 to 10000"
    }
  },
  "stages": [
    {
      "head": "variable _winner_",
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
      "head": "variable _wave2check_",
      "do": []
    },
    {
      "head": "variable _wave3check_",
      "do": []
    },
    {
      "head": "variable _bosscheck_",
      "do": []
    },
    {
      "head": "variable _magiccheck_",
      "do": []
    },
    {
      "head": "variable _magiccheck2_",
      "do": []
    },
    {
      "head": "variable _findPC_",
      "do": []
    },
    {
      "head": "variable _leaderbuff_",
      "do": []
    },
    {
      "head": "variable _levelcheck4_",
      "do": []
    },
    {
      "head": null,
      "do": [
        "cast Levitate spell do _magiccheck_",
        "cast Fireball spell do _magiccheck2_"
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
        "change foe _ally_ infighting true",
        "change foe _ally_ team 1",
        "restrain foe _ally_",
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
        "cast Free_Action spell on _spells_",
        "cast Shield spell on _spells_",
        "cast Stamina spell on _spells_",
        "cast Orc_Strength spell on _spells_",
        "cast Resist_Shock spell on _spells_",
        "setvar _second_",
        "clear _setFoeInfight_"
      ]
    },
    {
      "head": "_clearsound_ task:",
      "do": [
        "clear _makesound_ "
      ]
    },
    {
      "head": "_makesound_ task:",
      "do": [
        "play sound levelup_tes1 every 0 minutes 1 times",
        "play sound talking_loud every 0 minutes 1 times",
        "clear _makesound_ "
      ]
    },
    {
      "head": "_makesound2_ task:",
      "do": [
        "play sound Ancient_vampire_1 every 0 minutes 1 times",
        "clear _makesound2_ "
      ]
    },
    {
      "head": "_makesound3_ task:",
      "do": [
        "play sound levelup_gong every 0 minutes 1 times",
        "clear _makesound3_ "
      ]
    },
    {
      "head": "_outcome1_ task:",
      "do": [
        "when _second_ and not _wave1check_",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "create foe _ally_ every 0 minutes 1 times with 100% success",
        "say 1013",
        "start timer _wave1check_"
      ]
    },
    {
      "head": "_callformoreknights_ task:",
      "do": [
        "killed 5 _warrior_"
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
    },
    {
      "head": "_wave2_ task:",
      "do": [
        "when _callformoreknights_ and not _retreat_ and not _wave2check_",
        "say 1016",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _healer_ every 0 minutes 1 times with 100% success",
        "setvar _makesound_",
        "start timer _retreat_",
        "stop timer _cooldown_",
        "play song song_30",
        "start timer _wave2check_"
      ]
    },
    {
      "head": "_callformoreknights2_ task:",
      "do": [
        "killed 10 _warrior_"
      ]
    },
    {
      "head": "_wave3_ task:",
      "do": [
        "when _callformoreknights2_ and not _retreat_ and not _wave3check_",
        "say 1016",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _healer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 0 minutes 2 times with 25% success",
        "setvar _makesound_",
        "setvar _wave3spawn_",
        "play song song_09",
        "start timer _wave3check_"
      ]
    },
    {
      "head": "_finalknight_ task:",
      "do": [
        "killed 15 _warrior_"
      ]
    },
    {
      "head": "_boss_ task:",
      "do": [
        "when _finalknight_ and not _retreat_ and not _bosscheck_",
        "create foe _spells_ every 0 minutes 1 times with 100% success",
        "say 1017",
        "create foe _nblade_ every 0 minutes 1 times with 100% success",
        "create foe _nblade_ every 0 minutes 1 times with 100% success",
        "create foe _healer_ every 0 minutes 1 times with 100% success",
        "create foe _healer_ every 0 minutes 1 times with 100% success",
        {
          "raw": "create foe _healer_ every 0 minutes 1 times with 100 success"
        },
        "setvar _makesound2_",
        "play song song_17",
        "start timer _bosscheck_"
      ]
    },
    {
      "head": "_wave3spawn_ task:",
      "do": [
        "pick one of _random2_ _random1_ _random3_ _random4_ _dud_ _dud_ _dud_ "
      ]
    },
    {
      "head": "_dud_ task:",
      "do": []
    },
    {
      "head": "_random1_ task:",
      "do": [
        "create foe _tiger_ every 0 minutes 1 times with 100% success",
        "create foe _tiger_ every 0 minutes 1 times with 100% success",
        "create foe _tiger_ every 0 minutes 1 times with 100% success",
        "say 2026"
      ]
    },
    {
      "head": "_random2_ task:",
      "do": [
        "create foe _spider_ every 0 minutes 1 times with 100% success",
        "create foe _spider_ every 0 minutes 1 times with 100% success",
        "create foe _spider_ every 0 minutes 1 times with 100% success",
        "say 2026"
      ]
    },
    {
      "head": "_random3_ task:",
      "do": [
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "say 2026"
      ]
    },
    {
      "head": "_random4_ task:",
      "do": [
        "create foe _rogue_ every 0 minutes 1 times with 100% success",
        "create foe _nblade_ every 0 minutes 1 times with 100% success",
        "create foe _rogue_ every 0 minutes 1 times with 100% success",
        "cast Spell_Reflection spell on _nblade_"
      ]
    },
    {
      "head": "_killcommanderknights_ task:",
      "do": [
        "killed 1 _spells_",
        "say 1022",
        "give pc _victory_",
        "setvar _makesound3_",
        "setvar _winner_",
        "clear _soilders1_",
        "start timer _reset_",
        "change repute with _KnightlyGuard_ by +3",
        "change repute with _Temple_ by +1",
        "legal repute +3",
        "remove foe _healer_",
        "remove foe _rogue_",
        "remove foe _nblade_",
        "remove foe _archer_",
        "remove foe _warrior_",
        "remove foe _tiger_",
        "remove foe _spider_",
        "remove foe _assassin_",
        "remove foe _dragon_"
      ]
    },
    {
      "head": "_finalhealer_ task:",
      "do": [
        "killed 4 _healer_"
      ]
    },
    {
      "head": "_leaderbuffcheck_ task:",
      "do": [
        "injured _spells_"
      ]
    },
    {
      "head": "_leaderheal_ task:",
      "do": [
        "when _leaderbuffcheck_ and not _finalhealer_",
        "pick one of _noBuff_ _noBuff_ _noBuff_ _noBuff_ _noBuff_ _Heal_ _Shield_ _Shield_ _Specail_",
        "setvar _leaderbuff_",
        "clear _leaderheal_"
      ]
    },
    {
      "head": "_noBuff_ task:",
      "do": [
        "clear _noBuff_"
      ]
    },
    {
      "head": "_Heal_ task:",
      "do": [
        "cast Heal spell on _spells_",
        "clear _Heal_"
      ]
    },
    {
      "head": "_Shield_ task:",
      "do": [
        "cast Shield spell on _spells_",
        "clear _Shield_"
      ]
    },
    {
      "head": "_Specail_ task:",
      "do": [
        "cast Invisibility spell on _spells_",
        "cast Iron_Will spell on _spells_",
        "clear _Specail_"
      ]
    },
    {
      "head": "_buff1_ task:",
      "do": [
        "when _Levelcheck2_ and _leaderbuff_",
        "cast Spell_Reflection spell on _spells_"
      ]
    },
    {
      "head": "_buff2_ task:",
      "do": [
        "when _Levelcheck3_ and _leaderbuff_",
        "cast Orc_Strength spell on _spells_"
      ]
    },
    {
      "head": "_buff3_ task:",
      "do": [
        "when _Levelcheck3_ and _leaderbuff_",
        "cast Shield spell on _spells_"
      ]
    },
    {
      "head": "_buff4_ task:",
      "do": [
        "when _Levelcheck4_ and _leaderbuff_",
        "cast Jack_of_Trades spell on _spells_",
        "cast Nimbleness spell on _spells_ "
      ]
    },
    {
      "head": "_MagicCounterPick1_ task:",
      "do": [
        "when _wave2_ and _magiccheck_ and not _winner_",
        "pick one of _antiair1_ _antiair2_"
      ]
    },
    {
      "head": "_MagicCounterPick2_ task:",
      "do": [
        "when _wave2_ and _magiccheck2_ and not _winner_",
        "cast Shield spell on _warrior_"
      ]
    },
    {
      "head": "_antiair1_ task:",
      "do": [
        "say 2027",
        "create foe _archer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 3 minutes 10 times with 100% success"
      ]
    },
    {
      "head": "_antiair2_ task:",
      "do": [
        "say 2028",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _dragon_ every 0 minutes 1 times with 100% success",
        "create foe _archer_ every 3 minutes 10 times with 100% success"
      ]
    },
    {
      "head": "_retreat_ task:",
      "do": [
        "say 2029",
        "start timer _findPC_",
        "clear _callformoreknights_",
        "clear _callformoreknights2_"
      ]
    },
    {
      "head": "_retreatenemies_ task:",
      "do": [
        "when _findPC__ and not _winner_",
        "pick one of _noBuff_ _noBuff_ _noBuff_ _noBuff_ _gotYou_ _gotYou_ "
      ]
    },
    {
      "head": "_gotYou_ task:",
      "do": [
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _warrior_ every 0 minutes 1 times with 100% success",
        "create foe _assassin_ every 0 minutes 1 times with 5% success",
        "create foe _nblade_ every 0 minutes 1 times with 5% success",
        "create foe _assassin_ every 0 minutes 2 times with 25% success",
        "cast Orc_Strength spell on _nblade_",
        "start timer _reset_",
        "say 2025"
      ]
    },
    {
      "head": "_Levelcheck1_ task:",
      "do": [
        "level 5 completed "
      ]
    },
    {
      "head": "_Levelcheck2_ task:",
      "do": [
        "level 10 completed"
      ]
    },
    {
      "head": "_Levelcheck3_ task:",
      "do": [
        "level 15 completed"
      ]
    },
    {
      "head": "_Levelcheck4_ task:",
      "do": [
        "level 20 completed"
      ]
    },
    {
      "head": "_Levelcheck5_ task:",
      "do": [
        "level 25 completed"
      ]
    },
    {
      "head": "_Levelcheck6_ task:",
      "do": [
        "level 30 completed"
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
    }
  ]
};
