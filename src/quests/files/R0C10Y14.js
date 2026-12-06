// Translated from vendor/dfu-quests/Quests/R0C10Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y14",
  "title": "Forgotten Equipment",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Rush the _item_ to _contact_ at __contact_ in ___contact_ before _contact_ leaves",
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_contact_ has the forgotten _item_ and is on the way at last.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_contact_ left ___contact_ without the _item_.",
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
    "_item_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "group Local_3.0 remote"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  Are you by any chance available for",
        "<ce>                  a little assignment that should not",
        "<ce>                   take you any time at all and will",
        "<ce>                 make you _reward_ gold pieces richer?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                               No? Pity."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      %oth, that's grand. I have",
        "<ce>                    a rather dimwitted associate of",
        "<ce>                     mine who left on an assignment",
        "<ce>                          without %g3 _item_.",
        "<ce>                    I need it rushed to ___contact_",
        "<ce>                    straight away. There's a little",
        "<ce>                     place there called __contact_",
        "<ce>                     where you can find a =contact_",
        "<ce>                            named _contact_.",
        "<ce>                          Give %g2 the _item_",
        "<ce>                   and %g will give you the _reward_",
        "<ce>                      gold pieces. One final note,",
        "<ce>                     %g will be leaving __contact_",
        "<ce>                       in =queston_ days with or",
        "<ce>                          without the _item_,",
        "<ce>                     so you'd best be on your way."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                I've given you the _item_ and told you",
        "<ce>               where it is to be delivered.  What more is",
        "<ce>                           there to discuss?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Are you from _questgiver_?  %oth,",
        "<ce>                   my _item_!  About time!  I thought",
        "<ce>                  I was going to have to leave without",
        "<ce>                  it.  What took you so long, anyway?",
        "<ce>                   What, I have to pay you for my own",
        "<ce>                   _item_?  Very well, if that's what",
        "<ce>                   _questgiver_ told you.  Now, I've",
        "<ce>                   wasted enough time.  I must be on",
        "<ce>                                my way."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "If I had a _item_, I'd sell to that =contact_ in __contact_. Seems desperate.",
        "<--->",
        "That =contact_ has been moping around __contact_ for days now."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Poor _contact_ -- %g3 delivery never came and %g had to leave without it.",
        "<--->",
        "I wonder what _contact_ was waiting for, anyhow. Some kind of miracle?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_contact_ left __contact_ happy as a harpy. Guess %g got what %g needed.",
        "<--->",
        "_questgiver_ was singing the praises of some %ra mercenary %g hired."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, my dear friend. How good of you to return. How are things?",
        "<--->",
        "I was informed that your mission was a success. I do graciously thank you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   You failed to get to my contact,",
        "<ce>                  but yet you return to me. Quite odd",
        "<ce>                               behavior."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "I have been sent",
        " by _questgiver_ to ___contact_",
        " where a =contact_",
        " named _contact_ is waiting",
        " for a special _item_ in a place",
        " called __contact_. This",
        " _contact_ is planning to leave",
        " ___contact_ in =queston_ days",
        " with or without the _item_,",
        " so I will need to hurry."
      ]
    }
  ]
};
