// Translated from vendor/dfu-quests/Quests/D0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "D0B00Y00",
  "title": "Avenge the Dragons",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/D0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the dragonslayer hiding in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to the Akatosh Chantry in ___questgiver_ for your pay",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The dragonslayer is dead, and the sacred grove's dragons are avenged.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The dragonslayer still hunts the sacred grove.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_archer_": {
      "foe": "is Archer"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    },
    "_knight_": {
      "foe": "is Knight"
    },
    "_ranger_": {
      "foe": "is Ranger"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _S.05_ _S.06_ _S.07_ _S.08_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _spellsword_ saying 1020 ",
        "killed 1 _ranger_ saying 1020 ",
        "killed 1 _knight_ saying 1020 ",
        "killed 1 _archer_ saying 1020 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _spellsword_ at _mondung_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _ranger_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _knight_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _archer_ at _mondung_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  If you are, by chance, looking for",
        "<ce>               work, an easy _reward_ gold pieces, I just",
        "<ce>                    might have a job for you. It'll",
        "<ce>                   involve some combat, but you look",
        "<ce>                      like you wouldn't mind that.",
        "<ce>                   Does it sound like a possibility?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  I see. Well, that is disappointing."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Very good. You know that Akatosh is",
        "<ce>                   the God of Time, but He is also a",
        "<ce>                   Dragon God, and we hold dragons as",
        "<ce>                  our holy symbol. One of the members",
        "<ce>                  of our fighting order, the Order of",
        "<ce>                 the Hour, has apparently gone berserk",
        "<ce>                   and taken to attacking our dragons",
        "<ce>                 right in our sacred grove. Of course,",
        "<ce>                   the murderer must be stopped. You",
        "<ce>                     will find the dragonslayer in",
        "<ce>                      a place called ___mondung_.",
        "<ce>                    If you are not successful within",
        "<ce>                =1stparton_ days, we will send the Order",
        "<ce>                     of the Hour in and your reward",
        "<ce>                     will be forfeited. May Akatosh",
        "<ce>                        bless you in your quest."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    You had best move along, %pcf.",
        "<ce>                 You do not have very much more time to",
        "<ce>                        kill that dragonslayer."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   I am glad to see you back, %pcf.",
        "<ce>                   And your mission was a success. As",
        "<ce>                 promised, here are your _reward_ gold.",
        "<ce>                      Thank you for your service."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Akatosh Chantry's pretty angry that one of their own is a dragonslayer.",
        "<--->",
        "I say that sneak has every right to kill dragons. Nasty violent creatures."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "It's a good thing that the dragonslayer got away.",
        "<--->",
        "Now more dragons will be killed.",
        "<--->",
        "I hear the Order of the Hour is chasing the dragonslayer across %reg."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I wonder if the Akatosh Chantry is going to try and stop every dragonslayer.",
        "<--->",
        "Ah, it's getting so you can't even slay a dragon anymore without trouble."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for the great protector of the dragons, %pcf?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I trusted you to slay that dragonslayer, %pcf. Never shall I do that again."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   \"The Akatosh Chanty...wins. All I",
        "<ce>                     ever...wanted to...do was free",
        "<ce>                            the...dragons.\"",
        "<ce>                       The dragonslayer is dead."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Akatosh Chantry has asked me",
        " to hunt down someone who has been",
        " attacking the dragons in their sacred grove.",
        " I need to go to ___mondung_,",
        " kill the dragonslayer, and be",
        " back at the Chantry in ___questgiver_",
        " in =1stparton_ days."
      ]
    }
  ]
};
