// Translated from vendor/dfu-quests/Quests/L0B50Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B50Y11",
  "title": "Taking on the Thieves Guild",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B50Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "kill",
        "text": "Assassinate _marknpc_ in ___questgiver_. He moves around a lot, and keeps bodyguards.",
        "done": {
          "task": "_S.07_"
        }
      },
      {
        "id": "pay",
        "text": "Pay _mistress_ the fifty gold she asked to sell out _marknpc_",
        "optional": true,
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_S.20_"
        },
        "mark": "_mistresshome_"
      },
      {
        "id": "rendezvous",
        "text": "Catch _marknpc_ alone at _mistresshome_ around six o'clock",
        "optional": true,
        "open": {
          "task": "_S.20_"
        },
        "done": {
          "task": "_S.07_"
        },
        "mark": "_mistresshome_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ for your guild fee",
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "task": "_vamp3_"
        }
      }
    ],
    "branches": [
      {
        "id": "mistress",
        "text": "_marknpc_'s mistress will sell him out for fifty gold.",
        "choices": [
          {
            "id": "buy",
            "text": "Pay her price",
            "sets": "_yes_"
          },
          {
            "id": "refuse",
            "text": "Refuse",
            "sets": "_no_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "bought",
        "text": "Fifty gold bought an hour of _marknpc_'s time from his own mistress, and you spent it well.",
        "on": {
          "all": [
            {
              "task": "_vamp3_"
            },
            {
              "task": "_yes_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "The_Thieves_Guild": -3
        }
      },
      {
        "id": "hunted",
        "text": "You would not buy _marknpc_ from his mistress, and found him anyway. The Brotherhood respects a hunter.",
        "on": {
          "all": [
            {
              "task": "_vamp3_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": -3,
          "The_Dark_Brotherhood": 2
        }
      },
      {
        "id": "done",
        "text": "_marknpc_ fell, bodyguards, spells and all. The Thieves Guild has one schemer fewer.",
        "on": {
          "task": "_vamp3_"
        },
        "pay": "standard",
        "standing": {
          "The_Thieves_Guild": -3
        }
      },
      {
        "id": "failed",
        "text": "Seven days passed, and _marknpc_ still moves around ___questgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_bribe3_": {
      "item": "gold range 50 to 50"
    },
    "_mistress_": {
      "person": "face 3 group Group_7.2 female local"
    },
    "_questgiver_": {
      "person": "face 1 group Questor"
    },
    "_marknpc_": {
      "person": "face 5 faction The_Thieves_Guild male local anyInfo 1030"
    },
    "_house_": {
      "place": "local house2"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_guildhall_": {
      "place": "local random"
    },
    "_mistresshome_": {
      "place": "local house2"
    },
    "_fakeplace_": {
      "place": "local random"
    },
    "_S.00_": {
      "clock": "7.00:00 0 flag 1 range 0 1"
    },
    "_home_": {
      "foe": "is Thief"
    },
    "_F.01_": {
      "foe": "is Sorceror"
    },
    "_F.02_": {
      "foe": "is Knight"
    },
    "_F.03_": {
      "foe": "is Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _mistresshome_ person _mistress_ ",
        "dialog link for location _house_ ",
        "dialog link for location _guildhall_ ",
        "dialog link for location _fakeplace_ ",
        "start timer _S.00_ ",
        "log 1010 step 0 ",
        "pc at _fakeplace_ set _S.11_ ",
        "place npc _mistress_ at _mistresshome_ ",
        "place npc _marknpc_ at _fakeplace_ "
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
        "daily from 00:00 to 10:00 ",
        "pc at _house_ set _S.05_ ",
        "cast Shield spell on _home_ ",
        "place foe _home_ at _house_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "daily from 19:01 to 23:59 ",
        "pc at _inn_ set _S.05_ ",
        "cast Shield spell on _home_ ",
        "place foe _home_ at _inn_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "daily from 10:01 to 18:00 ",
        "pc at _guildhall_ set _S.05_ ",
        "cast Shield spell on _home_ ",
        "place foe _home_ at _guildhall_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 18:01 to 19:00 ",
        "pc at _mistresshome_ set _S.06_ ",
        "place foe _home_ at _mistresshome_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "create foe _F.03_ every 2 minutes 5 times with 50% success ",
        "create foe _F.02_ every 4 minutes 5 times with 50% success ",
        "create foe _F.01_ every 3 minutes 5 times with 50% success "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _home_ saying 1031 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _mistress_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _S.07_ and _S.21_ ",
        "say 1015 ",
        "clear _S.21_ _clearclick_ "
      ]
    },
    {
      "head": "_vamp3_ task:",
      "do": [
        "when _S.07_ and _S.21_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "hide npc _marknpc_ "
      ]
    },
    {
      "head": "until _S.11_ performed:",
      "do": [
        "restore _marknpc_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.04_ and _S.08_ and not _S.07_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.04_ and _S.08_ and _S.07_ ",
        "say 1022 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when not _S.04_ and _S.08_ and not _S.07_ ",
        "prompt 1020 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "variable _yes_",
      "do": []
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "clicked _mistress_ and at least 50 gold otherwise do _S.18_ "
      ]
    },
    {
      "head": "variable _S.18_",
      "do": []
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.17_ and _no_ ",
        "get item _bribe3_ "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.17_ and _yes_ ",
        "say 1023 ",
        "unset _S.08_ "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 We have an interesting job available",
        "<ce>                       to a high-ranking member",
        "<ce>                  of the Thieves Guild. This will be",
        "<ce>                     a tough one. Do you want it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    It's not for the faint of heart.",
        "                                     <--->",
        "<ce>                  Understood. Come back when you are",
        "<ce>                       interested in real work."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   You are a sharp one. The target's",
        "<ce>                      name is _marknpc_, here in",
        "<ce>                       ___questgiver_. %G moves",
        "<ce>                      around a lot and is usually",
        "<ce>                 protected by bodyguards. Be careful.",
        "<ce>                 You have seven days. When it is done,",
        "<ce>                 return here and I will pay you _gold_",
        "<ce>                      gold. Ask for _questgiver_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Excellent work %pcn.",
        "<ce>                  I hope it wasn't too rough for you.",
        "<ce>                        Here is your guild fee."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_marknpc_ may find trouble after all the enemies %g's made.",
        "<--->",
        "_marknpc_ will come to a bloody end, mark my words."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_marknpc_ has moved out of %reg, but %g'll be back."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_marknpc_ made too many mistakes -- %g was doomed long ago.",
        "<--->",
        "No one's surprised that _marknpc_ is dead -- %g was a troublemaker."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I haven't forgotten what you did to _marknpc_, %pcf. Don't worry about that."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     _marknpc_ still lives, %pcf.",
        "<ce>                'Tis not an honorable situation in any",
        "<ce>                way, and I am not the least bit amused."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I have accepted a job to assassinate",
        " _marknpc_ of ___questgiver_ for",
        " the Dark Brotherhood. My contact",
        " _questgiver_ told me",
        " that he moves around a lot. I",
        " have seven days to finish the job."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                       _marknpc_ is still alive.",
        "<ce>                        Don't toy with me %pcn.",
        "<ce>                  The Dark Brotherhood does not have",
        "<ce>                   a sense of humor. I did just hear",
        "<ce>                      that _fakeplace_ is a false",
        "<ce>                  address. Don't bother going there.",
        "<ce>                   See if you can dig up other clues",
        "<ce>                      about where %g spends time."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    _marknpc_ enjoys an occasional",
        "<ce>                rendezvous with me. %G never stays long.",
        "<ce>                   %G just uses me for %g3 pleasure.",
        "<ce>                 For 50 gold I'll gladly sell %g2 out."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                       Help! _marknpc_! There is",
        "<ce>                      an assassin in the house!"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                      You killed _marknpc_! Just",
        "<ce>                    let me live and I swear I won't",
        "<ce>                         tell them who did it."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                     _marknpc_ comes here every day",
        "<ce>                   at around 6 o'clock. %G sends %g3",
        "<ce>                   bodyguards away. %G is only here",
        "<ce>                          for an hour or so."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                 _marknpc_ is a thief and a scoundrel.",
        "                                     <--->",
        "<ce>  Everyone thinks _marknpc_ hangs out at _fakeplace_, but %g doesn't.",
        "                                     <--->",
        "<ce>            _marknpc_ usually spends %g3 evenings at _inn_.",
        "                                     <--->",
        "<ce>            _marknpc_ spends %g3 mornings sleeping at home.",
        "                                     <--->",
        "<ce>   _marknpc_ lives at _house_, but %g doesn't spend much time there.",
        "                                     <--->",
        "<ce>       In the afternoons, _marknpc_ can be found at _guildhall_.",
        "                                     <--->",
        "<ce>  I've heard that _guildhall_ is a Thieves Guild hangout. Try there.",
        "                                     <--->",
        "<ce>                       _marknpc_ has a mistress.",
        "                                     <--->",
        "<ce>             _marknpc_'s mistress lives at _mistresshome_.",
        "                                     <--->",
        "<ce>                  _marknpc_ has a lot of bodyguards.",
        "                                     <--->",
        "<ce>   When _marknpc_ visits %g3 mistress, %g sends %g3 bodyguards away.",
        "                                     <--->",
        "<ce>            I wouldn't tangle with _marknpc_'s bodyguards.",
        "                                     <--->",
        "<ce>              They say _marknpc_ is protected by spells."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                 _marknpc_ falls to the ground, dead.",
        "<ce>                    The Brotherhood will be proud."
      ]
    }
  ]
};
