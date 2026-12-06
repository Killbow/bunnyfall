// Translated from vendor/dfu-quests/Quests/N0B10Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B10Y01",
  "title": "Atronach Hunting",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B10Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Put down the escaped atronach that has laired in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your gold",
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
        "text": "The atronach is dead, and the Guild's embarrassment with it.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The atronach still lives, and the Guild's lab security is the talk of the town.",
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
    "_F.00_": {
      "foe": "is Iron_atronach"
    },
    "_F.01_": {
      "foe": "is Ice_atronach"
    },
    "_F.02_": {
      "foe": "is Fire_atronach"
    },
    "_F.03_": {
      "foe": "is Flesh_atronach"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "pick one of _fire_ _flesh_ _ice_ _iron_ "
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
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _F.02_ saying 1010 ",
        "killed 1 _F.03_ saying 1010 ",
        "killed 1 _F.01_ saying 1010 ",
        "killed 1 _F.00_ saying 1010 "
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
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_fire_ task:",
      "do": [
        "place foe _F.02_ at _mondung_ "
      ]
    },
    {
      "head": "_iron_ task:",
      "do": [
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "_flesh_ task:",
      "do": [
        "place foe _F.03_ at _mondung_ "
      ]
    },
    {
      "head": "_ice_ task:",
      "do": [
        "place foe _F.01_ at _mondung_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>          Rather embarrassing, but one of our experiments has",
        "<ce>           prematurely evacuated our laboratory. Even worse,",
        "<ce>              it left before it was fed so it's doubtless",
        "<ce>             going to be ill-tempered. Thankfully, it is a",
        "<ce>             disposable creature, a common atronach. On the",
        "<ce>                other hand, we certainly do not need our",
        "<ce>              reputation sullied by a maddened atronach's",
        "<ce>               rampage. If you'd be willing to track the",
        "<ce>               sad beast down and put it out of its, and",
        "<ce>             our, misery, we could offer you, say, _reward_",
        "<ce>                      gold in return. Interested?",
        "                                     <--->",
        "<ce>               Actually, we have had a bit of excitement",
        "<ce>               in this dull old place lately. In a rather",
        "<ce>              routine atronachy class, one of the subjects",
        "<ce>                managed to ... well, the details are not",
        "<ce>                 important. What is, is that there's an",
        "<ce>                     atronach on the loose in %reg",
        "<ce>              that can easily be traced back to this Guild",
        "<ce>               and our maladministration. You're the type",
        "<ce>                   who could end this affair with the",
        "<ce>                     minimum of embarrassment, yes?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               A pity indeed. Well, I suppose some other",
        "<ce>                    fervent adventurer will aid us."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  You will? %oth, what a relief. The",
        "<ce>               miserable creature has apparently taken up",
        "<ce>               residence in a nasty little hole they call",
        "<ce>                   ___mondung_. For our reputation's",
        "<ce>                sake, it is essential that this be done",
        "<ce>                 quickly and quietly, so if you're not",
        "<ce>              able to dispatch the atronach in =1stparton_",
        "<ce>                days, don't bother coming back for your",
        "<ce>                           reward. Good day."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                 Am I wearing a silly hat and grinning",
        "<ce>                inanely? No? Then why do you take me for",
        "<ce>                  a fool? I'm perfectly aware that the",
        "<ce>                  atronach still lives. In the future,",
        "<ce>                 do not ask for jobs you are unable or",
        "<ce>                         unwilling to fulfill."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>              The hunter returns! You have saved us some",
        "<ce>                  considerable discomfiture with your",
        "<ce>                precipitate amelioration of our atronach",
        "<ce>                 crisis. A first-rate job, all around.",
        "<ce>                   Accept your gold and my gratitude."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I hear something escaped from the Mages Guild lab the other night.",
        "<--->",
        "%oth, I saw a shape skulking in the shadows right about then."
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
        "I hear they found out that atronach was made with the soul of %t's brother!",
        "<--->",
        "A lot of people feel safer knowing that atronach is dead.",
        "<--->",
        "Everybody's talking about that atronach that %ra hunted down."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I haven't forgotten about the atronach crisis, if that's what's concerning you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 I sent you to stop that atronach and",
        "<ce>                     you failed. No excuses, %pcf.",
        "<ce>                    Just leave me to my melancholia."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                      \"I would rather die than go",
        "<ce>                        back to the Mages Guild",
        "<ce>                      laboratory.\" The life fades",
        "<ce>                       from the atronach's eyes."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Mages Guild of ___questgiver_",
        " has hired me to find an atronach",
        " that escaped from their laboratory.",
        " It has laired in ___mondung_.",
        " I need to have the creature dead and be back",
        " in ___questgiver_ in =1stparton_ days."
      ]
    }
  ]
};
