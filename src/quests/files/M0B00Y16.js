// Translated from vendor/dfu-quests/Quests/M0B00Y16.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y16",
  "title": "Giant Killing",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y16.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the giant in ___mondung_",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "rescue",
        "text": "Lead _villager_ safely to _store_ in __store_",
        "optional": true,
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_escortComplete_"
        },
        "mark": "_store_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "branches": [
      {
        "id": "merchant",
        "text": "A merchant the giant was keeping for later begs you to lead them out.",
        "choices": [
          {
            "id": "help",
            "text": "Lead the merchant to safety",
            "sets": "_yes_"
          },
          {
            "id": "leave",
            "text": "Leave the merchant behind",
            "sets": "_no_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "rescued",
        "text": "The giant is dead and the merchant is home safe.",
        "on": {
          "task": "_S.17_"
        },
        "pay": "greater",
        "standing": {
          "The_Merchants": 5
        }
      },
      {
        "id": "left",
        "text": "The giant is dead. The merchant was left to find their own way out.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "standard",
        "standing": {
          "The_Merchants": -3
        }
      },
      {
        "id": "done",
        "text": "The giant is dead.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The giant still hunts around ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_magic_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_dummy_": {
      "person": "face 9 group Noble remote"
    },
    "_villager_": {
      "person": "face 8 group Shopkeeper remote"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_store_": {
      "place": "remote generalstore"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_giant_": {
      "foe": "is Giant"
    },
    "_giantFriends_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _qtime_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "pick one of _victim_ _S.09_ _S.09_ ",
        "pick one of _map_ _nomap_ _nomap_ ",
        "pick one of _magicItem_ _noMagicItem_ _noMagicItem_ _noMagicItem_",
        "place foe _giant_ at _mondung_ "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _giant_ ",
        "start task _giantWaveWhileInDungeon_",
        "say 1030 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 1 _giant_ ",
        "say 1031"
      ]
    },
    {
      "head": "_clickqgiver_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickqgiver_ and not _S.03_",
        "say 1003",
        "clear _clickqgiver_ _clearclick_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _clickqgiver_ and _S.03_ ",
        "give pc _gold_ "
      ]
    },
    {
      "head": "variable _qtime_",
      "do": []
    },
    {
      "head": "_duelist_ task:",
      "do": [
        "when _success_ and _map_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    },
    {
      "head": "_victim_ task:",
      "do": [
        "place npc _villager_ at _mondung_ "
      ]
    },
    {
      "head": "variable _noMagicItem_",
      "do": []
    },
    {
      "head": "_magicItem_ task:",
      "do": [
        "give item _magic_ to _giant_ ",
        "make _magic_ permanent "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "hide npc _villager_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "clicked npc _villager_ ",
        "prompt 1040 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "pc at _store_ set _S.13_ ",
        "log 1021 step 1 ",
        "hide npc _villager_ ",
        "say 1041 ",
        "add _villager_ face "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1043 ",
        "change repute with _villager_ by -10 "
      ]
    },
    {
      "head": "variable _escortComplete_",
      "do": []
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "say 1044 ",
        "drop _villager_ face ",
        "change repute with _villager_ by +15 ",
        "place npc _villager_ at _store_ ",
        "start task _escortComplete_"
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _yes_ and not _escortComplete_ and _qtime_ ",
        "say 1042 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _success_ and _no_ "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _success_ and _S.09_"
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _success_ and _escortComplete_ "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _qtime_ or _S.15_ or _S.16_ or _S.17_ or _S.19_",
        "end quest "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _success_ and _victim_ and not _S.10_"
      ]
    },
    {
      "head": "_giantWaveWhileInDungeon_ task:",
      "do": [
        "pc at _mondung_ set _spawnGiants_"
      ]
    },
    {
      "head": "_spawnGiants_ task:",
      "do": [
        "create foe _giantFriends_ every 3 minutes 6 times with 50% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               Howdy, %pcf.  If you got a few days free,",
        "<ce>            a job just came in for some giant-killin', and",
        "<ce>                    I thought of you.  Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Too busy, eh?  When I was your age,",
        "<ce>                  I was never too busy to off a giant",
        "<ce>                 or two.  Kids these days, I tell ya."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Right.  Seems there's this giant, moved",
        "<ce>                   into ___mondung_ a while back and",
        "<ce>               has been having a fine old time feastin'",
        "<ce>                 on _dummy_'s sheep in the area.  Ate",
        "<ce>              a few of the local villagers too, I guess,",
        "<ce>                but old _dummy_ don't seem so concerned",
        "<ce>             about that.  At any rate, %g wants this giant",
        "<ce>          taken care of within =qtime_ days, and %g's payin'",
        "<ce>                 _gold_ gold for it.  See ya in a bit."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  What, the giant died of overeating?",
        "<ce>                Get going, %pcf.  You got a job to do."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Hail the giant-killer!  I knew you",
        "<ce>                    was the right one for the job.",
        "<ce>                        Here's the _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce> A giant in ___mondung_ is terrorizing the locals, but _dummy_ doesn't",
        "<ce>                             seem to care.",
        "                                     <--->",
        "<ce> That giant in ___mondung_ carried off another villager the other day."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce> I'm glad that giant finally moved out of ___mondung_.  I guess it got",
        "<ce>       bored with its bland diet of villager night after night."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>      Thank %god _dummy_ finally sent someone to kill that giant",
        "<ce>    in ___mondung_.  It must have killed one of %g3 precious sheep."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 It's my old friend Giant-Killer %pcf!"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                In my day, you could get kicked out of",
        "<ce>               the Fighters Guild if you couldn't kill",
        "<ce>                a simple giant.  Times change, I guess."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_ of the Fighters Guild",
        " of ___questgiver_ has hired me to",
        " kill a giant in ___mondung_.",
        " I am to report back within =qtime_ days",
        " for my reward of _gold_ gold."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I rescued a merchant the giant was",
        " apparently saving for a snack.",
        " _villager_ asked me to take %g2",
        " to _store_ in __store_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                  The giant roars in pain.  You hear",
        "<ce>                  the sound of heavy footsteps coming",
        "<ce>                    towards you.  Perhaps the giant",
        "<ce>               invited a few friends over for dinner..."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>  You have slain the giant you came for."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                    Thank %god you're here!  I was",
        "<ce>                     on my way to market yesterday",
        "<ce>                  when the giant carried me off along",
        "<ce>                    with four other merchants I was",
        "<ce>                travelling with.  It already ate them,",
        "<ce>                  I guess it was saving me for later.",
        "<ce>                Will you please help me get out of this",
        "<ce>               place?  I'll never make it out on my own."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>             You're a true hero.  Let me introduce myself:",
        "<ce>                      _villager_ of ___villager_.",
        "<ce>                     I was on my way to _store_ in",
        "<ce>                    __store_.  If you could drop me",
        "<ce>              off there, I would be forever in your debt."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                  I appreciate your help, but I think",
        "<ce>                   I can find my own way from here."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                       You are truly heartless."
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>                   I've enjoyed your company, %pcf.",
        "<ce>               You saved my life, and I won't forget it."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                   Hey, here's a map to ___newdung_",
        "<ce>                   one of the other chaps found the",
        "<ce>                  other day.  If I was a couple years",
        "<ce>                   younger, we could tear through it",
        "<ce>                   together, just like the old days."
      ]
    }
  ]
};
