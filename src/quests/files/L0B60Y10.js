// Translated from vendor/dfu-quests/Quests/L0B60Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B60Y10",
  "title": "The Veteran",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B60Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account the war hero at _mondung_ in ___mondung_. You will know the mark by the limp.",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "any": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "payment",
        "text": "The hero of Betony is dead. Take the fee, or pay for the mark's rites as the old accounters did?",
        "choices": [
          {
            "id": "keep",
            "text": "Take the fee, for heroes die like anyone else",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Spend it on the veteran's rites",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "fee",
        "text": "The hero of Betony is dead, and the fee is yours.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "rites",
        "text": "The hero of Betony is dead, and buried with rites your fee paid for. The old accounters would approve.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "Generic_Temple": 3,
          "The_Dark_Brotherhood": 2
        }
      },
      {
        "id": "failed",
        "text": "The veteran of Betony still limps through ___mondung_.",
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
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_mondung_": {
      "place": "remote weaponstore"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_F.00_": {
      "foe": "is Ancient_vampire"
    },
    "_F.01_": {
      "foe": "is Ranger"
    },
    "_F.02_": {
      "foe": "is Monk"
    },
    "_F.03_": {
      "foe": "is Barbarian"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1020 step 0 ",
        "pick one of _S.06_ _S.07_ _S.08_ _onehour_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _F.00_ saying 1021 ",
        "killed 1 _F.03_ saying 1021 ",
        "killed 1 _F.02_ saying 1021 ",
        "killed 1 _F.01_ saying 1021 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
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
      "head": "_S.06_ task:",
      "do": [
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _F.01_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _F.02_ at _mondung_ "
      ]
    },
    {
      "head": "_onehour_ task:",
      "do": [
        "place foe _F.03_ at _mondung_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _F.03_ saying 1022 ",
        "injured _F.02_ saying 1022 ",
        "injured _F.01_ saying 1022 ",
        "injured _F.00_ saying 1023 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  This could be a tough one, even for",
        "<ce>                    you %pcf. It's one of the best",
        "<ce>                     fighters in all of %reg. Are",
        "<ce>                      you sure you want this job?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   Don't blame you a bit. This could",
        "<ce>                        be a bit too dangerous."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Somehow I thought you might try for",
        "<ce>     this one. It's your funeral. This mark is no arena gladiator.",
        "<ce>                   We're talking about a veteran of",
        "<ce>                 the Betony war. Killed 9 men, if the",
        "<ce>                  stories are right. Go to _mondung_",
        "<ce>                     in ___mondung_. You'll be able",
        "<ce>                  to identify the mark easily because",
        "<ce>                   of the limp. A spear in the knee",
        "<ce>                  during the war caused it. Get back",
        "<ce>                       here in =1stparton_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   I don't know who you think you've",
        "<ce>                   killed, but it wasn't the target.",
        "<ce>                      Get back to ___mondung_ and",
        "<ce>                  finish what we were contracted for."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    What a battle! I heard about it",
        "<ce>                 already. Street gossip is faster than",
        "<ce>              a horse you know. Here's the _reward_ gold",
        "<ce>                       pieces for the job, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Such a shame, what's happening in Daggerfall."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I hear the queen is pregnant. At least that's what everyone is saying."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Did you hear about that war hero? Killed in a duel. What a shame."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Your battle with that war hero is still being told %pcn."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You failed in your contract to kill the war hero. The Brotherhood never forgets failure."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " My contract for the Dark Brotherhood",
        " in ___questgiver_ is a war hero at _mondung_,",
        " in ___mondung_. The deed must be",
        " done in =1stparton_ days."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                 \"You have succeeded...where all...the",
        "<ce>               soldiers in the...war of Betony failed.\"",
        "<ce>                                    ",
        "<ce>                   The contract has been fulfilled."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                   \"Do not think me a cripple, just",
        "<ce>                   because I have a limp. I'll still",
        "<ce>                       tear you limb from limb!\""
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                   This isn't a man! It's a vampire!"
      ]
    }
  ]
};
