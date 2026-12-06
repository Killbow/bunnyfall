// Translated from vendor/dfu-quests/Quests/E0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "E0B00Y00",
  "title": "The Desecrated Temple",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/E0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the werecreature lurking in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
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
        "text": "The werecreature is dead, and the Balance at ___mondung_ is righted.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The werecreature still lurks in ___mondung_.",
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
      "place": "remote dungeon4"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_wolf_": {
      "foe": "is Werewolf"
    }
  },
  "stages": [
    {
      "head": "Foe boar is Wereboar",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "pick one of _wereboar_ _werewolf_ "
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
        "killed 1 _wolf_ saying 1020 ",
        "killed 1 boar saying 1020 "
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
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_werewolf_ task:",
      "do": [
        "place foe _wolf_ at _mondung_ "
      ]
    },
    {
      "head": "_wereboar_ task:",
      "do": [
        "place foe boar at _mondung_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             As a matter of fact, we could doubtlessly use",
        "<ce>             someone like you. There's a desecrated temple",
        "<ce>                     nearby called ___mondung_. You",
        "<ce>              may have heard of it. For some time, it has",
        "<ce>              been a home to evil, but we have ignored its",
        "<ce>               influence. It is a counterbalance to other",
        "<ce>              forces, after all. Now the balance has been",
        "<ce>                upset. I need someone to right it. Sound",
        "<ce>                  like something you could help with?",
        "                                     <--->",
        "<ce>                    The Balance in ___mondung_ has",
        "<ce>             been unbound by a new intrusion that threatens",
        "<ce>                our efforts at bringing harmony to %reg.",
        "<ce>              We need a champion, someone like you, to set",
        "<ce>                 ___mondung_ to right. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                Disappointing. Well, we'll find someone",
        "<ce>                           else doubtlessly."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Excellent, %pcf. What we",
        "<ce>             need is to have a certain powerful lycanthrope",
        "<ce>              who has established its lair in that unholy",
        "<ce>                        ___mondung_ slain. It is",
        "<ce>               threatening the expansion of our order in",
        "<ce>               that area. If you are not back here after",
        "<ce>               =1stparton_ days have passed, we will move",
        "<ce>             against it ourselves, and your reward will be",
        "<ce>              forfeit. Obviously, you had best be on your",
        "<ce>                 way. Fare thee well and best of luck.",
        "                                     <--->",
        "<ce>                     %oth, that's good, %pcf. Now,",
        "<ce>           there are but =1stparton_ days we can give you to",
        "<ce>                  restore equilibrium in ___mondung_,",
        "<ce>            and the fastest, most appropriate way we know of",
        "<ce>            is for you to slay the lycanthrope who has made",
        "<ce>                 its foul nest in ___mondung_'s bowels.",
        "<ce>                 Pray hurry, %pcf. If you are not here",
        "<ce>              when =1stparton_ suns have set, your reward",
        "<ce>                            with be forfeit."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    You had best move along, %pcf.",
        "<ce>                 You do not have very much more time to",
        "<ce>                kill that werebeast. =1stparton_ days",
        "<ce>                             to be precise."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>              You have done a great service to the Temple",
        "<ce>                     of Arkay, %pcf. One that will",
        "<ce>               not be forgotten. Enjoy your _reward_ gold",
        "<ce>                      -- you certainly deserve it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I've heard there's some kind of werewolf on the loose around here.",
        "<--->",
        "I hear the wereboar's found a lair in someplace called ___mondung_.",
        "<--->",
        "Didja hear that howling last night? Wolf howling?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Lupines are real nomads, I guess. I hear our loup moved down south.",
        "<--->",
        "My cousin tells me that our wereboar was spotted down south aways."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear they found out that werewolf was a priest during the day!",
        "<--->",
        "A lot of people feel safer knowing that wereboar is dead.",
        "<--->",
        "You heard about that werecreature some %ra hunted down?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How may I assist thee who restored the balance within ___mondung_?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You failed to slay that lupine, %pcf. I am sorely aggrieved."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " the Temple of Arkay offered to",
        " pay me _reward_ gold pieces to slay",
        " a werecreature lurking in",
        " ___mondung_, a former",
        " temple of theirs. I have =1stparton_",
        " days to do it and be back to",
        " ___questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    You have slain the lycanthrope",
        "<ce>                            of ___mondung_."
      ]
    }
  ]
};
