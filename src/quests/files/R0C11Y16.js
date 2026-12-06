// Translated from vendor/dfu-quests/Quests/R0C11Y16.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C11Y16",
  "title": "Espionage Equipment",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C11Y16.txt",
  "sheet": {
    "objectives": [
      {
        "id": "telescope",
        "text": "Take the telescope to _npc1_ at __npc1_ in ___npc1_",
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "relic",
        "text": "Bring the relic to _npc2_ at __npc2_ in ___npc2_",
        "open": {
          "task": "_S.03_"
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
        "id": "silence",
        "text": "_npc2_ would buy your silence about the holy relic with gold.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold and forget you ever saw _npc2_",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Refuse it, and the temple will hear of this",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "quiet",
        "text": "The relic is in _npc2_'s hands, and you never saw who took it.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "told",
        "text": "The relic's temple will hear where it went, and _questgiver_'s spies will hear who told.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "Generic_Temple": 4
        }
      },
      {
        "id": "failed",
        "text": "The relic never reached _npc2_, and _questgiver_'s spy went without.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_item1_": {
      "item": "telescope"
    },
    "_item2_": {
      "item": "Holy_relic"
    },
    "_questgiver_": {
      "person": "face 140 group Questor"
    },
    "_npc1_": {
      "person": "group Local_3.0 remote"
    },
    "_npc2_": {
      "person": "face 248 group Local_3.1 remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1015 step 0 ",
        "get item _item1_ ",
        "create npc _npc1_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item2_ and _npc2_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "variable _pchasitem2_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _item1_ and _npc1_ clicked ",
        "start timer _2ndparton_ ",
        "log 1016 step 1 ",
        "get item _item2_ ",
        "say 1010 ",
        "create npc _npc2_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _1stparton_ and not _S.03_ ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item1_ permanent "
      ]
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "make _item2_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                If you have a couple days to spare and",
        "<ce>                wouldn't mind being _reward_ gold pieces",
        "<ce>                   richer, I have a mission requiring",
        "<ce>                        some speed and delicacy."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     No? I wasn't expecting you to",
        "<ce>                   turn down _reward_ gold for a few",
        "<ce>                  days' work. How many peasants would",
        "<ce>                   murder for that kind of money? Ah,",
        "<ce>                      well. Your life, I suppose."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Excellent, %pcf. Now, I have",
        "<ce>                       a spy, _npc1_ in ___npc1_",
        "<ce>                 who needs a telescope to continue %g3",
        "<ce>                  surveillance activities. I am given",
        "<ce>                  to understand %g has found something",
        "<ce>                   of interest to a mutual friend of",
        "<ce>                  ours, which needs to be delivered as",
        "<ce>                 well. So, here is the telescope. Take",
        "<ce>                           it to a =npc1_ in",
        "<ce>                       a place called __npc1_ in",
        "<ce>                        ___npc1_, and there you",
        "<ce>                  will get further instructions. Good",
        "<ce>                           luck to you, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  Hanging around here won't make you",
        "<ce>                          any wealthier, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           You must be %pcn.",
        "<ce>                     _npc1_ told me to expect you.",
        "<ce>                          I am _npc2_. Let me",
        "<ce>                    have a look at that relic. Very",
        "<ce>                    interesting, indeed. Well, here's",
        "<ce>                  your _reward_ gold pieces. You never",
        "<ce>                            saw me, got it?"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "If _questgiver_ really has a spy network, it must be pretty well-hidden.",
        "<--->",
        "It's said that _npc1_ is a spy, but %g never leaves __npc1_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Turns out they caught _npc1_ and confiscated %g3 ill-gotten loot.",
        "<--->",
        "They say _npc1_ was a spy in the service of _questgiver_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I always get the feeling I'm being watched everywhere in ___npc1_.",
        "<--->",
        "I wonder if they'll ever find that relic that was lifted from the palace."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, if it isn't my favorite spy. How goes it with you, young %pcf?",
        "<--->",
        "I understand that the enterprise went off without a hitch. Well done, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  That quest I sent you on was rather",
        "<ce>                 a failure, wasn't it? There isn't any",
        "<ce>                  pressing reason why I should talk to",
        "<ce>                         you at all, is there?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                     Excellent timing, %pcf. Allow",
        "<ce>                   me to introduce myself. My name is",
        "<ce>                          _npc1_ and I believe",
        "<ce>                  that's my telescope you're carrying.",
        "<ce>                        _questgiver_, I believe,",
        "<ce>                   told you I would have a little job",
        "<ce>                    for you. Take this relic over to",
        "<ce>                         a =npc2_ in ___npc2_.",
        "<ce>                         The name's _npc2_ and",
        "<ce>                      you'll find %g2 at __npc2_.",
        "<ce>                Your gold will be waiting for you there,",
        "<ce>                  as well. Better be on your way; %g",
        "<ce>                 expects you there in =2ndparton_ days."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " A spy in the employ of",
        " _questgiver_ of ___questgiver_",
        " needs a telescope and I have been asked",
        " to deliver it. I have =1stparton_ days",
        " to get to _npc1_ in",
        " ___npc1_ at a place called __npc1_.",
        " Once there, I will be given further",
        " instructions."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I gave _npc1_ %g3",
        " telescope and %g sent me on to someone named",
        " _npc2_ of ___npc2_ with",
        " a relic of some kind. I have =2ndparton_",
        " days to get to _npc2_'s",
        " place in ___npc2_, __npc2_."
      ]
    }
  ]
};
