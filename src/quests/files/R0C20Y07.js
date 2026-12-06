// Translated from vendor/dfu-quests/Quests/R0C20Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C20Y07",
  "title": "The Lost Sapphire",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C20Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Take the sapphire back from the giant in ___itemdung_",
        "done": {
          "any": [
            {
              "item": "_item_"
            },
            {
              "task": "_pcgetsgold_"
            }
          ]
        },
        "mark": "_itemdung_",
        "reread": "fb1025i"
      },
      {
        "id": "deliver",
        "text": "Bring the sapphire to _qgfriend_ at __qgfriend_ in ___qgfriend_",
        "open": {
          "item": "_item_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "reread": "fb1025i"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The sapphire is back with _qgfriend_, and _questgiver_'s ally is spared considerable trouble.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The sapphire never reached _qgfriend_ in time.",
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
      "item": "magic_item"
    },
    "_item_": {
      "item": "sapphire"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_qgfriend_": {
      "person": "group Local_3.0 remote"
    },
    "_itemdung_": {
      "place": "remote dungeon13"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 3 range 1 2"
    },
    "_giant_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _itemdung_ ",
        "log 1010 step 0 ",
        "give item _item_ to _giant_ ",
        "place foe _giant_ at _itemdung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _qgfriend_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked item _item_ ",
        "say 1011 ",
        "create npc _qgfriend_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _qgfriend_ by -10 ",
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             I have a friend, a potential ally, who is in",
        "<ce>             need of discreet assistance. It's a relatively",
        "<ce>               simple salvage operation, one for which my",
        "<ce>              friend would happily pay very handsomely and",
        "<ce>              I would greatly appreciate. It will need to",
        "<ce>             be accomplished very soon, within =1stparton_",
        "<ce>            days. I'll go into detail, if you're interested."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>           Well, saying no from the beginning is definitely",
        "<ce>          preferable to saying yes and failing. I am a little",
        "<ce>                    disappointed, but that'll pass."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>           Excellent, I knew you'd help. Now then, my friend",
        "<ce>                     is _qgfriend_ of ___qgfriend_.",
        "<ce>        %G has lost a gem, a sapphire, and my spies have tracked",
        "<ce>                it down to ___itemdung_, of all places.",
        "<ce>                      _qgfriend_ needs this stone,",
        "<ce>               because %g borrowed it from a third party.",
        "<ce>             If it's not in %g3 hands in =1stparton_ days,",
        "<ce>         well, there will be considerable trouble. Furthermore,",
        "<ce>         the persons who now possess the stone will, according",
        "<ce>            to my spy, be vacating ___itemdung_ any day now.",
        "<ce>           Obviously, you'd best leave immediately to get to",
        "<ce>          ___qgfriend_ in =1stparton_ days with the sapphire.",
        "<ce>                    Good luck, %pcf.  Make me proud."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     The sapphire, %pcf? Have you",
        "<ce>                       forgotten something? %oth!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Oh, %pcf, you don't know how",
        "<ce>              relieved I am that you found that sapphire.",
        "<ce>             I wouldn't even want to think about it if you",
        "<ce>              hadn't. Here's the finest reward I can give",
        "<ce>                   you, a _reward_. Please accept it,",
        "<ce>                        with my sincere thanks."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Those thieves in ___itemdung_ have some pretty powerful guards.",
        "<--->",
        "_qgfriend_ has been awfully nervous lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Apparently some powerful wizard has it in for _qgfriend_.",
        "<--->",
        "_questgiver_ has been complaining about the dearth of decent %ra mercenaries."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Turns out _qgfriend_ didn't steal that gem after all. They found it.",
        "<--->",
        "_qgfriend_ was called a thief, but they found the gem %g supposedly stole."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "My friend tells me that you got the sapphire. Now, what can I do for you?",
        "<--->",
        "I'm glad to see you again. My friend appreciated the little blue gift."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     I'm impressed by your nerve,",
        "<ce>                          %pcn. You failed the",
        "<ce>                      quest to retrieve the sapphire,",
        "<ce>                          and yet you return."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ has sent me",
        " on a mission to find a sapphire stolen from",
        " %g3 friend, _qgfriend_ of",
        " __qgfriend_, ___qgfriend_.",
        " I have =1stparton_ days to get the sapphire from",
        " ___itemdung_ to __qgfriend_",
        " to earn my reward."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "You have found the sapphire."
      ]
    }
  ]
};
