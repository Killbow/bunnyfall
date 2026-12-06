// Translated from vendor/dfu-quests/Quests/R0C10Y17.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y17",
  "title": "A Special Substance",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y17.txt",
  "sheet": {
    "objectives": [
      {
        "id": "trade",
        "text": "Bring the _item1_ to the alchemist _npc1_ at __npc1_ in ___npc1_",
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "deliver",
        "text": "Take the _item2_ to _npc2_ at __npc2_ in ___npc2_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_npc2_ has the _item2_ and swears the effect is heavenly.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The substance never reached _npc2_.",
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
      "item": "misc"
    },
    "_item2_": {
      "item": "drug"
    },
    "_questgiver_": {
      "person": "face 136 group Questor"
    },
    "_npc1_": {
      "person": "group Chemist remote"
    },
    "_npc2_": {
      "person": "face 248 group Local_3.0 remote"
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
        "log 1010 step 0 ",
        "get item _item1_ "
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
        "log 1011 step 1 ",
        "get item _item2_ ",
        "say 1012 "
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
        "make _item1_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "make _item2_ permanent ",
        "change repute with _questgiver_ by -2 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I was wondering if you might do me a",
        "<ce>                 small favor. You see, I have a friend",
        "<ce>                  who requires a certain shipment of a",
        "<ce>                 certain substance brought by a certain",
        "<ce>                 time. I trust I'm making myself clear.",
        "<ce>               Are you available for such an assignment,",
        "<ce>             given a payment of, say, _reward_ gold pieces?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   Well, I'm certainly disappointed.",
        "<ce>                  I would've expected more enthusiasm.",
        "<ce>                     Ah well, it's these times that",
        "<ce>                 breed sloth and indolence, I suppose."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  So, you are available. Well, that's",
        "<ce>                 grand, I must say. Now then, here's a",
        "<ce>                       whatsamajig, a _item1_. It",
        "<ce>                 needs to be brought to an alchemist I",
        "<ce>                      know by the name of _npc1_.",
        "<ce>                       You'll find %g2 at __npc1_",
        "<ce>                       in ___npc1_. With luck, %g",
        "<ce>                will have something for you to bring to",
        "<ce>                        my friend, _npc2_. Well,",
        "<ce>                        you best be off. _npc1_",
        "<ce>                     told me %g needed the _item1_",
        "<ce>                      in =1stparton_ days or less.",
        "<ce>                   Thank you and have a good journey."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                We'll have plenty of time to chat more",
        "<ce>                 once you've completed your assignment."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   %oth, I was wondering when you'd",
        "<ce>                        get here. You are %pcf?",
        "<ce>                            I'm _npc2_, and",
        "<ce>                    that, I believe, is my _item2_.",
        "<ce>                  If you haven't tried it before, you",
        "<ce>                 really should. The effect is heavenly.",
        "<ce>               Anyway, here's your _reward_ gold pieces.",
        "<ce>                          Thanks a lot, %pcf.",
        "<ce>                          You're a life saver."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I've heard that _npc2_ is a _item2_ addict, but I haven't seen any proof.",
        "<--->",
        "They say it's tough to concoct a good dose of _item2_, takes years of study."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "It turns out _npc2_ was a _item2_ addict after all. They caught %g2 buying it.",
        "<--->",
        "I wonder who was supplying that _npc1_ with the ingredients %g needed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_npc2_ finally got that shipment %g was waiting for. He's happy as a harpy.",
        "<--->",
        "_questgiver_ seems pretty pleased with a %ra mercenary, but won't say why."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You did a fine job on that delivery, my friend. What can I do for you?",
        "<--->",
        "%oth, good to see you again, %pcf. You did a good job on that ... little job."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      As I recall, you failed the",
        "<ce>                      last assignment I gave you.",
        "<ce>                     I see little point in talking",
        "<ce>                             with you now."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "I am bringing",
        " _npc1_ of __npc1_,",
        " ___npc1_ a _item1_ in",
        " exchange for some item that",
        " _questgiver_ wants to be",
        " delivered to a third party.",
        " I have =1stparton_ days to accomplish",
        " the first part of this delivery."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        "_npc1_ sent",
        " me on to _npc2_, the third",
        " party in ___npc2_, with some",
        " _item2_. I will recognize",
        " _npc2_ as the =npc2_",
        " in __npc2_, provided I get it to",
        " %g2 in =2ndparton_ days."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                      Lovely, %pcf, lovely. Now,",
        "<ce>                        here's the _item2_ that",
        "<ce>                      needs to be given to _npc2_",
        "<ce>                      over in __npc2_ in ___npc2_.",
        "<ce>                          Don't dawdle, %pct.",
        "<ce>                     _npc2_ needs it in =2ndparton_",
        "<ce>                             days or less."
      ]
    }
  ]
};
