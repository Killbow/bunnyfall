// Translated from vendor/dfu-quests/Quests/A0C41Y18.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C41Y18",
  "title": "The Mummy's Finger",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C41Y18.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Take the package to _dummy_ in ___dummy_",
        "done": {
          "any": [
            {
              "task": "_dummytalk_"
            },
            {
              "task": "_readletter_"
            }
          ]
        }
      },
      {
        "id": "sage",
        "text": "Ask around about the _finger_, and show it to someone learned in curses",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "step": 2
            },
            {
              "task": "_S.05_"
            }
          ]
        }
      },
      {
        "id": "tomb",
        "text": "Destroy the mummy in its tomb in ___dungeon_ to end the curse",
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_dungeon_"
      }
    ],
    "branches": [
      {
        "id": "curse",
        "text": "The curse ends at the mummy's tomb, or it follows the _finger_ to whoever holds it next.",
        "choices": [
          {
            "id": "keep",
            "text": "Destroy the mummy in its tomb",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Pass the _finger_ on to a stranger",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "success": "destroyed",
    "outcomes": [
      {
        "id": "destroyed",
        "text": "The mummy is destroyed in its tomb, and its curse with it.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "greater"
      },
      {
        "id": "passed",
        "text": "You passed the _finger_ on to a stranger, and the curse went with it.",
        "on": {
          "task": "_qlaltpath_"
        },
        "pay": "none"
      },
      {
        "id": "endured",
        "text": "A thousand and one nights passed, and the curse ran its course.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The mummy still walks at midnight.",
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
    "_finger_": {
      "item": "finger anyInfo 1015"
    },
    "_letter_": {
      "item": "letter used 1040"
    },
    "_gold1_": {
      "item": "gold"
    },
    "_gold2_": {
      "item": "gold"
    },
    "_sage_": {
      "person": "group Cleric remote anyInfo 1050 rumors 1050"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_dummy_": {
      "person": "group Innkeeper remote"
    },
    "_dungeon_": {
      "place": "remote dungeon0"
    },
    "_S.10_": {
      "clock": "1001.00:00 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is Mummy"
    },
    "_realmummy_": {
      "foe": "is Mummy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _sage_ item _finger_ ",
        "start timer _S.10_ ",
        "log 1010 step 0 ",
        "get item _letter_ ",
        "get item _finger_ ",
        "get item _gold1_ ",
        "start task _S.03_ ",
        "give pc nothing",
        "_letter_ used do _readletter_ ",
        "place foe _realmummy_ at _dungeon_ ",
        "destroy _giver_ "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "daily from 00:00 to 01:00 ",
        "create foe _F.00_ every 35 minutes 1001 times with 100% success "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _F.00_ saying 1016 ",
        "unset _S.02_ "
      ]
    },
    {
      "head": "_dummytalk_ task:",
      "do": [
        "clicked npc _dummy_",
        "say 1013"
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _sage_ ",
        "have _finger_ set _S.07_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "killed 1 _realmummy_ ",
        "say 1030 ",
        "make _gold1_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and _S.07_ ",
        "reveal _dungeon_ ",
        "log 1012 step 2 ",
        "say 1025 ",
        "unset _S.06_ _S.08_ _S.04_ _S.07_ "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.04_ and not _S.07_ ",
        "say 1026 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _realmummy_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "make _gold1_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for item _finger_ ",
        "log 1011 step 1 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  I need someone to deliver something",
        "<ce>                  for me, and I'm willing to pay very",
        "<ce>              generously. _gold1_ gold up front, _gold2_",
        "<ce>                       more when the job is done.",
        "<ce>                         Will you help me out?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    %oth, I'll never be rid of this",
        "<ce>                    thing! Why will no one help me?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Thank %god! You don't know how much",
        "<ce>                  this means to me. Here's your gold.",
        "<ce>                Now, take this to _dummy_ in ___dummy_.",
        "<ce>                 %G'll pay you the rest. I really must",
        "<ce>                   be going now. Thank you so much!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  _giver_ hands you a letter wrapped",
        "<ce>                around a small object and hurries away."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                  The pirates have been particularly",
        "<ce>                           active this year."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 Have you heard the story of the curse",
        "<ce>                  of the mummy's finger? Oh. Sorry. I",
        "<ce>                           didn't realize..."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 Some brave %ra went into ___dungeon_.",
        "<ce>                               Poor fool."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                The loons will be back early this year."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Do you think I'm fat? Everyone says",
        "<ce>                      I am, but I don't think so."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I have been hired to make a delivery",
        " to a _dummy_ of ___dummy_.",
        " My mysterious employer paid me _gold1_",
        " gold and promised _gold2_ more when I",
        " complete my assignment. No time frame",
        " was specified, but my employer seemed",
        " very anxious for me to be on my way."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have been tricked. The supposed",
        " delivery to _dummy_ was actually",
        " a cursed mummy finger."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have learned that the mummy whose",
        " curse I suffer is buried in ___dungeon_.",
        " I must destroy his true form or his",
        " spirit will continue to haunt me for",
        " 1001 nights."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce> Package? From _giver_? No, %g1",
        "<ce> would've told me beforehand. You must",
        "<ce> be mistaken. Why don't you read the",
        "<ce> contents to see who it's for?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>     I wouldn't know anything about that. Try asking at a temple.",
        "                                     <--->",
        "<ce>              _sage_ knows about such things. Go ask %g2.",
        "                                     <--->",
        "<ce>         Have you tried asking around at __sage_ in ___sage_?",
        "                                     <--->",
        "<ce>     I hear that someone in ___sage_ might know about such things.",
        "                                     <--->",
        "<ce>      They say that _sage_ is the foremost expert in such things.",
        "                                     <--->",
        "<ce>                   Maybe that sage at __sage_ knows."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                  He who stole my _finger_ must die!",
        "                                     <--->",
        "<ce>                        I come for my _finger_.",
        "                                     <--->",
        "<ce>                Accept your doom. Lay down your weapon.",
        "                                     <--->",
        "<ce>                       My _finger_, my _finger_.",
        "                                     <--->",
        "<ce>            You have my _finger_. Without it, I cannot rest.",
        "                                     <--->",
        "<ce>          You may destroy me this night, but I shall return.",
        "                                     <--->",
        "<ce>              I will rise again to come for my _finger_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>              All who violate my tomb must be destroyed!"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                    Let me see the _finger_. Ah...",
        "<ce>                Yes, it bears the curse of =realmummy_.",
        "<ce>                  Each night, for 1001 nights, at the",
        "<ce>                    stroke of midnight the spirit of",
        "<ce>                    =realmummy_ will visit the owner",
        "<ce>                   of this _finger_. The only way to",
        "<ce>                   break the curse is to destroy the",
        "<ce>                    real =realmummy_ in his tomb at",
        "<ce>                              ___dungeon_."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>                What you describe sounds like a classic",
        "<ce>                mummy's curse, but without the _finger_",
        "<ce>               itself, I cannot tell you more than that.",
        "<ce>             Bring it to me, and I may be able to determine",
        "<ce>                          from whence it came."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>               With =realmummy_ dead, you know you have",
        "<ce>                   rid yourself of %g3 curse forever."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "Dear Stranger,",
        " ",
        " I hope you will forgive me for what I have",
        " done, but I had no choice. The mummy has",
        " haunted me every night since I found this",
        " cursed finger. I've tried throwing it away,",
        " but it did no good. A learned sage advised me",
        " that only by finding the mummy's tomb or by giving",
        " the finger away could I be rid of its hateful",
        " curse. I am no warrior, and who would knowingly",
        " take up this burden for me? You looked brave",
        " enough to endure the curse and perhaps solve it.",
        " Please understand, I meant you no harm, but I",
        " would have been killed or driven mad otherwise!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                 _sage_ is a noted sage from ___sage_.",
        "                                     <--->",
        "<ce>                     You'll find _sage_ in __sage_",
        "<ce>                              in ___sage_."
      ]
    }
  ]
};
