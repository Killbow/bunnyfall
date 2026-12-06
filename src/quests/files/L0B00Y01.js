// Translated from vendor/dfu-quests/Quests/L0B00Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B00Y01",
  "title": "No Escape",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B00Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "snitch",
        "text": "Get =target_'s hiding place out of _snitch_, the squealer at __snitch_ in ___snitch_",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_snitch_"
      },
      {
        "id": "slay",
        "text": "Account =target_ in ___mondung_",
        "open": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "task": "_S.02_"
            }
          ]
        },
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=target_ failed the Brotherhood once. There was no second time.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=target_ slipped the accounting, for now.",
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
    "_qgiver_": {
      "person": "group Questor"
    },
    "_snitch_": {
      "person": "factiontype Temple local"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_target_": {
      "foe": "is Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _mondung_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "place foe _target_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _target_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _snitch_ ",
        "add dialog for location _mondung_ ",
        "reveal _mondung_ ",
        "log 1012 step 1 ",
        "say 1011 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "clear _qgclicked_ _S.05_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       As you know, %pct, there",
        "<ce>                     is no room for failure in the",
        "<ce>                    Dark Brotherhood. Brothers who",
        "<ce>                     fail us are targeted for an",
        "<ce>                     accounting. You will find and",
        "<ce>                        correct one such errant",
        "<ce>                            former member.",
        "                                     <--->",
        "<ce>                    It is a solemn duty, and not an",
        "<ce>                     entirely disagreeable one, to",
        "<ce>                   account agents of the Brotherhood",
        "<ce>                       who have failed us in an",
        "<ce>                     assignment. You are, I trust,",
        "<ce>                        free to take on such an",
        "<ce>                              assignment?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       Did I hear you correctly?",
        "<ce>                          %pct, I am grieved",
        "<ce>                      by your lack of cooperation",
        "<ce>                          with your brothers."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                           Very good, %pct.",
        "<ce>                       =target_, having learned",
        "<ce>                  something during %g3 tenure in the",
        "<ce>                Brotherhood, has wisely hidden %g2self,",
        "<ce>                  but we have a contact in __snitch_,",
        "<ce>                 a miserable =snitch_ named _snitch_.",
        "<ce>                    Talk to %g2 and get =target_'s",
        "<ce>               location. I will expect the accounting to",
        "<ce>                  be accomplished, and you to be back",
        "<ce>                        here in =queston_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Well done, %pct.",
        "<ce>                    A good lesson for all who might",
        "<ce>                         fail the Brotherhood."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "=target_ is at large somewhere in %reg, shaking like a willow, I wager.",
        "<--->",
        "=target_ was a pretty decent assassin. Not good enough, it seems."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Apparently you can beat the Brotherhood. Witness =target_, for example.",
        "<--->",
        "=target_ is really thumbing %g3 nose at the Dark Brotherhood."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=target_, they say %g failed the Brotherhood once. And that was %g3 reward.",
        "<--->",
        "The Dark Brotherhood tolerates no failure. Look what happened to poor =target_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello, %pcn. How may I assist you who slew our errant brother?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 Let me understand this. I sent you to",
        "<ce>                     account a _target_ who failed",
        "<ce>                the Brotherhood and ... you failed. And",
        "<ce>                 now, you want to chat. Unbelievable."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood in ___qgiver_",
        " has sent me to a Brother who failed an",
        " assigment. I am to talk to a squealer",
        " named _snitch_ in __snitch_",
        " of ___snitch_ who will tell",
        " me whither =target_ has fled."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          %pcn? I'm _snitch_.",
        "<ce>                 The fish you're after has slipped the",
        "<ce>                 hook and is living a fancy life down",
        "<ce>                         in ___mondung_. Just",
        "<ce>                         watch yourself, %ra.",
        "<ce>                      =target_ knows how to fight",
        "<ce>                           and %g's scared."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _snitch_ tells me that =target_",
        " is in ___mondung_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                       You have slain =target_.",
        "<ce>                   The Brotherhood will be pleased."
      ]
    }
  ]
};
