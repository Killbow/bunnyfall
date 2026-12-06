// Translated from vendor/dfu-quests/Quests/B0C00Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0C00Y05",
  "title": "The Traitor",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0C00Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the traitor =monster_, slinking about in ___mondun_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondun_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The traitor is dead, and the order has begun to trust you.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The traitor =monster_ still lives, and the order still does not trust you.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondun_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondun_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ ",
        "place foe _monster_ at _mondun_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _mondead_ and _qgclicked_ ",
        "give pc nothing "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ saying 1011 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _mondead_ and _qgclicked_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _map_ and _pcgetsgold_",
        "say 1080",
        "reveal _newdung_",
        "end quest"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when not _map_ and _pcgetsgold_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  You are not yet a trusted member of",
        "<ce>                       our knightly order, %pcn.",
        "<ce>                   However, I think I know a way you",
        "<ce>                     can earn our trust. There is a",
        "<ce>                  traitor to the order in ___qgiver_,",
        "<ce>                     a dastardly _monster_ who has",
        "<ce>                   betrayed us to our enemies. Death",
        "<ce>                   is a fair punishment for treason,",
        "<ce>                       don't you think %pcn? Will",
        "<ce>                       you do this for the order?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Don't expect any favors from",
        "<ce>                   this knightly order anytime soon."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      The traitor is a _monster_",
        "<ce>                     named =monster_ who is hiding",
        "<ce>                        like a craven coward in",
        "<ce>                              ___mondun_.",
        "<ce>                        If you have not returned",
        "<ce>                    in =queston_ days, our trust is",
        "<ce>                     forfeit and another will take",
        "<ce>                              your place."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                 The _monster_ is not dead. Do not try",
        "<ce>                       to convince me otherwise."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Maybe you are not as bad",
        "<ce>                         as they say. %pcn, you",
        "<ce>                      have earned a bit of respect",
        "<ce>                       with this knightly order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That _monster_ ran off to ___mondun_ like the hounds of hell were behind him.",
        "<--->",
        "_qgiver_ can't just let =monster_ go after what %g did to the knightly order."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=monster_ is apparently tougher than _qgiver_ thought. What an escape.",
        "<--->",
        "=monster_ has moved north I hear, but %g3 memory still plagues the order."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=monster_'s story just proves it. You don't play around with the ==qgiver_.",
        "<--->",
        "I always thought the Order would be more merciful to a dolt like =monster_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I'd be happy to help you however I can, killer."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Your heart is too soft, %pcf. Don't waste my time."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_",
        " has sent me to find and slay a _monster_",
        " called =monster_ who is slinking",
        " around in ___mondun_. I have",
        " =queston_ days to accomplish this."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               You have killed =monster_, the _monster_.",
        "<ce>                   The knightly order will be proud."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                    As a token of our appreciation,",
        "<ce>                 please accept this map to ___newdung_,",
        "<ce>                  a foul, vermin-infested hole by all",
        "<ce>                   accounts.  Just the kind of place",
        "<ce>                     a budding knight should enjoy",
        "<ce>                              cleaning up."
      ]
    }
  ]
};
