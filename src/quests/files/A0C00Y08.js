// Translated from vendor/dfu-quests/Quests/A0C00Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y08",
  "title": "The Assassin",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "kill",
        "text": "Find _darkb_ and kill them. The townsfolk of ___questgiver_ know where to look.",
        "done": {
          "task": "_S.07_"
        }
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ within the week for your pay",
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "task": "_S.10_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_darkb_ is dead, _questgiver_ has their revenge, and the Brotherhood has your name.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_darkb_ still lives, and the Dark Brotherhood is after _questgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor anyInfo 1030 rumors 1031"
    },
    "_darkb_": {
      "person": "face 1 faction The_Dark_Brotherhood remote anyInfo 1032 rumors 1033"
    },
    "_place_": {
      "place": "local random"
    },
    "_S.00_": {
      "clock": "7.00:00 0 flag 1 range 0 1"
    },
    "_bard_": {
      "foe": "is Bard"
    },
    "_rogue_": {
      "foe": "is Rogue"
    },
    "_archer_": {
      "foe": "is Archer"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "log 1010 step 0 ",
        "pc at _place_ set _S.11_ ",
        "place npc _darkb_ at _place_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "restrain foe _archer_ ",
        "place foe _archer_ at _place_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "restrain foe _bard_ ",
        "place foe _bard_ at _place_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "restrain foe _rogue_ ",
        "place foe _rogue_ at _place_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "restrain foe _spellsword_ ",
        "place foe _spellsword_ at _place_ "
      ]
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _rogue_ saying 1023 ",
        "injured _archer_ saying 1021 ",
        "injured _bard_ saying 1022 ",
        "injured _spellsword_ saying 1024 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _archer_ ",
        "killed 1 _bard_ ",
        "killed 1 _rogue_ ",
        "killed 1 _spellsword_ ",
        "change repute with _darkb_ by -20 ",
        "legal repute -20"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.08_ and not _S.07_ ",
        "say 1015 ",
        "clear _S.08_ _clearclick_"
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.08_ and _S.07_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "pick one of _S.01_ _S.02_ _S.03_ _S.04_ ",
        "hide npc _darkb_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             My name is unimportant. All you need to know",
        "<ce>               is that I need someone who isn't afraid to",
        "<ce>            spill a little blood for, say, _gold_ gold. Tell",
        "<ce>            me now if you're not interested. Are you willing",
        "<ce>                           to take this job?",
        "                                     <--->",
        "<ce>               Shhh! Keep your voice down. Before I say",
        "<ce>              anything else, are you the kind of %ra that",
        "<ce>               will kill for gold? How about _gold_ gold?",
        "                                     <--->",
        "<ce>             I am looking for someone that won't faint at",
        "<ce>            the sight of blood. Human blood. For _gold_ gold,",
        "<ce>                         would you kill a man?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                           You never saw me.",
        "                                     <--->",
        "<ce>        Scram. I don't want anyone to see us talking together.",
        "                                     <--->",
        "<ce>                          Fine. Be that way."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>              I want _darkb_ killed. The problem is that",
        "<ce>           the Dark Brotherhood won't take the job. Something",
        "<ce>           about a favor they owe. I need an independent. Do",
        "<ce>           the job and get back to me within a week and I'll",
        "<ce>          pay you the _gold_ gold. Just ask for _questgiver_.",
        "<ce>                  I'll be waiting right here for you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            Revenge is mine! By the way, you had better get",
        "<ce>            out of town. I hear the Brotherhood caught wind",
        "<ce>                    of this. Here's your money, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                  I hear _questgiver_ hates _darkb_.",
        "                                     <--->",
        "<ce>             _darkb_ is connected to the Dark Brotherhood."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>             Someone slew _darkb_, and in public, no less!",
        "                                     <--->",
        "<ce>                Did you hear about the murder? _darkb_",
        "<ce>                       was slain by an assassin.",
        "                                     <--->",
        "<ce>              I never did like _darkb_. I'm glad someone",
        "<ce>                  finally offed %g2. I hear it was the",
        "<ce>                           Dark Brotherhood."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>               Keep your voice down. You killed _darkb_",
        "<ce>            for me, and I acknowledge the debt, but I don't",
        "<ce>           want people thinking I had anything to do with it."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>              I hired you to do a job, but you couldn't.",
        "<ce>                  All you had to do was kill _darkb_.",
        "<ce>               Now it's too late, and the Dark Brotherhood",
        "<ce>                   is after me. Just leave me alone."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I accepted a contract to kill _darkb_.",
        " I have a week to get back to _questgiver_",
        " of ___questgiver_ with the deed done."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                _darkb_ isn't dead! What kind of a fool",
        "<ce>                        do you take me for, %pcf?"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                         Help! Murderer! Help!"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>         Cur! What kind of assassin are you? To arms! To arms!"
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                            I'm hit! %oth."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>          Coward! You attack me without cause or provocation."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>              _questgiver_? I don't know much about %g2.",
        "<ce>                           Keeps to %g2self."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>          I hear _questgiver_ has some pretty shady friends.",
        "<ce>                    But you didn't hear it from me."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                A fine upstanding citizen. Ask anyone."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>                  _darkb_ is usually at _place_, but",
        "<ce>                I wouldn't get mixed up in %g3 affairs.",
        "<ce>                    Just a friendly word of advice."
      ]
    }
  ]
};
