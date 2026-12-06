// Translated from vendor/dfu-quests/Quests/A0C00Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y10",
  "title": "The Duel",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "inn",
        "text": "Be at _inn_ in six hours for your duel with _giver_",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "task": "_S.07_"
            }
          ]
        },
        "mark": "_inn_"
      },
      {
        "id": "champion",
        "text": "Defeat the champion _giver_ sent to fight you",
        "open": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "task": "_S.07_"
            }
          ]
        },
        "done": {
          "task": "_S.07_"
        },
        "mark": "_inn_"
      }
    ],
    "branches": [
      {
        "id": "quarrel",
        "text": "_giver_ takes offense in the street and wants your blood for it.",
        "choices": [
          {
            "id": "duel",
            "text": "Accept the duel",
            "sets": "_S.04_"
          },
          {
            "id": "walk",
            "text": "Let it go and walk on",
            "sets": "_S.05_"
          }
        ]
      }
    ],
    "success": "won",
    "outcomes": [
      {
        "id": "won",
        "text": "_giver_'s champion lies dead at _inn_, and your honor is satisfied.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "standard"
      },
      {
        "id": "walked",
        "text": "You walked away from a quarrel over words, and no blood was spilt.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "You never came to _inn_, and _giver_ calls you a coward to anyone who will listen.",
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
    "_giver_": {
      "person": "face 4 group Questor"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_S.00_": {
      "clock": "06:00"
    },
    "_S.01_": {
      "clock": "12:00"
    },
    "_S.02_": {
      "clock": "01:00"
    },
    "_F.00_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.01_ ",
        "start timer _S.02_ ",
        "start timer _S.00_ ",
        "prompt 1025 yes _S.03_ no _S.05_ ",
        "pc at _inn_ set _S.08_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "place foe _F.00_ at _inn_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "hide npc _giver_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "prompt 1016 yes _S.04_ no _S.05_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "log 1003 step 0 ",
        "say 1018 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "say 1027",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _F.00_ saying 1019 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _F.00_ ",
        "give pc nothing "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when not _S.08_ and _S.07_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              Excuse me?! Can't you see I'm busy, you smelly",
        "<ce>             %ra? Are you looking for trouble or something?",
        "                                     <--->",
        "<ce>           What? What did you say? I hope I didn't hear you",
        "<ce>                 say something. Did you say something?",
        "                                     <--->",
        "<ce>            Can't you see I'm busy?! And not in a good mood,",
        "<ce>               I might add! If you don't leave now, there",
        "<ce>                could be trouble. Is that what you want?",
        "                                     <--->",
        "<ce>            Well, excuse me! Didn't want to get in your way,",
        "<ce>               you fat %ra pig. You want to step outside?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  That's more like it. Now shove off.",
        "                                     <--->",
        "<ce>            I didn't think so. Go on with whatever you do.",
        "                                     <--->",
        "<ce>                Didn't think you would say yes, anyway.",
        "<ce>                       Now begone with yourself."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Oh... you want to play, do you?",
        "                                     <--->",
        "<ce>                     I think we've got a live one!",
        "                                     <--->",
        "<ce>                       Well... looks like my day",
        "<ce>                       just got more interesting!",
        "                                     <--->",
        "<ce>                 You really are as stupid as you look!",
        "<ce>                       Fine, %ra, I'll play too.",
        "                                     <--->",
        "<ce>          So that's the way you want it! I'm game to any %ra!"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "%qdt:",
        " I have agreed to duel with _giver_ at",
        " _inn_ in ___giver_ in six hours."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    As you gaze down on your fallen",
        "<ce>                     adversary, you know that your",
        "<ce>                       honor has been satisfied."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                      _giver_ has challenged some",
        "<ce>                        wandering %ra to a duel!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                     Aren't you that coward, %pcn?",
        "<ce>                    You refused a duel, didn't you?",
        "                                     <--->",
        "<ce>                         I heard that _giver_",
        "<ce>                 challenged someone to a duel, and the",
        "<ce>                        sap didn't even show up!"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                       You're the %ra that beat",
        "<ce>                          _giver_'s champion!",
        "<ce>                               Well done!",
        "                                     <--->",
        "<ce>                        I heard the _giver_ was",
        "<ce>                    publicly embarrassed when some",
        "<ce>       wandering adventurer beat %g3 champion. Serves %g2 right."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                    %oth. I had hoped never to see",
        "<ce>                 you again. You bested my champion in a",
        "<ce>                  duel, but I am an honorable person.",
        "                                     <--->",
        "<ce>                  Don't hurt me! You beat my champion",
        "<ce>                     in a duel, isn't that enough?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Hah! You didn't even bother to show",
        "<ce>                  up for the duel. Thought I wouldn't",
        "<ce>                    remember, eh? Shove off, coward!"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                     Oh, smelly one. 'Tis not your",
        "<ce>                      lucky day. How about a duel?",
        "                                     <--->",
        "<ce>               Then we shall settle this like warriors.",
        "<ce>                       What do you say to a duel?",
        "                                     <--->",
        "<ce>                  I settle my arguments the old way.",
        "<ce>                           How about a duel?",
        "                                     <--->",
        "<ce>                   We'll settle this one. At least,",
        "<ce>                    I will! How about a duel later?"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>             Excellent! Ha ha! A duel it is. But not here,",
        "<ce>              pig. Six hours from now, at _inn_. I'll see",
        "<ce>                               you there.",
        " ",
        "                                     <--->",
        "<ce>                  A bad decision, %ra. The duel is on",
        "<ce>                       then. Meet me at _inn_ in",
        "<ce>                      six hours. I'll be waiting!",
        "                                     <--->",
        "<ce>             Don't push too hard. Effort like that killed",
        "<ce>             a horse of mine ... and it may kill you! Meet",
        "<ce>                   me at _inn_ and we'll settle this.",
        "<ce>                 Be there in six hours. I must prepare.",
        "                                     <--->",
        "<ce>             A duel it is! You'll be sorry... but you had",
        "<ce>                your chance to keep walking. Meet me at",
        "<ce>             _inn_ in six hours and we'll settle this one."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                    Then the %ra is not a coward as",
        "<ce>                     _giver_ said you were. %G paid",
        "<ce>                  me well to come here and cut you to",
        "<ce>                pieces. And I shall. Prepare for battle!",
        "                                     <--->",
        "<ce>              It's you! _giver_ said you would be here,",
        "<ce>                    and I always finish %g3 fights.",
        "                                     <--->",
        "<ce>                  You should watch who you mess with.",
        "<ce>                 _giver_ has many friends. Now prepare",
        "<ce>                                to die!"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>            This could get ugly. Not as ugly as you, but I",
        "<ce>             have no problem cutting your head off for such",
        "<ce>           words! You want this to turn into a battle, do ya?",
        "                                     <--->",
        "<ce>                You're lookin' for a fight, aren't you?",
        "<ce>                     Is that what you want, child?",
        "                                     <--->",
        "<ce>                  Oh... we do have a live one... with",
        "<ce>                  weapons! You want to use that on me?",
        "                                     <--->",
        "<ce>          The two fights I got into yesterday didn't end well",
        "<ce>           for the other pigs! You want to take me on, do ya?"
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>                   I didn't think so. Now shove off.",
        "                                     <--->",
        "<ce>                  That's more like it. Now leave me.",
        "                                     <--->",
        "<ce>                   Now we see who you are. Goodbye.",
        "                                     <--->",
        "<ce>                  Pass on by then. I don't have time",
        "<ce>                            to waste on you.",
        "                                     <--->",
        "<ce>                    Then move along. I have a busy",
        "<ce>                               day ahead."
      ]
    }
  ]
};
