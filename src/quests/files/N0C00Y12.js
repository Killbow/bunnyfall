// Translated from vendor/dfu-quests/Quests/N0C00Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0C00Y12",
  "title": "The Loose Pet Imp",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0C00Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the student's escaped pet imp in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Report back to _qgiver_ in ___qgiver_",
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
        "text": "The imp is dead, and the student's embarrassment stays a secret.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The imp got away, and the Guild's lab security is the talk of the town.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_imp_": {
      "foe": "is Imp"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _imp_ at _mondung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _imp_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_",
        "say 1003",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _imp_ saying 1010 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       You may call me _qgiver_.",
        "<ce>                 Normally I can only give work to guild",
        "<ce>                members. However, one of my students has",
        "<ce>               a minor problem that would be embarrassing",
        "<ce>                if it were to get out. I can't pay you,",
        "<ce>               but if you would be willing to chase down",
        "<ce>                an escaped experiment, at small risk to",
        "<ce>                yourself, I would be grateful enough to",
        "<ce>              speak kindly of you to other guild members."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   So, why did you ask me for work?",
        "<ce>                  Sometimes I really cannot understand",
        "<ce>                        you common adventurers."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Good. My student keeps a pet imp. These",
        "<ce>               magical creatures are not very dangerous,",
        "<ce>                but it could be potentially embarrassing",
        "<ce>                for him. Our scrying has determined that",
        "<ce>                    the imp has fled to ___mondung_.",
        "<ce>                  Kill the thing and report back to me",
        "<ce>                        within =1stparton_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>               I scried earlier today. The imp is still",
        "<ce>                    alive. What are you doing here?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 What a relief. I owe you a small debt",
        "<ce>                      %pcn. You have improved your",
        "<ce>                      favor with the Mages Guild."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I hear something escaped from the Mages Guild lab the other night.",
        "<--->",
        "%oth, I saw a small shape skulking in the shadows last night."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Well, there's a minor scandal involving the Mages Guild's lab security.",
        "<--->",
        "The Mages Guild lost another experiment apparently."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear they torture imps in the Mages Guild laboratories!",
        "<--->",
        "<ce>                    Those imps have a mean streak.",
        "<ce>                  %nam's house was overrun with mice,",
        "<ce>                just for chasing after it with a broom.",
        "                                     <--->",
        "<ce>                 I heard an imp familiar escaped from",
        "<ce>                the Mages Guild. They say that a wizard",
        "<ce>                 that loses his familiar is vulnerable",
        "<ce>                        to his enemies' spells."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How are you, %pcf? No more troubles with imps, I hope, eh?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 I sent you off after that imp, if you",
        "<ce>              recall. I don't see any reason why I should",
        "<ce>                    waste my breath with you again."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                      \"I would rather die than go",
        "<ce>                        back to the Mages Guild",
        "<ce>                              laboratory.\""
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_",
        " has hired me to find an imp that",
        " escaped from their laboratory.",
        " Apparently it is hiding out in ___mondung_.",
        " I need to have the creature dead and be back",
        " in ___qgiver_ in =1stparton_ days."
      ]
    }
  ]
};
