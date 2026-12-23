// Translated from src/quests/guildwork/GWFG06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG06",
  "title": "The Bone King",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG06.txt",
  "cast": {
    "_reward_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_crypt_": {
      "place": "remote dungeon0"
    },
    "_2crypt_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_lich_": {
      "foe": "is Lich"
    },
    "_guards_": {
      "foe": "is 2 Wraith"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2crypt_",
        "reveal _crypt_",
        "log 1010 step 0",
        "place foe _lich_ at _crypt_",
        "pc at _crypt_ set _incrypt_"
      ]
    },
    {
      "head": "variable _incrypt_",
      "do": []
    },
    {
      "head": "_2crypt_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_risen_ task:",
      "do": [
        "when _incrypt_ and not _dead_",
        "say 1011",
        "create foe _guards_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _lich_ saying 1012",
        "stop timer _2crypt_",
        "log 1013 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _dead_",
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _dead_",
        "give pc _reward_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        This one comes from the Duke's own steward,",
        "<ce>        and it's not for anyone below your rank. A lich",
        "<ce>        has woken in __crypt_. The reward is a piece",
        "<ce>          from the Duke's armory. Will you take it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        No shame in that. Liches have killed better",
        "<ce>                    blades than ours."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The lich is in __crypt_, in ____crypt_. The",
        "<ce>        dead there answer to it now, so expect company",
        "<ce>        the moment you go in. Kill the lich and the",
        "<ce>        rest will fall with it. You have =2crypt_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The Duke sent his own knights after the lich.",
        "<ce>        Half of them came back. He's furious with us."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The Duke is grateful. Take this from his",
        "<ce>                 armory, it's yours now."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The dead won't stay buried near __crypt_. The priests have stopped going there.",
        "<--->",
        "They say a king of bones sits in __crypt_ and counts the living."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Duke lost a dozen knights at __crypt_. The lich is still there."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Fighters Guild put down a lich in __crypt_. The Duke gave the champion a gift from his own armory."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        There aren't many in the Bay who've killed a",
        "<ce>                    lich. You're one."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        The Duke's knights died doing our job."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_ sent me to kill",
        " a lich in __crypt_, in ____crypt_. Its dead",
        " will rise against me once I'm inside. I have",
        " =2crypt_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The air goes cold. Something in the dark knows",
        "<ce>                      you're here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The lich comes apart in a rush of dust and",
        "<ce>        grave cold. Around you, the dead stop moving."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The lich is dead. I should report to the Fighters",
        " Guild in ___qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        The lich still stands. Come back when it doesn't."
      ]
    }
  ]
};
