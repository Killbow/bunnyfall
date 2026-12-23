// Translated from src/quests/guildwork/GWMG06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG06",
  "title": "Closing the Rift",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG06.txt",
  "cast": {
    "_reward_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_rift_": {
      "place": "remote dungeon"
    },
    "_2rift_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_first_": {
      "foe": "is Sorcerer"
    },
    "_second_": {
      "foe": "is Battle_mage"
    },
    "_thing_": {
      "foe": "is Daedra_seducer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2rift_",
        "reveal _rift_",
        "log 1010 step 0",
        "place foe _first_ at _rift_",
        "place foe _second_ at _rift_"
      ]
    },
    {
      "head": "_2rift_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_firstdead_ task:",
      "do": [
        "killed 1 _first_"
      ]
    },
    {
      "head": "_seconddead_ task:",
      "do": [
        "killed 1 _second_"
      ]
    },
    {
      "head": "_onedown_ task:",
      "do": [
        "when _firstdead_ or _seconddead_",
        "say 1011"
      ]
    },
    {
      "head": "_opened_ task:",
      "do": [
        "when _firstdead_ and _seconddead_",
        "say 1012",
        "stop timer _2rift_",
        "create foe _thing_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_closed_ task:",
      "do": [
        "killed 1 _thing_ saying 1013",
        "log 1014 step 1"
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
        "when _qgclicked_ and not _closed_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _closed_",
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
        "<ce>        Two renegades have torn a hole into Oblivion in",
        "<ce>        __rift_. They think they can bargain with what",
        "<ce>        comes through. They can't. I need a senior",
        "<ce>        member to close it. The guild will pay with a",
        "<ce>           piece from its own vault. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then I'll go myself, and probably die."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The rift is in __rift_, in ____rift_. The two",
        "<ce>        renegades keep it open between them. Kill both",
        "<ce>        and the rift will close, but whatever is half",
        "<ce>        through will come the rest of the way. Kill",
        "<ce>             that too. You have =2rift_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The rift is wide open. We'll be cleaning up",
        "<ce>                 after this for years."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The rift is closed. This is from the vault.",
        "<ce>         The guild doesn't give these out lightly."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The animals have all left the land around __rift_. Even the crows.",
        "<--->",
        "Two mages went out to __rift_ and the sky over it has looked wrong ever since."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Daedra walk openly around __rift_ now. The Mages Guild says it's handling it."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The sky over __rift_ looks normal again. Someone from the Mages Guild closed whatever was open."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The Archmagister heard about the rift. Your",
        "<ce>                 name came up. Favorably."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        That rift will be our problem for a long time."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_ wants me to close",
        " a rift into Oblivion in __rift_, in ____rift_.",
        " Two renegade mages keep it open. Once both are",
        " dead, whatever is coming through will arrive,",
        " and I must kill it too. I have =2rift_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        One renegade down. The rift shudders."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The second renegade falls and the rift tears",
        "<ce>        open wide. Something steps through, smiling."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The daedra screams as it's pulled back through.",
        "<ce>          The rift snaps shut behind it. Silence."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " The rift is closed. I should report to the Mages",
        " Guild in ___qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        The rift is still open. Go close it."
      ]
    }
  ]
};
