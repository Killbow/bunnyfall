// Translated from vendor/dfu-quests/Quests/R0C10Y15.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y15",
  "title": "The Fourth Man",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y15.txt",
  "sheet": {
    "objectives": [
      {
        "id": "diamond",
        "text": "Bring the diamond to _npc1_ at __npc1_ in ___npc1_",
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
        "text": "The _item2_ reached _npc2_, and the fourth man played his part.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The chain broke with you, and _questgiver_ will not forget it.",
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
      "item": "diamond"
    },
    "_item2_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "face 136 group Questor"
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
        "log 1016 step 1 ",
        "get item _item2_ ",
        "say 1010 "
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
        "<ce>              I have a somewhat complicated mission that",
        "<ce>              needs a fourth man involved. It might take",
        "<ce>                a couple of days to accomplish, but it",
        "<ce>           will mean an extra _reward_ gold in your pocket.",
        "<ce>                           Sound intriguing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       That is a disappointment.",
        "<ce>                               Ah well."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   I have a contact in ___npc1_ who",
        "<ce>            has a certain item needed by another associate",
        "<ce>                        of mine in ___npc2_. Of",
        "<ce>                     course, _npc1_, my contact in",
        "<ce>                       ___npc1_ needs to be paid",
        "<ce>                for %g3 item. That is why I need you to",
        "<ce>                   bring this diamond as payment to",
        "<ce>                       _npc1_. The diamond needs",
        "<ce>                        to be in %g3 possession",
        "<ce>             in =1stparton_ days. Once you have made it to",
        "<ce>                       __npc1_, _npc1_ will give",
        "<ce>                 you further instructions. Thank you,",
        "<ce>                      %pcf, and %god be with you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   I know it was complicated, %pcf,",
        "<ce>                but I assumed you had at least a small",
        "<ce>                 brain encased in that thick skull of",
        "<ce>                 yours.  I hope you were taking notes,",
        "<ce>               because I'm not in the habit of repeating",
        "<ce>                                myself."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Ah, the _item2_.",
        "<ce>                  I was afraid it would never arrive.",
        "<ce>             Well, here's your _reward_ gold, as promised.",
        "<ce>                        Tell _npc1_ I am in %g3",
        "<ce>                     debt. And thank you as well."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_npc2_ in __npc2_ is still screeching about %g3 _item2_.",
        "<--->",
        "%oth, that _npc1_ is greedy. Wouldn't help %g3 own mother without payment."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I hear _questgiver_ is mad as hell at some %ra adventurer.",
        "<--->",
        "_npc2_ left __npc2_ in a rage over some kinda lost magical item of %g3."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I wonder what the connection is between _questgiver_ and _npc2_.",
        "<--->",
        "I hear _npc1_ sold %g3 _item2_. What in Tamriel could the price have been?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, if it isn't %pcn, the ultimate courier. How are you, my friend?",
        "<--->",
        "You helped me when I was in need, %pcf. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                       I take it you've come to",
        "<ce>                     apologize for your incomplete",
        "<ce>                           couriering, %pcf.",
        "<ce>                         Apology not accepted.",
        "<ce>                             Leave me now."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                   Thank %god you've arrived, %pcf.",
        "<ce>               Give me the diamond, quick. Now take this",
        "<ce>                        _item2_ and bring it to",
        "<ce>                       _npc2_ over in __npc2_ --",
        "<ce>                       that's in ___npc2_. Once",
        "<ce>                    you're there, %g will pay you."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _questgiver_ of ___questgiver_",
        " has sent me to a",
        " contact of %g3 in ___npc1_,",
        " a =npc1_ named _npc1_,",
        " at __npc1_. I am to deliver",
        " a _item1_ to %g2, and then",
        " receive further instructions. I have",
        " =1stparton_ days to get to ___npc1_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " _npc1_ has sent me on to",
        " _npc2_ in __npc2_",
        " of ___npc2_. I am to bring",
        " %g2 a _item2_ within =2ndparton_ days."
      ]
    }
  ]
};
